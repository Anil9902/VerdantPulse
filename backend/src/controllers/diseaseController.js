const crypto = require('crypto');
const path = require('path');
const prisma = require('../config/prisma');
const { analyzePlantPhoto, resolveProviderConfig } = require('../services/aiService');
const { dispatchMultiChannelNotification } = require('../services/notificationService');
const { checkUserReminders } = require('../services/scheduler');

exports.getStatus = (req, res) => {
  return res.json(resolveProviderConfig());
};

exports.listReports = async (req, res) => {
  try {
    const [reports, alerts, photoHistories, plants] = await Promise.all([
      prisma.plantHealthReport.findMany({
        where: { userId: req.user.id },
        include: {
          plant: { select: { id: true, name: true, category: true, photoUrl: true } },
        },
        orderBy: { analyzedAt: 'desc' },
        take: 50,
      }),
      prisma.diseaseAlert.findMany({
        where: { userId: req.user.id },
        include: {
          report: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
      prisma.plantPhotoHistory.findMany({
        where: { userId: req.user.id },
        include: {
          healthReport: true,
        },
        orderBy: { capturedAt: 'desc' },
        take: 60,
      }),
      prisma.plant.findMany({
        where: { userId: req.user.id },
        select: {
          id: true,
          name: true,
          category: true,
          lastPhotoUploadAt: true,
          photoMonitoringIntervalDays: true,
          createdAt: true,
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    return res.json({ reports, alerts, photoHistories, plants });
  } catch (err) {
    console.error('[Disease] List reports error:', err);
    return res.status(500).json({ error: 'Failed to load disease detection reports.' });
  }
};

exports.getPlantTimeline = async (req, res) => {
  try {
    const plantId = Number(req.params.plantId);
    if (Number.isNaN(plantId)) return res.status(400).json({ error: 'Invalid plant ID.' });

    const plant = await prisma.plant.findFirst({
      where: { id: plantId, userId: req.user.id },
    });
    if (!plant) return res.status(404).json({ error: 'Plant not found.' });

    const photos = await prisma.plantPhotoHistory.findMany({
      where: { userId: req.user.id, plantId },
      include: { healthReport: true },
      orderBy: { capturedAt: 'desc' },
    });

    return res.json({ plant, timeline: photos });
  } catch (err) {
    console.error('[Disease] Timeline error:', err);
    return res.status(500).json({ error: 'Failed to load plant photo timeline.' });
  }
};

exports.analyzePlantImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a clear photograph of your plant.' });
    }

    const {
      plantId,
      plantName = '',
      plantCategory = 'Indoor Foliage',
      symptoms = '',
      observations = '',
    } = req.body;

    let linkedPlant = null;
    if (plantId) {
      const parsedId = Number(plantId);
      if (!Number.isNaN(parsedId)) {
        linkedPlant = await prisma.plant.findFirst({
          where: { id: parsedId, userId: req.user.id },
        });
        if (!linkedPlant) {
          return res.status(404).json({ error: 'Selected plant does not belong to your account.' });
        }
      }
    }

    const resolvedName = (linkedPlant?.name || plantName).trim();
    const resolvedCategory = (linkedPlant?.category || plantCategory).trim();

    if (!resolvedName) {
      return res.status(400).json({ error: 'Plant name is required.' });
    }

    const photoUrl = `/uploads/${req.file.filename}`;

    // Save photo history first
    const photoHistory = await prisma.plantPhotoHistory.create({
      data: {
        userId: req.user.id,
        plantId: linkedPlant ? linkedPlant.id : null,
        plantName: resolvedName,
        plantCategory: resolvedCategory,
        photoUrl,
        symptoms: symptoms.trim(),
        observations: observations.trim(),
      },
    });

    if (linkedPlant) {
      await prisma.plant.update({
        where: { id: linkedPlant.id },
        data: { lastPhotoUploadAt: new Date() },
      });
    }

    // Fetch previous report for longitudinal comparison
    const previousReport = await prisma.plantHealthReport.findFirst({
      where: linkedPlant
        ? { userId: req.user.id, plantId: linkedPlant.id }
        : { userId: req.user.id, plantName: resolvedName },
      orderBy: { analyzedAt: 'desc' },
    });

    // Call AI Vision service (throws 503 AI_NOT_CONFIGURED if key missing)
    const analysis = await analyzePlantPhoto({
      imagePath: req.file.path || path.resolve(__dirname, '../../../uploads', req.file.filename),
      plantName: resolvedName,
      plantCategory: resolvedCategory,
      symptoms,
      observations,
      previousReport,
    });

    const reportHash = crypto
      .createHash('sha256')
      .update(
        [
          req.user.id,
          linkedPlant?.id || resolvedName.toLowerCase(),
          analysis.healthStatus || '',
          analysis.possibleDisease || '',
          analysis.visibleSymptoms || '',
        ].join('|')
      )
      .digest('hex');

    const report = await prisma.plantHealthReport.create({
      data: {
        userId: req.user.id,
        plantId: linkedPlant ? linkedPlant.id : null,
        photoHistoryId: photoHistory.id,
        plantName: resolvedName,
        plantCategory: resolvedCategory,
        photoUrl,
        plantIdentification: analysis.plantIdentification || resolvedName,
        healthStatus: analysis.healthStatus || 'Uncertain Image / Retake Required',
        possibleDisease: analysis.possibleDisease || 'None identified',
        visibleSymptoms: analysis.visibleSymptoms || 'See visual notes',
        possibleCauses: analysis.possibleCauses || 'Not determined',
        possiblePestProblems: analysis.possiblePestProblems || 'None observed',
        suggestedTreatment: analysis.suggestedTreatment || 'Monitor plant and consult local extension if needed.',
        preventionMethods: analysis.preventionMethods || 'Maintain appropriate watering and airflow.',
        recommendedFollowUp: analysis.recommendedFollowUp || 'Upload a follow-up photo in 3 days.',
        confidenceLevel: analysis.confidenceLevel || 'Moderate',
        severity: analysis.severity || 'low',
        comparisonSummary: analysis.comparisonSummary || '',
        newSymptomsDetected: analysis.newSymptomsDetected || '',
        aiProvider: analysis.aiProvider || '',
        aiModel: analysis.aiModel || '',
        reportHash,
      },
      include: {
        plant: { select: { id: true, name: true, category: true } },
      },
    });

    // Disease Alert System (Feature 5): Trigger for serious disease or pest attack with duplicate prevention
    const isAlertWorthy =
      ['Possible Disease', 'Possible Pest Attack'].includes(report.healthStatus) &&
      ['high', 'moderate'].includes((report.severity || '').toLowerCase());

    let alert = null;
    let duplicateAlertSkipped = false;
    let notificationDelivery = null;

    if (isAlertWorthy) {
      const alertHash = crypto
        .createHash('sha256')
        .update(
          [
            req.user.id,
            linkedPlant?.id || resolvedName.toLowerCase(),
            (report.possibleDisease || '').toLowerCase().trim(),
            report.healthStatus,
          ].join('|')
        )
        .digest('hex');

      const existingAlert = await prisma.diseaseAlert.findUnique({
        where: {
          userId_alertHash: { userId: req.user.id, alertHash },
        },
      });

      if (existingAlert && !existingAlert.isResolved) {
        duplicateAlertSkipped = true;
      } else {
        const delivery = await dispatchMultiChannelNotification({
          userId: req.user.id,
          plantId: linkedPlant ? linkedPlant.id : null,
          type: 'disease_alert',
          priority: 'high',
          title: `Disease Alert: ${report.plantName} (${report.possibleDisease})`,
          message: `AI analysis flagged "${report.possibleDisease}" (${report.confidenceLevel} confidence) on ${report.plantName}. Next steps: ${report.recommendedFollowUp}`,
          metadata: {
            reportId: report.id,
            plantName: report.plantName,
            possibleDisease: report.possibleDisease,
            suggestedNextSteps: report.recommendedFollowUp,
          },
          emailSubject: `VerdantPulse Disease Alert: ${report.plantName}`,
          smsBody: `VerdantPulse Alert: ${report.plantName} shows signs of "${report.possibleDisease}". Suggested next step: ${report.recommendedFollowUp}`,
          preferenceKey: 'diseaseAlertsEnabled',
        });

        notificationDelivery = delivery;

        if (existingAlert && existingAlert.isResolved) {
          alert = await prisma.diseaseAlert.update({
            where: { id: existingAlert.id },
            data: {
              reportId: report.id,
              severity: report.severity,
              suggestedNextSteps: report.recommendedFollowUp,
              emailSent: Boolean(delivery.emailResult?.sent),
              smsSent: Boolean(delivery.smsResult?.sent),
              inAppSent: Boolean(delivery.notification),
              deliveryNote: delivery.channelSummary,
              isResolved: false,
            },
          });
        } else {
          alert = await prisma.diseaseAlert.create({
            data: {
              userId: req.user.id,
              plantId: linkedPlant ? linkedPlant.id : null,
              reportId: report.id,
              plantName: report.plantName,
              possibleDisease: report.possibleDisease,
              severity: report.severity,
              suggestedNextSteps: report.recommendedFollowUp,
              alertHash,
              emailSent: Boolean(delivery.emailResult?.sent),
              smsSent: Boolean(delivery.smsResult?.sent),
              inAppSent: Boolean(delivery.notification),
              deliveryNote: delivery.channelSummary,
            },
          });
        }
      }
    }

    return res.status(201).json({
      message: 'Plant photograph analyzed and report saved.',
      report,
      photoHistory,
      previousReport,
      alertCreated: Boolean(alert),
      alert,
      duplicateAlertSkipped,
      notificationDelivery,
    });
  } catch (err) {
    if (err.code === 'AI_NOT_CONFIGURED') {
      return res.status(503).json({
        configured: false,
        code: err.code,
        error: err.message,
      });
    }
    const status = err.status || 502;
    console.error('[Disease] Analyze error:', err.message);
    return res.status(status).json({
      configured: true,
      code: err.code || 'AI_ERROR',
      error: err.message || 'Failed to analyze plant photograph.',
    });
  }
};

exports.resolveAlert = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid alert ID.' });

    const existing = await prisma.diseaseAlert.findFirst({
      where: { id, userId: req.user.id },
    });
    if (!existing) return res.status(404).json({ error: 'Alert not found.' });

    const updated = await prisma.diseaseAlert.update({
      where: { id },
      data: { isResolved: !existing.isResolved },
    });

    return res.json({ alert: updated });
  } catch (err) {
    console.error('[Disease] Resolve alert error:', err);
    return res.status(500).json({ error: 'Failed to update alert status.' });
  }
};

exports.checkPhotoRemindersNow = async (req, res) => {
  try {
    const result = await checkUserReminders(req.user.id);
    return res.json({
      message: `Photo monitoring & schedule check complete (${result.photoReminders || 0} photo reminder(s), ${result.created} total notification(s)).`,
      ...result,
    });
  } catch (err) {
    console.error('[Disease] Check photo reminders error:', err);
    return res.status(500).json({ error: 'Failed to check photo reminders.' });
  }
};

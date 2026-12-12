const prisma = require('../config/prisma');
const {
  getTodayStr,
  parseToNoonUTC,
  addDays,
  toDateStr,
  diffDays,
  classifyWateringStatus,
} = require('../utils/dateUtils');
const { dispatchMultiChannelNotification } = require('../services/notificationService');

function formatSchedulePlant(plant) {
  const todayStr = getTodayStr();
  const nextStr = toDateStr(plant.nextWateringDate);
  const lastStr = toDateStr(plant.lastWateredDate);
  const daysUntil = diffDays(nextStr, todayStr);
  return {
    ...plant,
    lastWateredDateStr: lastStr,
    nextWateringDateStr: nextStr,
    daysUntilWatering: daysUntil,
    wateringStatus: classifyWateringStatus(nextStr, todayStr),
  };
}

exports.getSchedule = async (req, res) => {
  try {
    const plants = await prisma.plant.findMany({
      where: { userId: req.user.id },
      orderBy: { nextWateringDate: 'asc' },
    });

    const enriched = plants.map(formatSchedulePlant);

    const overdue = enriched.filter((p) => p.wateringStatus === 'overdue');
    const dueToday = enriched.filter((p) => p.wateringStatus === 'due_today');
    const upcoming = enriched.filter(
      (p) => p.wateringStatus === 'upcoming_soon' || p.wateringStatus === 'scheduled'
    );

    const history = await prisma.wateringHistory.findMany({
      where: { userId: req.user.id },
      include: {
        plant: {
          select: { id: true, name: true, category: true, photoUrl: true },
        },
      },
      orderBy: [{ wateredDate: 'desc' }, { createdAt: 'desc' }],
      take: 30,
    });

    const formattedHistory = history.map((h) => ({
      ...h,
      wateredDateStr: toDateStr(h.wateredDate),
      scheduledDateStr: h.scheduledDate ? toDateStr(h.scheduledDate) : null,
    }));

    return res.json({
      today: getTodayStr(),
      overdue,
      dueToday,
      upcoming,
      allPlants: enriched,
      history: formattedHistory,
    });
  } catch (err) {
    console.error('[Watering] Schedule error:', err);
    return res.status(500).json({ error: 'Failed to load watering schedule.' });
  }
};

exports.markWatered = async (req, res) => {
  try {
    const plantId = Number(req.params.plantId);
    if (Number.isNaN(plantId)) return res.status(400).json({ error: 'Invalid plant ID.' });

    const plant = await prisma.plant.findFirst({
      where: { id: plantId, userId: req.user.id },
    });
    if (!plant) return res.status(404).json({ error: 'Plant not found.' });

    const { wateredDate, notes = '' } = req.body || {};
    const actualWateredStr = wateredDate ? toDateStr(wateredDate) : getTodayStr();
    const actualWateredDate = parseToNoonUTC(actualWateredStr);
    const nextWateringDate = addDays(actualWateredDate, plant.wateringFrequencyDays);

    const scheduledStr = toDateStr(plant.nextWateringDate);
    const wasOverdue = diffDays(actualWateredStr, scheduledStr) > 0;

    const result = await prisma.$transaction(async (tx) => {
      const historyRecord = await tx.wateringHistory.create({
        data: {
          plantId: plant.id,
          userId: req.user.id,
          wateredDate: actualWateredDate,
          scheduledDate: plant.nextWateringDate,
          status: 'completed',
          wasOverdue,
          notes: notes.trim() || (wasOverdue ? 'Watered (caught up from overdue)' : 'Watered on schedule'),
        },
      });

      const updatedPlant = await tx.plant.update({
        where: { id: plant.id },
        data: {
          lastWateredDate: actualWateredDate,
          nextWateringDate,
        },
      });

      // Mark previous due/overdue notifications for this plant as read
      await tx.notification.updateMany({
        where: {
          userId: req.user.id,
          plantId: plant.id,
          type: { in: ['overdue', 'due_today', 'upcoming'] },
          isRead: false,
        },
        data: { isRead: true },
      });

      return { historyRecord, updatedPlant };
    });

    const nextStr = toDateStr(result.updatedPlant.nextWateringDate);
    const wateredTimeLabel = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const delivery = await dispatchMultiChannelNotification({
      userId: req.user.id,
      plantId: plant.id,
      type: 'watered',
      priority: 'normal',
      title: `Watered: ${plant.name}`,
      message: `${plant.name} was watered on ${actualWateredStr} at ${wateredTimeLabel}. Next watering scheduled for ${nextStr}.`,
      dueDate: result.updatedPlant.nextWateringDate,
      metadata: {
        plantName: plant.name,
        wateredDate: actualWateredStr,
        wateredTime: wateredTimeLabel,
        nextWateringDate: nextStr,
      },
      emailSubject: `VerdantPulse Confirmation: ${plant.name} Watered`,
      emailHtml: `<div style="font-family:Arial,sans-serif;padding:20px;border:1px solid #d8f3dc;border-radius:12px;">
        <h2 style="color:#1b4332;margin-top:0;">Watering Confirmation: ${plant.name}</h2>
        <p><strong>Plant:</strong> ${plant.name}</p>
        <p><strong>Watered Date & Time:</strong> ${actualWateredStr} at ${wateredTimeLabel}</p>
        <p><strong>Next Watering Date:</strong> ${nextStr}</p>
        <p style="color:#4e6357;font-size:12px;margin-top:16px;">VerdantPulse Automated Plant Care</p>
      </div>`,
      smsBody: `VerdantPulse: ${plant.name} watered on ${actualWateredStr} at ${wateredTimeLabel}. Next watering: ${nextStr}.`,
      preferenceKey: 'wateringConfirmations',
    });

    return res.json({
      message: `${plant.name} marked as watered! Next watering: ${nextStr}.`,
      plant: formatSchedulePlant(result.updatedPlant),
      history: {
        ...result.historyRecord,
        wateredDateStr: toDateStr(result.historyRecord.wateredDate),
      },
      notificationDelivery: {
        inApp: Boolean(delivery.notification),
        email: delivery.emailResult,
        sms: delivery.smsResult,
      },
    });
  } catch (err) {
    console.error('[Watering] MarkWatered error:', err);
    return res.status(500).json({ error: 'Failed to record watering.' });
  }
};

exports.reschedule = async (req, res) => {
  try {
    const plantId = Number(req.params.plantId);
    if (Number.isNaN(plantId)) return res.status(400).json({ error: 'Invalid plant ID.' });

    const plant = await prisma.plant.findFirst({
      where: { id: plantId, userId: req.user.id },
    });
    if (!plant) return res.status(404).json({ error: 'Plant not found.' });

    const { nextWateringDate, notes = '' } = req.body;
    if (!nextWateringDate) {
      return res.status(400).json({ error: 'A new watering date is required.' });
    }

    const newDate = parseToNoonUTC(nextWateringDate);
    const newDateStr = toDateStr(newDate);
    const oldDateStr = toDateStr(plant.nextWateringDate);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.wateringHistory.create({
        data: {
          plantId: plant.id,
          userId: req.user.id,
          wateredDate: newDate,
          scheduledDate: plant.nextWateringDate,
          status: 'rescheduled',
          wasOverdue: false,
          notes: notes.trim() || `Rescheduled from ${oldDateStr} to ${newDateStr}`,
        },
      });

      await tx.notification.updateMany({
        where: {
          userId: req.user.id,
          plantId: plant.id,
          type: { in: ['overdue', 'due_today', 'upcoming'] },
          isRead: false,
        },
        data: { isRead: true },
      });

      return tx.plant.update({
        where: { id: plant.id },
        data: { nextWateringDate: newDate },
      });
    });

    return res.json({
      message: `${plant.name} rescheduled to ${newDateStr}.`,
      plant: formatSchedulePlant(updated),
    });
  } catch (err) {
    console.error('[Watering] Reschedule error:', err);
    return res.status(500).json({ error: 'Failed to reschedule watering.' });
  }
};

exports.getHistory = async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const history = await prisma.wateringHistory.findMany({
      where: { userId: req.user.id },
      include: {
        plant: { select: { id: true, name: true, category: true, photoUrl: true } },
      },
      orderBy: [{ wateredDate: 'desc' }, { createdAt: 'desc' }],
      take: limit,
    });

    return res.json({
      history: history.map((h) => ({
        ...h,
        wateredDateStr: toDateStr(h.wateredDate),
        scheduledDateStr: h.scheduledDate ? toDateStr(h.scheduledDate) : null,
      })),
    });
  } catch (err) {
    console.error('[Watering] History error:', err);
    return res.status(500).json({ error: 'Failed to fetch watering history.' });
  }
};

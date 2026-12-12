const fs = require('fs');
const path = require('path');
const prisma = require('../config/prisma');
const {
  parseToNoonUTC,
  addDays,
  toDateStr,
  diffDays,
  getTodayStr,
  classifyWateringStatus,
  computeSmartProtection,
} = require('../utils/dateUtils');
const { checkUserReminders } = require('../services/scheduler');
const { seedSamplePlantsForUser } = require('../utils/seedData');
const { dispatchMultiChannelNotification } = require('../services/notificationService');

function enrichPlant(plant) {
  const todayStr = getTodayStr();
  const nextStr = toDateStr(plant.nextWateringDate);
  const lastStr = toDateStr(plant.lastWateredDate);
  const daysUntilWatering = diffDays(nextStr, todayStr);
  const wateringStatus = classifyWateringStatus(nextStr, todayStr);
  const smartProtection = computeSmartProtection(plant, todayStr);

  return {
    ...plant,
    lastWateredDateStr: lastStr,
    nextWateringDateStr: nextStr,
    daysUntilWatering,
    wateringStatus,
    smartProtection,
  };
}

exports.listDefaultPhotos = (req, res) => {
  const defaultsDir = path.resolve(__dirname, '../../../uploads/defaults');
  const presets = [
    { label: 'Money Plant (Pothos)', url: '/uploads/defaults/money-plant.jpg' },
    { label: 'Monstera Deliciosa', url: '/uploads/defaults/monstera.jpg' },
    { label: 'Snake Plant', url: '/uploads/defaults/snake-plant.jpg' },
    { label: 'Fiddle Leaf Fig', url: '/uploads/defaults/fiddle-leaf.jpg' },
    { label: 'Peace Lily', url: '/uploads/defaults/peace-lily.jpg' },
    { label: 'Succulent Bowl', url: '/uploads/defaults/succulent.jpg' },
  ].filter((p) => fs.existsSync(path.join(defaultsDir, path.basename(p.url))));

  return res.json({ presets });
};

exports.listPlants = async (req, res) => {
  try {
    const {
      search = '',
      category = '',
      sunlight = '',
      healthStatus = '',
      wateringStatus = '',
      sortBy = 'nextWateringDate',
      order = 'asc',
    } = req.query;

    const where = { userId: req.user.id };

    if (category && category !== 'All') where.category = category;
    if (sunlight && sunlight !== 'All') where.sunlightRequirement = sunlight;
    if (healthStatus && healthStatus !== 'All') where.healthStatus = healthStatus;

    const validSortFields = [
      'nextWateringDate',
      'lastWateredDate',
      'name',
      'createdAt',
      'wateringFrequencyDays',
    ];
    const safeSortBy = validSortFields.includes(sortBy) ? sortBy : 'nextWateringDate';
    const safeOrder = order === 'desc' ? 'desc' : 'asc';

    const plants = await prisma.plant.findMany({
      where,
      orderBy: { [safeSortBy]: safeOrder },
      include: {
        _count: {
          select: { wateringHistories: true },
        },
      },
    });

    let result = plants.map(enrichPlant);

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.species && p.species.toLowerCase().includes(q)) ||
          p.category.toLowerCase().includes(q) ||
          (p.notes && p.notes.toLowerCase().includes(q))
      );
    }

    if (wateringStatus && wateringStatus !== 'All') {
      if (wateringStatus === 'needs_water') {
        result = result.filter((p) => p.wateringStatus === 'overdue' || p.wateringStatus === 'due_today');
      } else {
        result = result.filter((p) => p.wateringStatus === wateringStatus);
      }
    }

    return res.json({ plants: result, total: result.length });
  } catch (err) {
    console.error('[Plants] List error:', err);
    return res.status(500).json({ error: 'Failed to load plants.' });
  }
};

exports.getPlant = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid plant ID.' });

    const plant = await prisma.plant.findFirst({
      where: { id, userId: req.user.id },
      include: {
        wateringHistories: {
          orderBy: { wateredDate: 'desc' },
          take: 25,
        },
      },
    });

    if (!plant) return res.status(404).json({ error: 'Plant not found.' });

    return res.json({ plant: enrichPlant(plant) });
  } catch (err) {
    console.error('[Plants] Get error:', err);
    return res.status(500).json({ error: 'Failed to load plant details.' });
  }
};

exports.createPlant = async (req, res) => {
  try {
    const {
      name,
      category,
      species = '',
      photoUrl = '',
      lastWateredDate,
      wateringFrequencyDays,
      sunlightRequirement,
      soilType,
      healthStatus = 'Healthy',
      notes = '',
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Plant name is required.' });
    }
    if (!category || !category.trim()) {
      return res.status(400).json({ error: 'Plant category is required.' });
    }
    const freq = Number(wateringFrequencyDays);
    if (!freq || Number.isNaN(freq) || freq < 1 || freq > 365) {
      return res.status(400).json({ error: 'Watering frequency must be between 1 and 365 days.' });
    }
    if (!sunlightRequirement || !soilType) {
      return res.status(400).json({ error: 'Sunlight requirement and soil type are required.' });
    }

    const lastDate = parseToNoonUTC(lastWateredDate || getTodayStr());
    const nextDate = addDays(lastDate, freq);

    let finalPhotoUrl = photoUrl ? photoUrl.trim() : '';
    if (req.file) {
      finalPhotoUrl = `/uploads/${req.file.filename}`;
    } else if (!finalPhotoUrl) {
      finalPhotoUrl = '/uploads/defaults/money-plant.jpg';
    }

    const plant = await prisma.$transaction(async (tx) => {
      const created = await tx.plant.create({
        data: {
          userId: req.user.id,
          name: name.trim(),
          category: category.trim(),
          species: species.trim(),
          photoUrl: finalPhotoUrl,
          lastWateredDate: lastDate,
          wateringFrequencyDays: freq,
          nextWateringDate: nextDate,
          sunlightRequirement: sunlightRequirement.trim(),
          soilType: soilType.trim(),
          healthStatus: healthStatus.trim(),
          notes: notes.trim(),
        },
      });

      await tx.wateringHistory.create({
        data: {
          plantId: created.id,
          userId: req.user.id,
          wateredDate: lastDate,
          scheduledDate: lastDate,
          status: 'completed',
          wasOverdue: false,
          notes: 'Initial watering record upon adding plant',
        },
      });

      return created;
    });

    await checkUserReminders(req.user.id);

    return res.status(201).json({
      message: `${plant.name} added successfully.`,
      plant: enrichPlant(plant),
    });
  } catch (err) {
    console.error('[Plants] Create error:', err);
    return res.status(500).json({ error: 'Failed to create plant.' });
  }
};

exports.updatePlant = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid plant ID.' });

    const existing = await prisma.plant.findFirst({
      where: { id, userId: req.user.id },
    });
    if (!existing) return res.status(404).json({ error: 'Plant not found.' });

    const {
      name,
      category,
      species,
      photoUrl,
      lastWateredDate,
      wateringFrequencyDays,
      nextWateringDate,
      sunlightRequirement,
      soilType,
      healthStatus,
      notes,
    } = req.body;

    const updateData = {};
    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ error: 'Plant name cannot be empty.' });
      updateData.name = name.trim();
    }
    if (category !== undefined) updateData.category = category.trim();
    if (species !== undefined) updateData.species = species.trim();
    if (sunlightRequirement !== undefined) updateData.sunlightRequirement = sunlightRequirement.trim();
    if (soilType !== undefined) updateData.soilType = soilType.trim();
    if (healthStatus !== undefined) updateData.healthStatus = healthStatus.trim();
    if (notes !== undefined) updateData.notes = notes.trim();

    if (req.file) {
      updateData.photoUrl = `/uploads/${req.file.filename}`;
    } else if (photoUrl !== undefined && photoUrl.trim() !== '') {
      updateData.photoUrl = photoUrl.trim();
    }

    const newFreq =
      wateringFrequencyDays !== undefined ? Number(wateringFrequencyDays) : existing.wateringFrequencyDays;
    if (Number.isNaN(newFreq) || newFreq < 1 || newFreq > 365) {
      return res.status(400).json({ error: 'Watering frequency must be between 1 and 365 days.' });
    }
    updateData.wateringFrequencyDays = newFreq;

    const newLastDate = lastWateredDate
      ? parseToNoonUTC(lastWateredDate)
      : existing.lastWateredDate;
    updateData.lastWateredDate = newLastDate;

    if (nextWateringDate) {
      updateData.nextWateringDate = parseToNoonUTC(nextWateringDate);
    } else if (lastWateredDate !== undefined || wateringFrequencyDays !== undefined) {
      updateData.nextWateringDate = addDays(newLastDate, newFreq);
    }

    const updated = await prisma.plant.update({
      where: { id },
      data: updateData,
    });

    await checkUserReminders(req.user.id);

    return res.json({
      message: `${updated.name} updated successfully.`,
      plant: enrichPlant(updated),
    });
  } catch (err) {
    console.error('[Plants] Update error:', err);
    return res.status(500).json({ error: 'Failed to update plant.' });
  }
};

exports.updateHealth = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid plant ID.' });

    const existing = await prisma.plant.findFirst({
      where: { id, userId: req.user.id },
    });
    if (!existing) return res.status(404).json({ error: 'Plant not found.' });

    const allowedStatuses = ['Healthy', 'Needs Attention', 'Dry Soil Warning', 'Overwatering Warning'];
    const { healthStatus, notes } = req.body;

    if (!healthStatus || !allowedStatuses.includes(healthStatus)) {
      return res.status(400).json({
        error: `Health status must be one of: ${allowedStatuses.join(', ')}`,
      });
    }

    const updated = await prisma.plant.update({
      where: { id },
      data: {
        healthStatus,
        ...(notes !== undefined ? { notes: notes.trim() } : {}),
      },
    });

    if (healthStatus !== 'Healthy') {
      await dispatchMultiChannelNotification({
        userId: req.user.id,
        plantId: updated.id,
        type: 'health',
        priority: 'high',
        title: `Plant Health Warning: ${updated.name}`,
        message: `Status manually marked as "${healthStatus}". Review care recommendations on the Plant Health page.`,
        metadata: { plantName: updated.name, healthStatus },
        preferenceKey: 'healthWarningsEnabled',
      });
    }

    return res.json({
      message: `Health status updated to ${healthStatus}.`,
      plant: enrichPlant(updated),
    });
  } catch (err) {
    console.error('[Plants] UpdateHealth error:', err);
    return res.status(500).json({ error: 'Failed to update health status.' });
  }
};

exports.deletePlant = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid plant ID.' });

    const existing = await prisma.plant.findFirst({
      where: { id, userId: req.user.id },
    });
    if (!existing) return res.status(404).json({ error: 'Plant not found.' });

    // Remove uploaded custom photo if it is in /uploads/ (not /uploads/defaults/)
    if (
      existing.photoUrl &&
      existing.photoUrl.startsWith('/uploads/') &&
      !existing.photoUrl.startsWith('/uploads/defaults/')
    ) {
      const filePath = path.resolve(__dirname, '../../..', existing.photoUrl.replace(/^\//, ''));
      if (fs.existsSync(filePath)) {
        fs.unlink(filePath, () => {});
      }
    }

    await prisma.plant.delete({ where: { id } });

    return res.json({ message: `${existing.name} removed from your collection.` });
  } catch (err) {
    console.error('[Plants] Delete error:', err);
    return res.status(500).json({ error: 'Failed to delete plant.' });
  }
};

exports.seedDemo = async (req, res) => {
  try {
    const count = await prisma.plant.count({ where: { userId: req.user.id } });
    if (count > 0) {
      return res.status(400).json({ error: 'Starter garden can only be loaded when your plant list is empty.' });
    }
    const created = await seedSamplePlantsForUser(req.user.id);
    await checkUserReminders(req.user.id);

    return res.status(201).json({
      message: `Loaded ${created.length} sample plants into your garden!`,
      plants: created.map(enrichPlant),
    });
  } catch (err) {
    console.error('[Plants] SeedDemo error:', err);
    return res.status(500).json({ error: 'Failed to load sample plants.' });
  }
};

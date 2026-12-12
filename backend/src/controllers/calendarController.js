const prisma = require('../config/prisma');
const {
  getTodayStr,
  toDateStr,
  addDaysStr,
  diffDays,
  getStartOfDayUTC,
  getEndOfDayUTC,
} = require('../utils/dateUtils');

exports.getCalendarEvents = async (req, res) => {
  try {
    const todayStr = getTodayStr();
    const startStr = req.query.start ? toDateStr(req.query.start) : addDaysStr(todayStr, -30);
    const endStr = req.query.end ? toDateStr(req.query.end) : addDaysStr(todayStr, 45);

    const [plants, histories] = await Promise.all([
      prisma.plant.findMany({
        where: { userId: req.user.id },
        orderBy: { name: 'asc' },
      }),
      prisma.wateringHistory.findMany({
        where: {
          userId: req.user.id,
          status: 'completed',
          wateredDate: {
            gte: getStartOfDayUTC(startStr),
            lte: getEndOfDayUTC(endStr),
          },
        },
        include: {
          plant: {
            select: {
              id: true,
              name: true,
              category: true,
              species: true,
              photoUrl: true,
              wateringFrequencyDays: true,
              sunlightRequirement: true,
              soilType: true,
              healthStatus: true,
            },
          },
        },
        orderBy: { wateredDate: 'asc' },
      }),
    ]);

    const events = [];

    // 1. Completed watering records
    const completedKeySet = new Set();
    for (const h of histories) {
      const dateStr = toDateStr(h.wateredDate);
      completedKeySet.add(`${h.plantId}:${dateStr}`);
      events.push({
        id: `completed-${h.id}`,
        date: dateStr,
        type: 'completed',
        statusLabel: 'Completed',
        plantId: h.plantId,
        plantName: h.plant.name,
        category: h.plant.category,
        species: h.plant.species,
        photoUrl: h.plant.photoUrl,
        wateringFrequencyDays: h.plant.wateringFrequencyDays,
        sunlightRequirement: h.plant.sunlightRequirement,
        soilType: h.plant.soilType,
        healthStatus: h.plant.healthStatus,
        notes: h.notes,
        wasOverdue: h.wasOverdue,
      });
    }

    // 2. Current nextWateringDate (overdue / pending due today / upcoming) + projected cycles within range
    for (const plant of plants) {
      const nextStr = toDateStr(plant.nextWateringDate);
      const delta = diffDays(nextStr, todayStr);

      // Immediate scheduled event (could be overdue, pending today, or upcoming)
      if (nextStr >= startStr && nextStr <= endStr) {
        let type = 'pending';
        let statusLabel = 'Pending';
        if (delta < 0) {
          type = 'overdue';
          statusLabel = `Overdue (${Math.abs(delta)}d)`;
        } else if (delta === 0) {
          type = 'due_today';
          statusLabel = 'Due Today';
        }

        events.push({
          id: `scheduled-${plant.id}-${nextStr}`,
          date: nextStr,
          type,
          statusLabel,
          isProjected: false,
          plantId: plant.id,
          plantName: plant.name,
          category: plant.category,
          species: plant.species,
          photoUrl: plant.photoUrl,
          wateringFrequencyDays: plant.wateringFrequencyDays,
          lastWateredDateStr: toDateStr(plant.lastWateredDate),
          nextWateringDateStr: nextStr,
          sunlightRequirement: plant.sunlightRequirement,
          soilType: plant.soilType,
          healthStatus: plant.healthStatus,
          notes: plant.notes,
        });
      }

      // Project future recurring watering dates within [startStr, endStr]
      let cursor = addDaysStr(nextStr, plant.wateringFrequencyDays);
      let safety = 0;
      while (cursor <= endStr && safety < 40) {
        safety += 1;
        if (cursor >= startStr && !completedKeySet.has(`${plant.id}:${cursor}`)) {
          events.push({
            id: `projected-${plant.id}-${cursor}`,
            date: cursor,
            type: 'pending',
            statusLabel: 'Projected',
            isProjected: true,
            plantId: plant.id,
            plantName: plant.name,
            category: plant.category,
            species: plant.species,
            photoUrl: plant.photoUrl,
            wateringFrequencyDays: plant.wateringFrequencyDays,
            lastWateredDateStr: toDateStr(plant.lastWateredDate),
            nextWateringDateStr: nextStr,
            sunlightRequirement: plant.sunlightRequirement,
            soilType: plant.soilType,
            healthStatus: plant.healthStatus,
          });
        }
        cursor = addDaysStr(cursor, plant.wateringFrequencyDays);
      }
    }

    return res.json({
      today: todayStr,
      start: startStr,
      end: endStr,
      events,
    });
  } catch (err) {
    console.error('[Calendar] Error:', err);
    return res.status(500).json({ error: 'Failed to load calendar data.' });
  }
};

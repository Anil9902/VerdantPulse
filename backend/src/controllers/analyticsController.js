const prisma = require('../config/prisma');
const {
  getTodayStr,
  toDateStr,
  addDaysStr,
  diffDays,
  classifyWateringStatus,
  computeSmartProtection,
  getUserLocalDateTime,
  getStartOfDayUTC,
} = require('../utils/dateUtils');
const { getOrCreateUserSettings } = require('../services/notificationService');

exports.getOverview = async (req, res) => {
  try {
    const settings = await getOrCreateUserSettings(req.user.id);
    const todayStr = getUserLocalDateTime(settings.timezone).dateStr;
    const [plants, recentNotifs] = await Promise.all([
      prisma.plant.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.notification.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    const sevenDaysAgoStr = addDaysStr(todayStr, -6);
    const recentHistories = await prisma.wateringHistory.findMany({
      where: {
        userId: req.user.id,
        status: 'completed',
        wateredDate: { gte: getStartOfDayUTC(sevenDaysAgoStr) },
      },
      orderBy: { wateredDate: 'desc' },
    });

    let wateredToday = 0;
    let overdueCount = 0;
    let dueTodayCount = 0;
    let upcomingSoonCount = 0;

    const wateredTodayPlantIds = new Set();
    for (const h of recentHistories) {
      if (toDateStr(h.wateredDate) === todayStr) {
        wateredTodayPlantIds.add(h.plantId);
      }
    }
    wateredToday = wateredTodayPlantIds.size;

    const healthBreakdown = {
      Healthy: 0,
      'Needs Attention': 0,
      'Dry Soil Warning': 0,
      'Overwatering Warning': 0,
    };

    const smartStatusCounts = {
      Healthy: 0,
      'Water Today': 0,
      'Watering Overdue': 0,
      'Needs Attention': 0,
      'Watered Today': 0,
    };

    const enrichedPlants = plants.map((p) => {
      const nextStr = toDateStr(p.nextWateringDate);
      const lastStr = toDateStr(p.lastWateredDate);
      const daysUntil = diffDays(nextStr, todayStr);
      const status = classifyWateringStatus(nextStr, todayStr);
      const smartProtection = computeSmartProtection(p, todayStr);

      if (status === 'overdue') overdueCount += 1;
      else if (status === 'due_today') dueTodayCount += 1;
      else if (status === 'upcoming_soon') upcomingSoonCount += 1;

      if (healthBreakdown[p.healthStatus] !== undefined) {
        healthBreakdown[p.healthStatus] += 1;
      } else {
        healthBreakdown[p.healthStatus] = 1;
      }

      if (smartStatusCounts[smartProtection.smartStatus] !== undefined) {
        smartStatusCounts[smartProtection.smartStatus] += 1;
      }

      return {
        ...p,
        lastWateredDateStr: lastStr,
        nextWateringDateStr: nextStr,
        daysUntilWatering: daysUntil,
        wateringStatus: status,
        smartProtection,
      };
    });

    const urgentProtectionAlerts = enrichedPlants
      .filter((p) => p.smartProtection.smartStatus === 'Watering Overdue' || p.smartProtection.isOverwatered)
      .sort((a, b) => b.smartProtection.daysOverdue - a.smartProtection.daysOverdue);

    const plantsRequiringWater = overdueCount + dueTodayCount;

    // Weekly watering chart (last 7 days)
    const weeklyChart = [];
    for (let i = 6; i >= 0; i--) {
      const dayStr = addDaysStr(todayStr, -i);
      const d = new Date(`${dayStr}T12:00:00Z`);
      const label = d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });

      const completedOnDay = recentHistories.filter(
        (h) => toDateStr(h.wateredDate) === dayStr
      ).length;

      const scheduledOnDay = enrichedPlants.filter(
        (p) => p.nextWateringDateStr === dayStr
      ).length;

      weeklyChart.push({
        date: dayStr,
        day: label,
        watered: completedOnDay,
        scheduled: scheduledOnDay,
      });
    }

    // Upcoming & urgent reminders sorted by nextWateringDate ascending
    const upcomingReminders = [...enrichedPlants]
      .sort((a, b) => a.daysUntilWatering - b.daysUntilWatering)
      .slice(0, 6);

    const recentlyAdded = enrichedPlants.slice(0, 4);

    const healthStats = Object.entries(healthBreakdown).map(([name, value]) => ({
      name,
      value,
    }));

    return res.json({
      today: todayStr,
      timezone: settings.timezone,
      summary: {
        totalPlants: plants.length,
        wateredToday,
        plantsRequiringWater,
        overduePlants: overdueCount,
        dueTodayPlants: dueTodayCount,
        upcomingSoonPlants: upcomingSoonCount,
      },
      smartStatusCounts,
      urgentProtectionAlerts,
      recentNotifications: recentNotifs,
      healthStats,
      weeklyChart,
      upcomingReminders,
      recentlyAdded,
    });
  } catch (err) {
    console.error('[Analytics] Overview error:', err);
    return res.status(500).json({ error: 'Failed to load dashboard overview.' });
  }
};

exports.getReports = async (req, res) => {
  try {
    const todayStr = getTodayStr();
    const [plants, histories] = await Promise.all([
      prisma.plant.findMany({
        where: { userId: req.user.id },
        include: {
          _count: { select: { wateringHistories: { where: { status: 'completed' } } } },
        },
        orderBy: { name: 'asc' },
      }),
      prisma.wateringHistory.findMany({
        where: { userId: req.user.id },
        include: {
          plant: { select: { id: true, name: true, category: true, photoUrl: true } },
        },
        orderBy: { wateredDate: 'desc' },
      }),
    ]);

    const completedHistories = histories.filter((h) => h.status === 'completed');
    const onTimeCount = completedHistories.filter((h) => !h.wasOverdue).length;
    const lateCount = completedHistories.filter((h) => h.wasOverdue).length;
    const currentlyOverduePlants = plants.filter(
      (p) => diffDays(p.nextWateringDate, todayStr) < 0
    );

    const totalOpportunities = completedHistories.length + currentlyOverduePlants.length;
    const completionPercentage =
      totalOpportunities > 0
        ? Math.round((completedHistories.length / totalOpportunities) * 100)
        : 100;

    const onTimePercentage =
      completedHistories.length > 0
        ? Math.round((onTimeCount / completedHistories.length) * 100)
        : 100;

    // Weekly stats (last 7 days + 4-week rolling summary)
    const dailyStats = [];
    for (let i = 6; i >= 0; i--) {
      const dateStr = addDaysStr(todayStr, -i);
      const d = new Date(`${dateStr}T12:00:00Z`);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
      const dayCompleted = completedHistories.filter((h) => toDateStr(h.wateredDate) === dateStr);
      dailyStats.push({
        date: dateStr,
        label,
        completed: dayCompleted.length,
        onTime: dayCompleted.filter((h) => !h.wasOverdue).length,
        late: dayCompleted.filter((h) => h.wasOverdue).length,
      });
    }

    // Weekly buckets (last 6 weeks)
    const weeklyStats = [];
    for (let w = 5; w >= 0; w--) {
      const weekEnd = addDaysStr(todayStr, -w * 7);
      const weekStart = addDaysStr(weekEnd, -6);
      const inWeek = completedHistories.filter((h) => {
        const dStr = toDateStr(h.wateredDate);
        return dStr >= weekStart && dStr <= weekEnd;
      });
      weeklyStats.push({
        week: `${weekStart.slice(5)} to ${weekEnd.slice(5)}`,
        shortLabel: `W-${w === 0 ? 'Now' : w}`,
        waterings: inWeek.length,
        onTime: inWeek.filter((h) => !h.wasOverdue).length,
        late: inWeek.filter((h) => h.wasOverdue).length,
      });
    }

    // Monthly stats (last 6 months)
    const monthlyStats = [];
    const baseDate = new Date(`${todayStr}T12:00:00Z`);
    for (let m = 5; m >= 0; m--) {
      const d = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth() - m, 1));
      const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
      const inMonth = completedHistories.filter((h) => toDateStr(h.wateredDate).startsWith(ym));
      monthlyStats.push({
        month: label,
        ym,
        totalWaterings: inMonth.length,
        onTime: inMonth.filter((h) => !h.wasOverdue).length,
        late: inMonth.filter((h) => h.wasOverdue).length,
      });
    }

    // Most frequently watered plants (by logged waterings & frequency)
    const mostFrequentlyWatered = plants
      .map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        photoUrl: p.photoUrl,
        wateringFrequencyDays: p.wateringFrequencyDays,
        totalWaterings: p._count.wateringHistories,
        lastWateredDateStr: toDateStr(p.lastWateredDate),
        nextWateringDateStr: toDateStr(p.nextWateringDate),
      }))
      .sort((a, b) => b.totalWaterings - a.totalWaterings || a.wateringFrequencyDays - b.wateringFrequencyDays)
      .slice(0, 8);

    // Missed / overdue watering history
    const missedHistory = [
      ...currentlyOverduePlants.map((p) => ({
        id: `current-overdue-${p.id}`,
        plantId: p.id,
        plantName: p.name,
        category: p.category,
        scheduledDate: toDateStr(p.nextWateringDate),
        daysOverdue: Math.abs(diffDays(p.nextWateringDate, todayStr)),
        status: 'Currently Overdue',
      })),
      ...completedHistories
        .filter((h) => h.wasOverdue)
        .slice(0, 15)
        .map((h) => ({
          id: `late-${h.id}`,
          plantId: h.plantId,
          plantName: h.plant.name,
          category: h.plant.category,
          scheduledDate: h.scheduledDate ? toDateStr(h.scheduledDate) : toDateStr(h.wateredDate),
          resolvedDate: toDateStr(h.wateredDate),
          daysOverdue: h.scheduledDate ? Math.max(1, diffDays(h.wateredDate, h.scheduledDate)) : 1,
          status: 'Completed Late',
        })),
    ];

    // Category distribution
    const categoryMap = {};
    for (const p of plants) {
      if (!categoryMap[p.category]) {
        categoryMap[p.category] = { category: p.category, plants: 0, waterings: 0 };
      }
      categoryMap[p.category].plants += 1;
      categoryMap[p.category].waterings += p._count.wateringHistories;
    }

    const recentActivity = histories.slice(0, 20).map((h) => ({
      id: h.id,
      plantId: h.plantId,
      plantName: h.plant.name,
      category: h.plant.category,
      photoUrl: h.plant.photoUrl,
      status: h.status,
      wasOverdue: h.wasOverdue,
      wateredDateStr: toDateStr(h.wateredDate),
      notes: h.notes,
      createdAt: h.createdAt,
    }));

    return res.json({
      today: todayStr,
      summary: {
        totalPlants: plants.length,
        totalCompletedWaterings: completedHistories.length,
        onTimeWaterings: onTimeCount,
        lateWaterings: lateCount,
        currentlyOverdue: currentlyOverduePlants.length,
        completionPercentage,
        onTimePercentage,
      },
      dailyStats,
      weeklyStats,
      monthlyStats,
      mostFrequentlyWatered,
      missedHistory,
      categoryStats: Object.values(categoryMap),
      recentActivity,
    });
  } catch (err) {
    console.error('[Analytics] Reports error:', err);
    return res.status(500).json({ error: 'Failed to generate analytics report.' });
  }
};

function escapeCsv(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

exports.exportCsv = async (req, res) => {
  try {
    const todayStr = getTodayStr();
    const plants = await prisma.plant.findMany({
      where: { userId: req.user.id },
      include: {
        _count: { select: { wateringHistories: { where: { status: 'completed' } } } },
      },
      orderBy: { name: 'asc' },
    });

    const headers = [
      'Plant ID',
      'Plant Name',
      'Category',
      'Species',
      'Watering Frequency (Days)',
      'Last Watered Date',
      'Next Watering Date',
      'Schedule Status',
      'Sunlight Requirement',
      'Soil Type',
      'Health Status',
      'Total Waterings Logged',
      'Notes',
    ];

    const rows = plants.map((p) => {
      const nextStr = toDateStr(p.nextWateringDate);
      const status = classifyWateringStatus(nextStr, todayStr);
      return [
        p.id,
        p.name,
        p.category,
        p.species || '',
        p.wateringFrequencyDays,
        toDateStr(p.lastWateredDate),
        nextStr,
        status,
        p.sunlightRequirement,
        p.soilType,
        p.healthStatus,
        p._count.wateringHistories,
        p.notes || '',
      ]
        .map(escapeCsv)
        .join(',');
    });

    const csvContent = [headers.map(escapeCsv).join(','), ...rows].join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="verdantpulse-plant-report-${todayStr}.csv"`
    );
    return res.send(csvContent);
  } catch (err) {
    console.error('[Analytics] CSV export error:', err);
    return res.status(500).json({ error: 'Failed to export CSV report.' });
  }
};

const cron = require('node-cron');
const prisma = require('../config/prisma');
const {
  diffDays,
  toDateStr,
  getUserLocalDateTime,
  parseHHMMToMinutes,
} = require('../utils/dateUtils');
const {
  dispatchMultiChannelNotification,
  getOrCreateUserSettings,
} = require('./notificationService');

let scheduledTask = null;
const MAX_URGENT_ALERTS_PER_CYCLE = 4;

/**
 * Smart Plant Protection & Tiered Watering Reminder Check:
 * - Respects user's local timezone
 * - Respects each plant's individual watering frequency & nextWateringDate
 * - Never triggers watering alerts for future-scheduled plants or plants already watered today
 * - Never recommends watering a plant flagged with Overwatering Warning
 * - Tier 1: Daily Watering Reminder (after morningReminderTime)
 * - Tier 2: Missed Watering Alert (after eveningReminderTime)
 * - Tier 3: Urgent Plant Protection Alert (overdue plants, capped & interval-throttled)
 * - Automatic Photo Monitoring Reminder (2, 3, or 7 days)
 */
async function checkUserReminders(userId, options = {}) {
  const now = options.now instanceof Date ? options.now : new Date();
  const settings = await getOrCreateUserSettings(userId);
  const localNow = getUserLocalDateTime(settings.timezone, now);
  const localTodayStr = localNow.dateStr;
  const curMinutes = localNow.minutesOfDay;
  const morningMinutes = parseHHMMToMinutes(settings.morningReminderTime || '08:00');
  const eveningMinutes = parseHHMMToMinutes(settings.eveningReminderTime || '19:00');

  const plants = await prisma.plant.findMany({ where: { userId } });
  if (!plants.length) {
    return {
      created: 0,
      dailyReminders: 0,
      missedAlerts: 0,
      urgentAlerts: 0,
      photoReminders: 0,
    };
  }

  let created = 0;
  let dailyReminders = 0;
  let missedAlerts = 0;
  let urgentAlerts = 0;
  let photoReminders = 0;

  for (const plant of plants) {
    const nextStr = toDateStr(plant.nextWateringDate);
    const lastStr = toDateStr(plant.lastWateredDate);
    const delta = diffDays(nextStr, localTodayStr);
    const isOverwatered = plant.healthStatus === 'Overwatering Warning';
    const wateredToday = lastStr === localTodayStr;

    // Rule: Do not send watering alerts after a plant has been marked as watered today
    if (!wateredToday) {
      if (isOverwatered && delta <= 0) {
        // Rule: Never recommend watering a plant that may be suffering from overwatering
        const res = await dispatchMultiChannelNotification({
          userId,
          plantId: plant.id,
          type: 'health',
          priority: 'high',
          alertKey: `overwater_guard:${plant.id}:${localTodayStr}`,
          title: `Overwatering Protection: ${plant.name}`,
          message: `${plant.name} is flagged with Overwatering Warning. Do NOT water it today—check soil moisture and pot drainage until the soil dries adequately.`,
          dueDate: plant.nextWateringDate,
          metadata: { plantName: plant.name, overwateringProtection: true },
          preferenceKey: 'healthWarningsEnabled',
          now,
        });
        if (!res.skippedDuplicate && res.notification) created += 1;
      } else if (delta === 0) {
        // Plant is scheduled for watering TODAY
        if (settings.wateringReminders && curMinutes >= morningMinutes) {
          const dailyRes = await dispatchMultiChannelNotification({
            userId,
            plantId: plant.id,
            type: 'daily_reminder',
            priority: 'normal',
            alertKey: `daily:${plant.id}:${nextStr}`,
            title: `Watering Reminder: ${plant.name}`,
            message: `Watering Reminder: Your ${plant.name} needs attention today. Please check the soil moisture and water if required.`,
            dueDate: plant.nextWateringDate,
            metadata: {
              plantName: plant.name,
              nextWateringDate: nextStr,
              frequencyDays: plant.wateringFrequencyDays,
            },
            emailSubject: `Watering Reminder: ${plant.name}`,
            smsBody: `Watering Reminder: Your ${plant.name} needs attention today. Please check the soil moisture and water if required.`,
            preferenceKey: 'wateringReminders',
            now,
          });
          if (!dailyRes.skippedDuplicate && dailyRes.notification) {
            dailyReminders += 1;
            created += 1;
          }
        }

        // Missed Watering Alert (past evening deadline and still not watered today)
        if (settings.missedWateringAlerts && curMinutes >= eveningMinutes) {
          const missedRes = await dispatchMultiChannelNotification({
            userId,
            plantId: plant.id,
            type: 'missed_watering',
            priority: 'high',
            alertKey: `missed:${plant.id}:${nextStr}`,
            title: `Missed Watering: ${plant.name}`,
            message: `Important: Your ${plant.name} has missed its scheduled watering. Please check the soil moisture and water it if needed. Prolonged dryness can damage your plant.`,
            dueDate: plant.nextWateringDate,
            metadata: { plantName: plant.name, scheduledDate: nextStr },
            emailSubject: `Important: ${plant.name} Missed Scheduled Watering`,
            smsBody: `Important: Your ${plant.name} has missed its scheduled watering. Please check the soil moisture and water it if needed. Prolonged dryness can damage your plant.`,
            preferenceKey: 'missedWateringAlerts',
            now,
          });
          if (!missedRes.skippedDuplicate && missedRes.notification) {
            missedAlerts += 1;
            created += 1;
          }
        }
      } else if (delta < 0) {
        // Plant is genuinely OVERDUE (delta < 0)
        const daysOverdue = Math.abs(delta);
        const cyclePrefix = `urgent:${plant.id}:${nextStr}:`;

        const priorUrgent = await prisma.notification.findMany({
          where: {
            userId,
            plantId: plant.id,
            alertKey: { startsWith: cyclePrefix },
          },
          orderBy: { createdAt: 'desc' },
        });

        // Cap total urgent messages per overdue cycle and enforce repeat interval
        if (priorUrgent.length < MAX_URGENT_ALERTS_PER_CYCLE) {
          const repeatMs = (settings.urgentAlertRepeatHours || 24) * 60 * 60 * 1000;
          const lastSentAt = priorUrgent[0]?.createdAt ? new Date(priorUrgent[0].createdAt).getTime() : 0;
          const elapsedMs = now.getTime() - lastSentAt;

          if (!lastSentAt || elapsedMs >= repeatMs) {
            const seq = priorUrgent.length + 1;
            const dryWarning =
              plant.healthStatus === 'Dry Soil Warning'
                ? 'Dry Soil Warning is active—water thoroughly until excess drains.'
                : 'Check the top 1–2 inches of soil moisture and recent notes before watering; missing one watering rarely harms a healthy plant.';

            const urgentRes = await dispatchMultiChannelNotification({
              userId,
              plantId: plant.id,
              type: 'urgent_alert',
              priority: 'critical',
              alertKey: `${cyclePrefix}${seq}`,
              title: `Urgent Plant Protection: ${plant.name} (${daysOverdue}d overdue)`,
              message: `Urgent Alert: Your ${plant.name} is ${daysOverdue} day${
                daysOverdue > 1 ? 's' : ''
              } overdue for watering (due ${nextStr}). ${dryWarning}`,
              dueDate: plant.nextWateringDate,
              metadata: {
                plantName: plant.name,
                daysOverdue,
                scheduledDate: nextStr,
                careInstruction: dryWarning,
              },
              emailSubject: `Urgent Plant Protection: ${plant.name} is ${daysOverdue} day(s) overdue`,
              smsBody: `Urgent VerdantPulse Alert: ${plant.name} is ${daysOverdue}d overdue (due ${nextStr}). Check soil moisture and water if dry.`,
              preferenceKey: 'missedWateringAlerts',
              now,
            });

            if (!urgentRes.skippedDuplicate && urgentRes.notification) {
              urgentAlerts += 1;
              created += 1;
            }
          }
        }
      }
      // Note: When delta > 0 (next watering date is in the future), we intentionally do NOT send
      // daily, missed, or urgent watering alerts!
    }

    // Automatic Photo Monitoring Interval Check (Every 2, 3, or 7 days)
    if (settings.photoRemindersEnabled) {
      const intervalDays = plant.photoMonitoringIntervalDays || settings.photoReminderIntervalDays || 3;
      const lastPhotoRef = plant.lastPhotoUploadAt || plant.createdAt;
      const daysSincePhoto = diffDays(localTodayStr, toDateStr(lastPhotoRef));

      if (daysSincePhoto >= intervalDays) {
        const photoRes = await dispatchMultiChannelNotification({
          userId,
          plantId: plant.id,
          type: 'photo_reminder',
          priority: 'normal',
          alertKey: `photo:${plant.id}:${localTodayStr}`,
          title: `Photo Check-In Due: ${plant.name}`,
          message: `It has been ${daysSincePhoto} day(s) since the last photo check for ${plant.name} (every ${intervalDays} days). Upload a new photograph in AI Disease Detection to track plant health over time.`,
          metadata: {
            plantName: plant.name,
            intervalDays,
            daysSincePhoto,
          },
          preferenceKey: 'photoRemindersEnabled',
          now,
        });
        if (!photoRes.skippedDuplicate && photoRes.notification) {
          photoReminders += 1;
          created += 1;
        }
      }
    }
  }

  if (photoReminders > 0) {
    await prisma.userNotificationSettings.update({
      where: { userId },
      data: { lastPhotoReminderAt: now },
    });
  }

  return {
    timezone: localNow.timezone,
    localDate: localTodayStr,
    localTime: localNow.timeStr,
    created,
    dailyReminders,
    missedAlerts,
    urgentAlerts,
    photoReminders,
  };
}

async function checkAllReminders(options = {}) {
  try {
    const users = await prisma.user.findMany({ select: { id: true } });
    let totalCreated = 0;
    let totalPhoto = 0;
    let totalDaily = 0;
    let totalMissed = 0;
    let totalUrgent = 0;

    for (const user of users) {
      const res = await checkUserReminders(user.id, options);
      totalCreated += res.created;
      totalPhoto += res.photoReminders || 0;
      totalDaily += res.dailyReminders || 0;
      totalMissed += res.missedAlerts || 0;
      totalUrgent += res.urgentAlerts || 0;
    }

    return {
      usersChecked: users.length,
      notificationsCreated: totalCreated,
      dailyReminders: totalDaily,
      missedAlerts: totalMissed,
      urgentAlerts: totalUrgent,
      photoReminders: totalPhoto,
    };
  } catch (err) {
    console.error('[Scheduler] Error checking reminders:', err.message);
    return { error: err.message };
  }
}

function startScheduler() {
  if (scheduledTask) return;

  checkAllReminders().then((res) => {
    if (res && !res.error) {
      console.log(
        `[Scheduler] Initial scan complete: ${res.usersChecked} user(s), ${res.notificationsCreated} new reminder(s).`
      );
    }
  });

  // Runs every 10 minutes to catch morningReminderTime, eveningReminderTime, and repeat intervals in each user's local timezone
  scheduledTask = cron.schedule('*/10 * * * *', async () => {
    const res = await checkAllReminders();
    if (res && res.notificationsCreated > 0) {
      console.log(
        `[Scheduler] Created ${res.notificationsCreated} alert(s) [daily=${res.dailyReminders}, missed=${res.missedAlerts}, urgent=${res.urgentAlerts}, photo=${res.photoReminders}].`
      );
    }
  });
}

module.exports = {
  checkUserReminders,
  checkAllReminders,
  startScheduler,
};

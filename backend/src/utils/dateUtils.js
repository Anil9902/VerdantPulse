/**
 * Date & timezone utilities normalized to calendar dates (YYYY-MM-DD) stored at 12:00:00.000Z
 * so timezone offsets never shift a plant's watering day across midnight.
 */

function toDateStr(input) {
  if (!input) return getTodayStr();
  if (typeof input === 'string') {
    const match = input.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return getTodayStr();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayStr(tz) {
  if (tz && isValidTimezone(tz)) {
    return getUserLocalDateTime(tz).dateStr;
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isValidTimezone(tz) {
  if (!tz || typeof tz !== 'string') return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function getUserLocalDateTime(tz = 'Asia/Kolkata', now = new Date()) {
  const safeTz = isValidTimezone(tz) ? tz : Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hh = map.hour === '24' ? '00' : map.hour;
  const mm = map.minute || '00';
  const timeStr = `${hh}:${mm}`;
  return {
    timezone: safeTz,
    dateStr: `${map.year}-${map.month}-${map.day}`,
    timeStr,
    minutesOfDay: parseHHMMToMinutes(timeStr),
  };
}

function parseHHMMToMinutes(hhmm = '00:00') {
  const match = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

function isWithinQuietHours(currentTimeStr, startStr = '22:00', endStr = '07:00') {
  const cur = parseHHMMToMinutes(currentTimeStr);
  const start = parseHHMMToMinutes(startStr);
  const end = parseHHMMToMinutes(endStr);

  if (start === end) return false;
  if (start < end) {
    return cur >= start && cur < end;
  }
  // Overnight quiet hours (e.g. 22:00 to 07:00)
  return cur >= start || cur < end;
}

function parseToNoonUTC(input) {
  const str = toDateStr(input);
  return new Date(`${str}T12:00:00.000Z`);
}

function addDays(input, days) {
  const d = parseToNoonUTC(input);
  d.setUTCDate(d.getUTCDate() + Number(days || 0));
  return d;
}

function addDaysStr(input, days) {
  return toDateStr(addDays(input, days));
}

function diffDays(dateA, dateB) {
  const a = parseToNoonUTC(dateA);
  const b = parseToNoonUTC(dateB);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((a.getTime() - b.getTime()) / msPerDay);
}

function classifyWateringStatus(nextWateringDate, todayStr = getTodayStr()) {
  const delta = diffDays(nextWateringDate, todayStr);
  if (delta < 0) return 'overdue';
  if (delta === 0) return 'due_today';
  if (delta <= 2) return 'upcoming_soon';
  return 'scheduled';
}

function computeSmartProtection(plant, todayStr = getTodayStr()) {
  const nextStr = toDateStr(plant.nextWateringDate);
  const lastStr = toDateStr(plant.lastWateredDate);
  const delta = diffDays(nextStr, todayStr);
  const isOverwatered = plant.healthStatus === 'Overwatering Warning';
  const daysOverdue = delta < 0 ? Math.abs(delta) : 0;

  if (isOverwatered) {
    return {
      smartStatus: 'Needs Attention',
      isOverwatered: true,
      daysOverdue,
      allowWateringRecommendation: false,
      careInstruction:
        'Overwatering Warning logged: Do NOT water right now. Let the soil dry deeper down and check pot drainage holes.',
    };
  }

  if (delta < 0) {
    const dryNote =
      plant.healthStatus === 'Dry Soil Warning'
        ? 'Dry Soil Warning is active—water thoroughly until excess drains.'
        : 'Check the top 1–2 inches of soil moisture and user observations before watering; one missed watering rarely harms healthy plants.';
    return {
      smartStatus: 'Watering Overdue',
      isOverwatered: false,
      daysOverdue,
      allowWateringRecommendation: true,
      careInstruction: `Overdue by ${daysOverdue} day${daysOverdue > 1 ? 's' : ''}. ${dryNote}`,
    };
  }

  if (plant.healthStatus === 'Dry Soil Warning' || plant.healthStatus === 'Needs Attention') {
    return {
      smartStatus: 'Needs Attention',
      isOverwatered: false,
      daysOverdue: 0,
      allowWateringRecommendation: plant.healthStatus === 'Dry Soil Warning',
      careInstruction: `Logged as ${plant.healthStatus}. Inspect foliage and check soil moisture before adjusting watering.`,
    };
  }

  if (delta === 0) {
    return {
      smartStatus: 'Water Today',
      isOverwatered: false,
      daysOverdue: 0,
      allowWateringRecommendation: true,
      careInstruction:
        'Scheduled for watering today. Check soil moisture with your finger and water if dry.',
    };
  }

  if (lastStr === todayStr) {
    return {
      smartStatus: 'Watered Today',
      isOverwatered: false,
      daysOverdue: 0,
      allowWateringRecommendation: false,
      careInstruction: `Watered today. Next scheduled check is ${nextStr}.`,
    };
  }

  return {
    smartStatus: 'Healthy',
    isOverwatered: false,
    daysOverdue: 0,
    allowWateringRecommendation: false,
    careInstruction: `On schedule (every ${plant.wateringFrequencyDays} day${
      plant.wateringFrequencyDays > 1 ? 's' : ''
    }). Next watering due ${nextStr}.`,
  };
}

function getStartOfDayUTC(dateStr) {
  return new Date(`${toDateStr(dateStr)}T00:00:00.000Z`);
}

function getEndOfDayUTC(dateStr) {
  return new Date(`${toDateStr(dateStr)}T23:59:59.999Z`);
}

module.exports = {
  toDateStr,
  getTodayStr,
  isValidTimezone,
  getUserLocalDateTime,
  parseHHMMToMinutes,
  isWithinQuietHours,
  parseToNoonUTC,
  addDays,
  addDaysStr,
  diffDays,
  classifyWateringStatus,
  computeSmartProtection,
  getStartOfDayUTC,
  getEndOfDayUTC,
};

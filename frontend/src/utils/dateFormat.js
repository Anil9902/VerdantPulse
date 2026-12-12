export function getTodayLocalStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToStr(dateStr, days) {
  if (!dateStr) return getTodayLocalStr();
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + Number(days || 0)));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatReadableDate(dateStr) {
  if (!dateStr) return '—';
  const clean = String(dateStr).slice(0, 10);
  const [y, m, d] = clean.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDueBadge(daysUntil) {
  if (daysUntil === undefined || daysUntil === null) return { label: 'Scheduled', tone: 'neutral' };
  if (daysUntil < 0) {
    const abs = Math.abs(daysUntil);
    return { label: `${abs} day${abs > 1 ? 's' : ''} overdue`, tone: 'danger' };
  }
  if (daysUntil === 0) return { label: 'Due Today', tone: 'warning' };
  if (daysUntil === 1) return { label: 'Due Tomorrow', tone: 'teal' };
  return { label: `In ${daysUntil} days`, tone: 'success' };
}

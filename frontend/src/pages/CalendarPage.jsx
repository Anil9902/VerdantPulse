import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Droplets,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sun,
  Sprout,
} from 'lucide-react';
import api, { resolveImageUrl } from '../api/client';
import { addDaysToStr, formatReadableDate, getTodayLocalStr } from '../utils/dateFormat';
import { useToast } from '../context/ToastContext';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getMonthRange(year, month) {
  const firstDay = new Date(Date.UTC(year, month, 1));
  const startOffset = firstDay.getUTCDay();
  const gridStart = new Date(Date.UTC(year, month, 1 - startOffset));
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(Date.UTC(gridStart.getUTCFullYear(), gridStart.getUTCMonth(), gridStart.getUTCDate() + i));
    const dateStr = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
      dt.getUTCDate()
    ).padStart(2, '0')}`;
    cells.push({
      dateStr,
      dayNum: dt.getUTCDate(),
      inMonth: dt.getUTCMonth() === month,
    });
  }
  return cells;
}

function getWeekRange(anchorStr) {
  const [y, m, d] = anchorStr.split('-').map(Number);
  const anchor = new Date(Date.UTC(y, m - 1, d));
  const dow = anchor.getUTCDay();
  const cells = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(Date.UTC(y, m - 1, d - dow + i));
    const dateStr = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
      dt.getUTCDate()
    ).padStart(2, '0')}`;
    cells.push({
      dateStr,
      dayNum: dt.getUTCDate(),
      dayName: WEEKDAYS[i],
      inMonth: true,
    });
  }
  return cells;
}

export default function CalendarPage() {
  const { refreshTick, triggerGlobalRefresh } = useOutletContext();
  const { showToast } = useToast();
  const todayStr = getTodayLocalStr();

  const [viewMode, setViewMode] = useState('month'); // 'month' | 'week'
  const [cursorDate, setCursorDate] = useState(() => {
    const [y, m] = todayStr.split('-').map(Number);
    return { year: y, month: m - 1, weekAnchor: todayStr };
  });
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [wateringId, setWateringId] = useState(null);

  const cells = useMemo(() => {
    if (viewMode === 'week') return getWeekRange(cursorDate.weekAnchor);
    return getMonthRange(cursorDate.year, cursorDate.month);
  }, [viewMode, cursorDate]);

  const startRange = cells[0]?.dateStr;
  const endRange = cells[cells.length - 1]?.dateStr;

  const loadCalendar = useCallback(async () => {
    if (!startRange || !endRange) return;
    try {
      const { data } = await api.get('/calendar', {
        params: { start: startRange, end: endRange },
      });
      setEvents(data.events || []);
    } catch {
      showToast('Failed to load calendar events.', 'error');
    } finally {
      setLoading(false);
    }
  }, [startRange, endRange, showToast]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar, refreshTick]);

  const eventsByDate = useMemo(() => {
    const map = {};
    for (const ev of events) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [events]);

  const navigatePrev = () => {
    if (viewMode === 'week') {
      setCursorDate((prev) => ({
        ...prev,
        weekAnchor: addDaysToStr(prev.weekAnchor, -7),
      }));
    } else {
      setCursorDate((prev) => {
        const dt = new Date(Date.UTC(prev.year, prev.month - 1, 1));
        return { ...prev, year: dt.getUTCFullYear(), month: dt.getUTCMonth() };
      });
    }
  };

  const navigateNext = () => {
    if (viewMode === 'week') {
      setCursorDate((prev) => ({
        ...prev,
        weekAnchor: addDaysToStr(prev.weekAnchor, 7),
      }));
    } else {
      setCursorDate((prev) => {
        const dt = new Date(Date.UTC(prev.year, prev.month + 1, 1));
        return { ...prev, year: dt.getUTCFullYear(), month: dt.getUTCMonth() };
      });
    }
  };

  const jumpToday = () => {
    const [y, m] = todayStr.split('-').map(Number);
    setCursorDate({ year: y, month: m - 1, weekAnchor: todayStr });
    setSelectedDate(todayStr);
  };

  const handleMarkWatered = async (plantId) => {
    setWateringId(plantId);
    try {
      const { data } = await api.post(`/watering/${plantId}/mark-watered`);
      showToast(data.message, 'success');
      await loadCalendar();
      triggerGlobalRefresh();
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not update watering.', 'error');
    } finally {
      setWateringId(null);
    }
  };

  const headerTitle =
    viewMode === 'month'
      ? new Date(Date.UTC(cursorDate.year, cursorDate.month, 1)).toLocaleDateString('en-US', {
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        })
      : `Week of ${formatReadableDate(cells[0]?.dateStr)} – ${formatReadableDate(cells[6]?.dateStr)}`;

  const selectedEvents = eventsByDate[selectedDate] || [];

  const pillColor = (type) => {
    if (type === 'completed') return { bg: '#dcfce7', fg: '#15803d', border: '#bbf7d0' };
    if (type === 'overdue') return { bg: '#fff1f0', fg: '#c53030', border: '#fecaca' };
    if (type === 'due_today') return { bg: '#fef3c7', fg: '#b45309', border: '#fde68a' };
    return { bg: '#ccfbf1', fg: '#0f766e', border: '#99f6e4' };
  };

  return (
    <div className="animate-in calendar-layout">
      {/* Main Calendar Card */}
      <div className="card" style={{ padding: 20 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 18,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button className="btn-icon" onClick={navigatePrev} aria-label="Previous">
              <ChevronLeft size={18} />
            </button>
            <h2 style={{ fontSize: '1.15rem', minWidth: 185 }}>{headerTitle}</h2>
            <button className="btn-icon" onClick={navigateNext} aria-label="Next">
              <ChevronRight size={18} />
            </button>
            <button className="btn btn-outline btn-sm" onClick={jumpToday}>
              Today
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, background: 'var(--bg-cream)', padding: 4, borderRadius: 10 }}>
            <button
              className={`btn btn-sm ${viewMode === 'month' ? 'btn-primary' : ''}`}
              style={viewMode !== 'month' ? { background: 'transparent', color: 'var(--text-secondary)' } : {}}
              onClick={() => setViewMode('month')}
            >
              Monthly
            </button>
            <button
              className={`btn btn-sm ${viewMode === 'week' ? 'btn-primary' : ''}`}
              style={viewMode !== 'week' ? { background: 'transparent', color: 'var(--text-secondary)' } : {}}
              onClick={() => setViewMode('week')}
            >
              Weekly
            </button>
          </div>
        </div>

        {/* Legend */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 14, fontSize: '0.78rem' }}>
          <span className="badge badge-success">Completed</span>
          <span className="badge badge-warning">Due Today</span>
          <span className="badge badge-danger">Overdue</span>
          <span className="badge badge-teal">Pending / Projected</span>
        </div>

        {/* Weekday Headers */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6, marginBottom: 6 }}>
          {WEEKDAYS.map((wd) => (
            <div
              key={wd}
              style={{
                textAlign: 'center',
                fontSize: '0.74rem',
                fontWeight: 700,
                color: 'var(--text-muted)',
                textTransform: 'uppercase',
                padding: '4px 0',
              }}
            >
              {wd}
            </div>
          ))}
        </div>

        {/* Calendar Cells */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
          {cells.map((cell) => {
            const dayEvents = eventsByDate[cell.dateStr] || [];
            const isToday = cell.dateStr === todayStr;
            const isSelected = cell.dateStr === selectedDate;
            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDate(cell.dateStr)}
                style={{
                  textAlign: 'left',
                  minHeight: viewMode === 'week' ? 168 : 94,
                  padding: 8,
                  borderRadius: 12,
                  border: isSelected
                    ? '2px solid var(--forest-800)'
                    : isToday
                    ? '1.5px solid var(--forest-600)'
                    : '1px solid var(--border-subtle)',
                  background: isSelected
                    ? 'rgba(216, 243, 220, 0.35)'
                    : cell.inMonth
                    ? '#ffffff'
                    : '#f8f7f3',
                  opacity: cell.inMonth ? 1 : 0.58,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                  overflow: 'hidden',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                  <span
                    className="tabular-nums"
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: isToday ? 800 : 600,
                      width: 24,
                      height: 24,
                      borderRadius: 7,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: isToday ? 'var(--forest-800)' : 'transparent',
                      color: isToday ? '#fff' : 'var(--text-primary)',
                    }}
                  >
                    {cell.dayNum}
                  </span>
                  {dayEvents.length > 0 && (
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      {dayEvents.length}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, width: '100%' }}>
                  {dayEvents.slice(0, viewMode === 'week' ? 6 : 2).map((ev) => {
                    const c = pillColor(ev.type);
                    return (
                      <div
                        key={ev.id}
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 600,
                          padding: '2px 6px',
                          borderRadius: 6,
                          background: c.bg,
                          color: c.fg,
                          border: `1px solid ${c.border}`,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {ev.plantName}
                      </div>
                    );
                  })}
                  {dayEvents.length > (viewMode === 'week' ? 6 : 2) && (
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', paddingLeft: 4 }}>
                      +{dayEvents.length - (viewMode === 'week' ? 6 : 2)} more
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Date Details Panel */}
      <div className="card" style={{ alignSelf: 'start', position: 'sticky', top: 86 }}>
        <div style={{ marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            Selected Date
          </div>
          <h3 style={{ fontSize: '1.15rem', marginTop: 2 }}>{formatReadableDate(selectedDate)}</h3>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            {selectedEvents.length} plant watering event{selectedEvents.length === 1 ? '' : 's'}
          </p>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading date details...</p>
        ) : selectedEvents.length === 0 ? (
          <div style={{ padding: '28px 12px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <Sprout size={32} color="#74c69d" style={{ marginBottom: 8 }} />
            <p style={{ fontSize: '0.88rem' }}>No watering tasks scheduled or logged on this date.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {selectedEvents.map((ev) => {
              const isCompleted = ev.type === 'completed';
              const isOverdue = ev.type === 'overdue';
              const isDueToday = ev.type === 'due_today';

              return (
                <div
                  key={ev.id}
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    background: 'var(--bg-cream)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <img
                      src={resolveImageUrl(ev.photoUrl)}
                      alt={ev.plantName}
                      style={{ width: 50, height: 50, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>{ev.plantName}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {ev.category} • Every {ev.wateringFrequencyDays}d
                      </div>
                    </div>
                    <span
                      className={`badge ${
                        isCompleted
                          ? 'badge-success'
                          : isOverdue
                          ? 'badge-danger'
                          : isDueToday
                          ? 'badge-warning'
                          : 'badge-teal'
                      }`}
                    >
                      {isCompleted ? (
                        <CheckCircle2 size={12} />
                      ) : isOverdue ? (
                        <AlertTriangle size={12} />
                      ) : (
                        <Clock size={12} />
                      )}
                      {ev.statusLabel}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Sun size={13} color="#d97706" /> {ev.sunlightRequirement}
                    </span>
                    <span>Soil: {ev.soilType}</span>
                  </div>

                  {ev.notes && (
                    <div style={{ fontSize: '0.79rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                      “{ev.notes}”
                    </div>
                  )}

                  {!isCompleted && !ev.isProjected && (
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => handleMarkWatered(ev.plantId)}
                      disabled={wateringId === ev.plantId}
                    >
                      <Droplets size={14} />
                      {wateringId === ev.plantId ? 'Updating...' : 'Mark as Watered'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useEffect, useState, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Droplets,
  CalendarClock,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Calendar,
  X,
} from 'lucide-react';
import api, { resolveImageUrl } from '../api/client';
import { formatReadableDate, formatDueBadge, getTodayLocalStr } from '../utils/dateFormat';
import { useToast } from '../context/ToastContext';

export default function SchedulePage() {
  const { refreshTick, triggerGlobalRefresh } = useOutletContext();
  const { showToast } = useToast();

  const [schedule, setSchedule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [wateringId, setWateringId] = useState(null);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newDate, setNewDate] = useState(getTodayLocalStr());
  const [rescheduleNotes, setRescheduleNotes] = useState('');
  const [savingReschedule, setSavingReschedule] = useState(false);

  const loadSchedule = useCallback(async () => {
    try {
      const { data } = await api.get('/watering/schedule');
      setSchedule(data);
    } catch {
      showToast('Failed to load watering schedule.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule, refreshTick]);

  const handleMarkWatered = async (plant) => {
    setWateringId(plant.id);
    try {
      const { data } = await api.post(`/watering/${plant.id}/mark-watered`);
      showToast(data.message, 'success');
      await loadSchedule();
      triggerGlobalRefresh();
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not mark as watered.', 'error');
    } finally {
      setWateringId(null);
    }
  };

  const openReschedule = (plant) => {
    setRescheduleTarget(plant);
    setNewDate(plant.nextWateringDateStr || getTodayLocalStr());
    setRescheduleNotes('');
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    setSavingReschedule(true);
    try {
      const { data } = await api.post(`/watering/${rescheduleTarget.id}/reschedule`, {
        nextWateringDate: newDate,
        notes: rescheduleNotes,
      });
      showToast(data.message, 'info');
      setRescheduleTarget(null);
      await loadSchedule();
      triggerGlobalRefresh();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to reschedule.', 'error');
    } finally {
      setSavingReschedule(false);
    }
  };

  if (loading) {
    return (
      <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading watering schedule...
      </div>
    );
  }

  const overdue = schedule?.overdue || [];
  const dueToday = schedule?.dueToday || [];
  const upcoming = schedule?.upcoming || [];
  const history = schedule?.history || [];

  const renderSection = (title, subtitle, items, emptyText, accentColor, IconComp) => (
    <div className="card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: accentColor.bg,
              color: accentColor.fg,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <IconComp size={18} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.05rem' }}>
              {title} ({items.length})
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{subtitle}</p>
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <div style={{ padding: '18px 14px', borderRadius: 12, background: 'var(--bg-cream)', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          {emptyText}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Plant</th>
                <th>Frequency</th>
                <th>Last Watered</th>
                <th>Next Watering Date</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((plant) => {
                const due = formatDueBadge(plant.daysUntilWatering);
                return (
                  <tr key={plant.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <img
                          src={resolveImageUrl(plant.photoUrl)}
                          alt={plant.name}
                          style={{ width: 40, height: 40, borderRadius: 9, objectFit: 'cover' }}
                        />
                        <div>
                          <div style={{ fontWeight: 700 }}>{plant.name}</div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{plant.category}</div>
                        </div>
                      </div>
                    </td>
                    <td className="tabular-nums">Every {plant.wateringFrequencyDays} days</td>
                    <td className="tabular-nums">{formatReadableDate(plant.lastWateredDateStr)}</td>
                    <td className="tabular-nums" style={{ fontWeight: 600 }}>
                      {formatReadableDate(plant.nextWateringDateStr)}
                    </td>
                    <td>
                      <span className={`badge badge-${due.tone}`}>{due.label}</span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 8 }}>
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => handleMarkWatered(plant)}
                          disabled={wateringId === plant.id}
                        >
                          <Droplets size={14} />
                          {wateringId === plant.id ? 'Saving...' : 'Mark as Watered'}
                        </button>
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => openReschedule(plant)}
                        >
                          <CalendarClock size={14} /> Reschedule
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {renderSection(
        'Overdue Watering',
        'Plants past their scheduled watering date',
        overdue,
        'Great job! No overdue plants right now.',
        { bg: 'var(--danger-bg)', fg: 'var(--danger-text)' },
        AlertTriangle
      )}

      {renderSection(
        "Today's Watering Tasks",
        `Scheduled for today (${formatReadableDate(schedule?.today)})`,
        dueToday,
        'No remaining watering tasks due today.',
        { bg: 'var(--warning-bg)', fg: 'var(--warning-text)' },
        Droplets
      )}

      {renderSection(
        'Upcoming Watering',
        'Scheduled future watering dates across your collection',
        upcoming,
        'No upcoming scheduled plants found.',
        { bg: 'var(--bg-sage)', fg: 'var(--forest-800)' },
        Clock
      )}

      {/* Watering History */}
      <div className="card">
        <div style={{ marginBottom: 14 }}>
          <h3 style={{ fontSize: '1.05rem' }}>Watering History</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Recent completed and rescheduled watering events stored in SQLite
          </p>
        </div>

        {history.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>No watering history recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Plant</th>
                  <th>Date</th>
                  <th>Scheduled Target</th>
                  <th>Outcome</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                        <img
                          src={resolveImageUrl(h.plant?.photoUrl)}
                          alt={h.plant?.name || 'Plant'}
                          style={{ width: 32, height: 32, borderRadius: 8, objectFit: 'cover' }}
                        />
                        <span style={{ fontWeight: 600 }}>{h.plant?.name || 'Removed plant'}</span>
                      </div>
                    </td>
                    <td className="tabular-nums">{formatReadableDate(h.wateredDateStr)}</td>
                    <td className="tabular-nums">{formatReadableDate(h.scheduledDateStr)}</td>
                    <td>
                      <span
                        className={`badge ${
                          h.status === 'completed'
                            ? h.wasOverdue
                              ? 'badge-warning'
                              : 'badge-success'
                            : 'badge-teal'
                        }`}
                      >
                        <CheckCircle2 size={12} />
                        {h.status === 'completed'
                          ? h.wasOverdue
                            ? 'Completed (Late)'
                            : 'Completed'
                          : 'Rescheduled'}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{h.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="modal-backdrop" onClick={() => setRescheduleTarget(null)}>
          <div className="modal-panel" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 style={{ fontSize: '1.08rem' }}>Reschedule {rescheduleTarget.name}</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Current due date: {formatReadableDate(rescheduleTarget.nextWateringDateStr)}
                </p>
              </div>
              <button className="btn-icon" onClick={() => setRescheduleTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleRescheduleSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Calendar size={14} /> New Next Watering Date
                  </label>
                  <input
                    type="date"
                    className="form-input"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Reason / Note (Optional)</label>
                  <input
                    className="form-input"
                    placeholder="e.g., Soil still damp after rainy week"
                    value={rescheduleNotes}
                    onChange={(e) => setRescheduleNotes(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setRescheduleTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingReschedule}>
                  {savingReschedule ? 'Saving...' : 'Save New Date'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

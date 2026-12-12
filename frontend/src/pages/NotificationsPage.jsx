import React, { useEffect, useState, useCallback } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  RefreshCw,
  Trash2,
  AlertTriangle,
  Camera,
  Droplets,
  HeartPulse,
  CheckCircle2,
  Settings,
} from 'lucide-react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatReadableDate } from '../utils/dateFormat';

const FILTER_TABS = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'disease_alert', label: 'Disease Alerts' },
  { key: 'photo_reminder', label: 'Photo Reminders' },
  { key: 'watering', label: 'Watering Alerts' },
  { key: 'watered', label: 'Confirmations' },
];

export default function NotificationsPage() {
  const { refreshTick, triggerGlobalRefresh } = useOutletContext();
  const { showToast } = useToast();

  const [notifications, setNotifications] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [tab, setTab] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const [notifRes, diseaseRes] = await Promise.all([
        api.get('/notifications'),
        api.get('/disease/reports'),
      ]);
      setNotifications(notifRes.data.notifications || []);
      setUnreadCount(notifRes.data.unreadCount || 0);
      setAlerts(diseaseRes.data.alerts || []);
    } catch {
      showToast('Failed to load notifications.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll, refreshTick]);

  const handleMarkRead = async (id) => {
    await api.patch(`/notifications/${id}/read`);
    await loadAll();
    triggerGlobalRefresh();
  };

  const handleMarkAllRead = async () => {
    await api.patch('/notifications/read-all');
    await loadAll();
    triggerGlobalRefresh();
    showToast('All notifications marked as read.', 'success');
  };

  const handleDelete = async (id) => {
    await api.delete(`/notifications/${id}`);
    await loadAll();
    triggerGlobalRefresh();
  };

  const handleScanNow = async () => {
    try {
      const { data } = await api.post('/notifications/check');
      await loadAll();
      triggerGlobalRefresh();
      showToast(data.message, 'info');
    } catch {
      showToast('Failed to run schedule check.', 'error');
    }
  };

  const handleResolveAlert = async (id) => {
    await api.patch(`/disease/alerts/${id}/resolve`);
    await loadAll();
    triggerGlobalRefresh();
  };

  const filtered = notifications.filter((n) => {
    if (tab === 'unread') return !n.isRead;
    if (tab === 'disease_alert') return n.type === 'disease_alert';
    if (tab === 'photo_reminder') return n.type === 'photo_reminder';
    if (tab === 'watering')
      return [
        'overdue',
        'due_today',
        'upcoming',
        'daily_reminder',
        'missed_watering',
        'urgent_alert',
      ].includes(n.type);
    if (tab === 'watered') return n.type === 'watered';
    return true;
  });

  const getIcon = (type) => {
    if (type === 'disease_alert' || type === 'urgent_alert' || type === 'missed_watering') {
      return <AlertTriangle size={16} color="#c53030" />;
    }
    if (type === 'photo_reminder') return <Camera size={16} color="#0f766e" />;
    if (type === 'health') return <HeartPulse size={16} color="#b45309" />;
    if (type === 'watered') return <CheckCircle2 size={16} color="#15803d" />;
    if (['overdue', 'due_today', 'upcoming', 'daily_reminder'].includes(type)) {
      return <Droplets size={16} color="#2d6a4f" />;
    }
    return <Bell size={16} color="#1b4332" />;
  };

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header Toolbar */}
      <div
        className="card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.15rem' }}>Notification & Alert Center ({unreadCount} unread)</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Watering confirmations, upcoming & overdue reminders, photo monitoring prompts, and disease alerts
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-outline btn-sm" onClick={handleScanNow}>
            <RefreshCw size={14} /> Check Watering & Photo Reminders
          </button>
          <button className="btn btn-secondary btn-sm" onClick={handleMarkAllRead}>
            <CheckCheck size={14} /> Mark All Read
          </button>
          <Link to="/settings" className="btn btn-primary btn-sm">
            <Settings size={14} /> Email & SMS Preferences
          </Link>
        </div>
      </div>

      {/* Disease Alerts Section */}
      {alerts.length > 0 && (
        <div className="card">
          <h3 style={{ fontSize: '1.05rem', marginBottom: 12 }}>
            Disease Alert Log ({alerts.filter((a) => !a.isResolved).length} active)
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {alerts.map((a) => (
              <div
                key={a.id}
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: a.isResolved ? '#faf9f5' : 'var(--danger-bg)',
                  border: `1px solid ${a.isResolved ? 'var(--border-subtle)' : 'var(--danger-border)'}`,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <strong>{a.plantName}</strong>
                    <span className={`badge ${a.isResolved ? 'badge-success' : 'badge-danger'}`}>
                      {a.possibleDisease}
                    </span>
                    <span className="badge badge-neutral">
                      {a.isResolved ? 'Resolved' : 'Active Alert'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                    <strong>Suggested Next Steps:</strong> {a.suggestedNextSteps}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 3 }}>
                    Email: {a.emailSent ? 'Sent' : 'Not sent'} • SMS: {a.smsSent ? 'Sent' : 'Not sent'} •{' '}
                    {formatReadableDate(a.createdAt)}
                  </div>
                </div>
                <button className="btn btn-outline btn-sm" onClick={() => handleResolveAlert(a.id)}>
                  {a.isResolved ? 'Reopen' : 'Mark Resolved'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter Tabs + Notifications Feed */}
      <div className="card">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          {FILTER_TABS.map((t) => (
            <button
              key={t.key}
              className={`btn btn-sm ${tab === t.key ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading notifications...</p>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
            No notifications in this category.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filtered.map((n) => (
              <div
                key={n.id}
                style={{
                  padding: 14,
                  borderRadius: 12,
                  border: '1px solid var(--border-subtle)',
                  background: n.isRead ? '#ffffff' : 'rgba(216, 243, 220, 0.25)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flex: 1 }}>
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 10,
                      background: 'var(--bg-cream)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: 2,
                    }}
                  >
                    {getIcon(n.type)}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                      <span
                        className={`badge ${
                          n.priority === 'critical' ||
                          n.priority === 'high' ||
                          n.type === 'overdue' ||
                          n.type === 'urgent_alert' ||
                          n.type === 'missed_watering' ||
                          n.type === 'disease_alert'
                            ? 'badge-danger'
                            : n.type === 'due_today' || n.type === 'daily_reminder'
                            ? 'badge-warning'
                            : n.type === 'watered'
                            ? 'badge-success'
                            : 'badge-teal'
                        }`}
                      >
                        {n.type.replace('_', ' ')}
                      </span>
                      {(n.priority === 'high' || n.priority === 'critical') && (
                        <span className="badge badge-danger">
                          {n.priority === 'critical' ? 'Urgent Protection' : 'High Priority'}
                        </span>
                      )}
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {formatReadableDate(n.createdAt)}
                      </span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{n.title}</div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                      {n.message}
                    </div>
                    {n.channelSummary && (
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 4 }}>
                        Delivery status: {n.channelSummary}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6, alignSelf: 'flex-start' }}>
                  {!n.isRead && (
                    <button className="btn btn-outline btn-sm" onClick={() => handleMarkRead(n.id)}>
                      Mark Read
                    </button>
                  )}
                  <button
                    className="btn-icon"
                    onClick={() => handleDelete(n.id)}
                    title="Delete notification"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

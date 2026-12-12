import React, { useEffect, useState, useCallback } from 'react';
import { User, Bell, Save, Trash2, CheckCheck, RefreshCw, KeyRound } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatReadableDate } from '../utils/dateFormat';

export default function ProfilePage() {
  const { user, updateUserState } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    name: user?.name || '',
    location: user?.location || '',
    bio: user?.bio || '',
    preferredReminderTime: user?.preferredReminderTime || '09:00',
    currentPassword: '',
    newPassword: '',
  });
  const [saving, setSaving] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loadingNotifs, setLoadingNotifs] = useState(true);

  const loadNotifications = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
    } catch {
      // ignore
    } finally {
      setLoadingNotifs(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        location: form.location,
        bio: form.bio,
        preferredReminderTime: form.preferredReminderTime,
      };
      if (form.newPassword) {
        payload.currentPassword = form.currentPassword;
        payload.newPassword = form.newPassword;
      }
      const { data } = await api.put('/auth/profile', payload);
      updateUserState(data.user);
      setForm((prev) => ({ ...prev, currentPassword: '', newPassword: '' }));
      showToast(data.message || 'Profile saved!', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkAllRead = async () => {
    await api.patch('/notifications/read-all');
    loadNotifications();
    showToast('All notifications marked as read.', 'success');
  };

  const handleCheckNow = async () => {
    const { data } = await api.post('/notifications/check');
    loadNotifications();
    showToast(data.message, 'info');
  };

  const handleDeleteNotif = async (id) => {
    await api.delete(`/notifications/${id}`);
    loadNotifications();
  };

  return (
    <div className="animate-in grid-2" style={{ alignItems: 'start' }}>
      {/* Profile Settings */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: 'var(--bg-sage)',
              color: 'var(--forest-800)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <User size={19} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.12rem' }}>User Profile & Preferences</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{user?.email}</p>
          </div>
        </div>

        <form onSubmit={handleProfileSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input
              className="form-input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>

          <div className="grid-2" style={{ gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Garden Location</label>
              <input
                className="form-input"
                placeholder="e.g., Balcony Greenhouse"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Preferred Reminder Time</label>
              <input
                type="time"
                className="form-input"
                value={form.preferredReminderTime}
                onChange={(e) => setForm({ ...form, preferredReminderTime: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Botanical Bio</label>
            <textarea
              rows={3}
              className="form-textarea"
              placeholder="Tell us about your plant collection..."
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
          </div>

          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 14, marginTop: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.86rem', marginBottom: 10 }}>
              <KeyRound size={15} /> Change Password (Optional)
            </div>
            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Current Password</label>
                <input
                  type="password"
                  className="form-input"
                  value={form.currentPassword}
                  onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">New Password</label>
                <input
                  type="password"
                  className="form-input"
                  value={form.newPassword}
                  onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
                />
              </div>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={saving}>
            <Save size={16} />
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </form>
      </div>

      {/* Notification History */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                background: 'var(--warning-bg)',
                color: 'var(--warning-text)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Bell size={19} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.12rem' }}>Notification History</h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Automated upcoming, today, and overdue reminders
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-outline btn-sm" onClick={handleCheckNow}>
              <RefreshCw size={13} /> Check Schedules
            </button>
            <button className="btn btn-secondary btn-sm" onClick={handleMarkAllRead}>
              <CheckCheck size={13} /> Mark All Read
            </button>
          </div>
        </div>

        {loadingNotifs ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading notifications...</p>
        ) : notifications.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No notifications in your history yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 540, overflowY: 'auto' }}>
            {notifications.map((n) => (
              <div
                key={n.id}
                style={{
                  padding: 12,
                  borderRadius: 12,
                  border: '1px solid var(--border-subtle)',
                  background: n.isRead ? '#fff' : 'rgba(216,243,220,0.28)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span
                      className={`badge ${
                        n.type === 'overdue'
                          ? 'badge-danger'
                          : n.type === 'due_today'
                          ? 'badge-warning'
                          : n.type === 'watered'
                          ? 'badge-success'
                          : 'badge-teal'
                      }`}
                    >
                      {n.type.replace('_', ' ')}
                    </span>
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {formatReadableDate(n.createdAt)}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{n.title}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{n.message}</div>
                </div>

                <button
                  className="btn-icon"
                  style={{ alignSelf: 'flex-start', color: 'var(--text-muted)' }}
                  onClick={() => handleDeleteNotif(n.id)}
                  title="Delete notification"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

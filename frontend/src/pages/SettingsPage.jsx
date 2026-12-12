import React, { useEffect, useState, useCallback } from 'react';
import {
  Mail,
  Smartphone,
  Bell,
  Camera,
  ShieldCheck,
  AlertTriangle,
  Save,
  Send,
  User,
  KeyRound,
  CheckCircle2,
  Bot,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function SettingsPage() {
  const { user, updateUserState } = useAuth();
  const { showToast } = useToast();

  const [settings, setSettings] = useState(null);
  const [services, setServices] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  const [emailCode, setEmailCode] = useState('');
  const [mobileCode, setMobileCode] = useState('');
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [verifyingMobile, setVerifyingMobile] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    location: user?.location || '',
    bio: user?.bio || '',
    preferredReminderTime: user?.preferredReminderTime || '09:00',
    currentPassword: '',
    newPassword: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [credForm, setCredForm] = useState({
    geminiApiKey: '',
    geminiModel: 'gemini-2.5-flash',
    smtpHost: '',
    smtpPort: '587',
    smtpSecure: false,
    smtpUser: '',
    smtpPass: '',
    smtpFrom: '',
    twilioAccountSid: '',
    twilioAuthToken: '',
    twilioPhoneNumber: '',
  });
  const [savingCreds, setSavingCreds] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const { data } = await api.get('/settings/notifications');
      setSettings(data.settings);
      setServices(data.services || {});
    } catch {
      showToast('Failed to load settings.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const { data } = await api.put('/settings/notifications', settings);
      setSettings(data.settings);
      showToast(data.message || 'Settings saved!', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not save settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRequestEmailCode = async () => {
    setVerifyingEmail(true);
    try {
      const { data } = await api.post('/settings/verify-email/request', {
        emailAddress: settings.emailAddress,
      });
      showToast(data.message || 'Verification email sent!', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not send email verification.', 'error');
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleConfirmEmailCode = async () => {
    setVerifyingEmail(true);
    try {
      const { data } = await api.post('/settings/verify-email/confirm', { code: emailCode });
      setSettings(data.settings);
      setEmailCode('');
      showToast(data.message || 'Email verified!', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Invalid email code.', 'error');
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleRequestMobileCode = async () => {
    setVerifyingMobile(true);
    try {
      const { data } = await api.post('/settings/verify-mobile/request', {
        mobileNumber: settings.mobileNumber,
      });
      showToast(data.message || 'Verification SMS sent!', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not send SMS verification.', 'error');
    } finally {
      setVerifyingMobile(false);
    }
  };

  const handleConfirmMobileCode = async () => {
    setVerifyingMobile(true);
    try {
      const { data } = await api.post('/settings/verify-mobile/confirm', { code: mobileCode });
      setSettings(data.settings);
      setMobileCode('');
      showToast(data.message || 'Mobile verified!', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Invalid SMS code.', 'error');
    } finally {
      setVerifyingMobile(false);
    }
  };

  const handleTestChannel = async (channel) => {
    try {
      const { data } = await api.post('/settings/test-notification', { channel });
      showToast(data.message, 'success');
    } catch (err) {
      showToast(err.response?.data?.error || `Failed to send test ${channel}.`, 'error');
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const payload = {
        name: profileForm.name,
        location: profileForm.location,
        bio: profileForm.bio,
        preferredReminderTime: profileForm.preferredReminderTime,
      };
      if (profileForm.newPassword) {
        payload.currentPassword = profileForm.currentPassword;
        payload.newPassword = profileForm.newPassword;
      }
      const { data } = await api.put('/auth/profile', payload);
      updateUserState(data.user);
      setProfileForm((prev) => ({ ...prev, currentPassword: '', newPassword: '' }));
      showToast(data.message || 'Profile updated!', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveCredentials = async (e) => {
    e.preventDefault();
    setSavingCreds(true);
    try {
      const { data } = await api.put('/settings/credentials', credForm);
      setServices(data.services || {});
      setCredForm((prev) => ({
        ...prev,
        geminiApiKey: '',
        smtpPass: '',
        twilioAuthToken: '',
      }));
      showToast(data.message || 'Credentials saved!', 'success');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not save credentials.', 'error');
    } finally {
      setSavingCreds(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading Settings...
      </div>
    );
  }

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* External Provider Configuration Status */}
      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <Mail size={17} color="#1b4332" /> Nodemailer SMTP
            </span>
            <span className={`badge ${services.emailConfigured ? 'badge-success' : 'badge-warning'}`}>
              {services.emailConfigured ? 'Configured' : 'Credentials Needed'}
            </span>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            {services.emailConfigured
              ? 'SMTP credentials detected in backend/.env. Email confirmations & alerts are live.'
              : `Missing in backend/.env: ${(services.missingEmailVars || []).join(', ')}`}
          </p>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <Smartphone size={17} color="#1b4332" /> Twilio SMS
            </span>
            <span className={`badge ${services.smsConfigured ? 'badge-success' : 'badge-warning'}`}>
              {services.smsConfigured ? 'Configured' : 'Credentials Needed'}
            </span>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            {services.smsConfigured
              ? 'Twilio credentials detected. SMS confirmations & disease alerts are live.'
              : `Missing in backend/.env: ${(services.missingSmsVars || []).join(', ')}`}
          </p>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <Bot size={17} color="#1b4332" /> AI Disease Detection
            </span>
            <span className={`badge ${services.aiConfigured ? 'badge-success' : 'badge-warning'}`}>
              {services.aiConfigured ? `${services.aiProvider} active` : 'API Key Needed'}
            </span>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            {services.aiConfigured
              ? `Using Google Gemini (${services.aiModel}) securely on backend.`
              : 'Add GEMINI_API_KEY in backend/.env to enable AI features.'}
          </p>
        </div>
      </div>

      {/* Contact Verification + Notification Preferences */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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
              <ShieldCheck size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.12rem' }}>Email & Mobile Verification</h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Verify your contact channels to receive real SMTP emails & Twilio SMS alerts
              </p>
            </div>
          </div>

          {/* Email Verification Block */}
          {/* Timezone, Reminder Windows, Repeat Interval & Quiet Hours */}
          <div
            style={{
              padding: 14,
              borderRadius: 12,
              background: 'var(--bg-cream)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: '0.9rem' }}>Smart Alert Timing & Quiet Hours</strong>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
                  if (detected) setSettings({ ...settings, timezone: detected });
                }}
              >
                Use Browser Timezone
              </button>
            </div>

            <div className="grid-2" style={{ gap: 10 }}>
              <div className="form-group">
                <label className="form-label">Local Timezone (IANA)</label>
                <input
                  className="form-input"
                  value={settings.timezone || 'Asia/Kolkata'}
                  onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                  placeholder="e.g., Asia/Kolkata, America/New_York"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Urgent Overdue Repeat Interval</label>
                <select
                  className="form-select"
                  value={settings.urgentAlertRepeatHours || 24}
                  onChange={(e) =>
                    setSettings({ ...settings, urgentAlertRepeatHours: Number(e.target.value) })
                  }
                >
                  <option value={12}>Every 12 hours (max 4 per cycle)</option>
                  <option value={24}>Every 24 hours (max 4 per cycle)</option>
                  <option value={48}>Every 48 hours (max 4 per cycle)</option>
                </select>
              </div>
            </div>

            <div className="grid-2" style={{ gap: 10 }}>
              <div className="form-group">
                <label className="form-label">Morning Watering Reminder Time</label>
                <input
                  type="time"
                  className="form-input"
                  value={settings.morningReminderTime || '08:00'}
                  onChange={(e) => setSettings({ ...settings, morningReminderTime: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Evening Missed-Watering Deadline</label>
                <input
                  type="time"
                  className="form-input"
                  value={settings.eveningReminderTime || '19:00'}
                  onChange={(e) => setSettings({ ...settings, eveningReminderTime: e.target.value })}
                />
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '0.86rem', fontWeight: 600, marginBottom: 8 }}>
                <span>Enable Quiet Hours (Pause Email & SMS pushes)</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings.quietHoursEnabled)}
                  onChange={(e) => setSettings({ ...settings, quietHoursEnabled: e.target.checked })}
                  style={{ width: 18, height: 18, accentColor: '#1b4332' }}
                />
              </label>
              {settings.quietHoursEnabled && (
                <div className="grid-2" style={{ gap: 10 }}>
                  <div className="form-group">
                    <label className="form-label">Quiet Hours Start</label>
                    <input
                      type="time"
                      className="form-input"
                      value={settings.quietHoursStart || '22:00'}
                      onChange={(e) => setSettings({ ...settings, quietHoursStart: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Quiet Hours End</label>
                    <input
                      type="time"
                      className="form-input"
                      value={settings.quietHoursEnd || '07:00'}
                      onChange={(e) => setSettings({ ...settings, quietHoursEnd: e.target.value })}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.9rem' }}>Notification Email</strong>
              <span className={`badge ${settings.emailVerified ? 'badge-success' : 'badge-warning'}`}>
                {settings.emailVerified ? (
                  <>
                    <CheckCircle2 size={12} /> Verified
                  </>
                ) : (
                  'Unverified'
                )}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="email"
                className="form-input"
                style={{ flex: 1, minWidth: 200 }}
                value={settings.emailAddress}
                onChange={(e) => setSettings({ ...settings, emailAddress: e.target.value })}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleRequestEmailCode}
                disabled={verifyingEmail}
              >
                <Send size={13} /> Send Code
              </button>
              {settings.emailVerified && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => handleTestChannel('email')}
                >
                  Test Email
                </button>
              )}
            </div>
            {!settings.emailVerified && (
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="form-input"
                  placeholder="Enter 6-digit email code"
                  value={emailCode}
                  onChange={(e) => setEmailCode(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleConfirmEmailCode}
                  disabled={verifyingEmail || !emailCode.trim()}
                >
                  Verify Email
                </button>
              </div>
            )}
          </div>

          {/* Mobile Verification Block */}
          {/* Timezone, Reminder Windows, Repeat Interval & Quiet Hours */}
          <div
            style={{
              padding: 14,
              borderRadius: 12,
              background: 'var(--bg-cream)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: '0.9rem' }}>Smart Alert Timing & Quiet Hours</strong>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
                  if (detected) setSettings({ ...settings, timezone: detected });
                }}
              >
                Use Browser Timezone
              </button>
            </div>

            <div className="grid-2" style={{ gap: 10 }}>
              <div className="form-group">
                <label className="form-label">Local Timezone (IANA)</label>
                <input
                  className="form-input"
                  value={settings.timezone || 'Asia/Kolkata'}
                  onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                  placeholder="e.g., Asia/Kolkata, America/New_York"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Urgent Overdue Repeat Interval</label>
                <select
                  className="form-select"
                  value={settings.urgentAlertRepeatHours || 24}
                  onChange={(e) =>
                    setSettings({ ...settings, urgentAlertRepeatHours: Number(e.target.value) })
                  }
                >
                  <option value={12}>Every 12 hours (max 4 per cycle)</option>
                  <option value={24}>Every 24 hours (max 4 per cycle)</option>
                  <option value={48}>Every 48 hours (max 4 per cycle)</option>
                </select>
              </div>
            </div>

            <div className="grid-2" style={{ gap: 10 }}>
              <div className="form-group">
                <label className="form-label">Morning Watering Reminder Time</label>
                <input
                  type="time"
                  className="form-input"
                  value={settings.morningReminderTime || '08:00'}
                  onChange={(e) => setSettings({ ...settings, morningReminderTime: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Evening Missed-Watering Deadline</label>
                <input
                  type="time"
                  className="form-input"
                  value={settings.eveningReminderTime || '19:00'}
                  onChange={(e) => setSettings({ ...settings, eveningReminderTime: e.target.value })}
                />
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '0.86rem', fontWeight: 600, marginBottom: 8 }}>
                <span>Enable Quiet Hours (Pause Email & SMS pushes)</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings.quietHoursEnabled)}
                  onChange={(e) => setSettings({ ...settings, quietHoursEnabled: e.target.checked })}
                  style={{ width: 18, height: 18, accentColor: '#1b4332' }}
                />
              </label>
              {settings.quietHoursEnabled && (
                <div className="grid-2" style={{ gap: 10 }}>
                  <div className="form-group">
                    <label className="form-label">Quiet Hours Start</label>
                    <input
                      type="time"
                      className="form-input"
                      value={settings.quietHoursStart || '22:00'}
                      onChange={(e) => setSettings({ ...settings, quietHoursStart: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Quiet Hours End</label>
                    <input
                      type="time"
                      className="form-input"
                      value={settings.quietHoursEnd || '07:00'}
                      onChange={(e) => setSettings({ ...settings, quietHoursEnd: e.target.value })}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.9rem' }}>Mobile Number (E.164 format)</strong>
              <span className={`badge ${settings.mobileVerified ? 'badge-success' : 'badge-warning'}`}>
                {settings.mobileVerified ? (
                  <>
                    <CheckCircle2 size={12} /> Verified
                  </>
                ) : (
                  'Unverified'
                )}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                className="form-input"
                style={{ flex: 1, minWidth: 200 }}
                placeholder="+14155552671 or +919876543210"
                value={settings.mobileNumber}
                onChange={(e) => setSettings({ ...settings, mobileNumber: e.target.value })}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleRequestMobileCode}
                disabled={verifyingMobile || !settings.mobileNumber}
              >
                <Send size={13} /> Send OTP
              </button>
              {settings.mobileVerified && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => handleTestChannel('sms')}
                >
                  Test SMS
                </button>
              )}
            </div>
            {!settings.mobileVerified && (
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="form-input"
                  placeholder="Enter 6-digit SMS OTP"
                  value={mobileCode}
                  onChange={(e) => setMobileCode(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleConfirmMobileCode}
                  disabled={verifyingMobile || !mobileCode.trim()}
                >
                  Verify Mobile
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Notification & Photo Monitoring Preferences */}
        <form className="card" onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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
              <Bell size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.12rem' }}>Notification & Photo Monitoring Settings</h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Choose channels, alert types, and automatic photo check-in interval
              </p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 10 }}>
            {[
              ['inAppEnabled', 'In-App Notifications (Dashboard & Bell)'],
              ['emailEnabled', 'Email Notifications (SMTP)'],
              ['smsEnabled', 'Mobile SMS Notifications (Twilio)'],
              ['wateringConfirmations', 'Watering Confirmation Alerts (when marked watered)'],
              ['wateringReminders', 'Daily Watering Reminders'],
              ['missedWateringAlerts', 'Missed Watering & Urgent Overdue Protection Alerts'],
              ['diseaseAlertsEnabled', 'High-Priority AI Disease & Pest Alerts'],
              ['healthWarningsEnabled', 'Plant Health & Overwatering Protection Alerts'],
              ['photoRemindersEnabled', 'Automatic Plant Photo Monitoring Reminders'],
            ].map(([key, label]) => (
              <label
                key={key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--bg-cream)',
                  cursor: 'pointer',
                  fontSize: '0.88rem',
                  fontWeight: 500,
                }}
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings[key])}
                  onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                  style={{ width: 18, height: 18, accentColor: '#1b4332' }}
                />
              </label>
            ))}
          </div>

          {/* Timezone, Reminder Windows, Repeat Interval & Quiet Hours */}
          <div
            style={{
              padding: 14,
              borderRadius: 12,
              background: 'var(--bg-cream)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: '0.9rem' }}>Smart Alert Timing & Quiet Hours</strong>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
                  if (detected) setSettings({ ...settings, timezone: detected });
                }}
              >
                Use Browser Timezone
              </button>
            </div>

            <div className="grid-2" style={{ gap: 10 }}>
              <div className="form-group">
                <label className="form-label">Local Timezone (IANA)</label>
                <input
                  className="form-input"
                  value={settings.timezone || 'Asia/Kolkata'}
                  onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                  placeholder="e.g., Asia/Kolkata, America/New_York"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Urgent Overdue Repeat Interval</label>
                <select
                  className="form-select"
                  value={settings.urgentAlertRepeatHours || 24}
                  onChange={(e) =>
                    setSettings({ ...settings, urgentAlertRepeatHours: Number(e.target.value) })
                  }
                >
                  <option value={12}>Every 12 hours (max 4 per cycle)</option>
                  <option value={24}>Every 24 hours (max 4 per cycle)</option>
                  <option value={48}>Every 48 hours (max 4 per cycle)</option>
                </select>
              </div>
            </div>

            <div className="grid-2" style={{ gap: 10 }}>
              <div className="form-group">
                <label className="form-label">Morning Watering Reminder Time</label>
                <input
                  type="time"
                  className="form-input"
                  value={settings.morningReminderTime || '08:00'}
                  onChange={(e) => setSettings({ ...settings, morningReminderTime: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Evening Missed-Watering Deadline</label>
                <input
                  type="time"
                  className="form-input"
                  value={settings.eveningReminderTime || '19:00'}
                  onChange={(e) => setSettings({ ...settings, eveningReminderTime: e.target.value })}
                />
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '0.86rem', fontWeight: 600, marginBottom: 8 }}>
                <span>Enable Quiet Hours (Pause Email & SMS pushes)</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings.quietHoursEnabled)}
                  onChange={(e) => setSettings({ ...settings, quietHoursEnabled: e.target.checked })}
                  style={{ width: 18, height: 18, accentColor: '#1b4332' }}
                />
              </label>
              {settings.quietHoursEnabled && (
                <div className="grid-2" style={{ gap: 10 }}>
                  <div className="form-group">
                    <label className="form-label">Quiet Hours Start</label>
                    <input
                      type="time"
                      className="form-input"
                      value={settings.quietHoursStart || '22:00'}
                      onChange={(e) => setSettings({ ...settings, quietHoursStart: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Quiet Hours End</label>
                    <input
                      type="time"
                      className="form-input"
                      value={settings.quietHoursEnd || '07:00'}
                      onChange={(e) => setSettings({ ...settings, quietHoursEnd: e.target.value })}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 12,
              background: 'var(--bg-sage)',
              border: '1px solid rgba(27,67,50,0.14)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--forest-800)' }}>
              <Camera size={15} /> Photo Monitoring Reminder Interval
            </label>
            <select
              className="form-select"
              value={settings.photoReminderIntervalDays}
              onChange={(e) =>
                setSettings({ ...settings, photoReminderIntervalDays: Number(e.target.value) })
              }
            >
              <option value={2}>Every 2 days</option>
              <option value={3}>Every 3 days</option>
              <option value={7}>Every 7 days</option>
            </select>
            <span style={{ fontSize: '0.77rem', color: 'var(--text-secondary)' }}>
              Scheduler prompts you to upload a fresh plant photo at this interval to track changes over time.
            </span>
          </div>

          <button type="submit" className="btn btn-primary" disabled={savingSettings} style={{ alignSelf: 'flex-start' }}>
            <Save size={16} />
            {savingSettings ? 'Saving Preferences...' : 'Save Notification Settings'}
          </button>
        </form>
      </div>

      {/* User Account Profile & Password */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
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
            <h2 style={{ fontSize: '1.12rem' }}>Account Profile & Security</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Signed in as {user?.email}</p>
          </div>
        </div>

        <form onSubmit={handleProfileSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="grid-3" style={{ gap: 14 }}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                className="form-input"
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Garden Location</label>
              <input
                className="form-input"
                value={profileForm.location}
                onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Preferred Reminder Time</label>
              <input
                type="time"
                className="form-input"
                value={profileForm.preferredReminderTime}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, preferredReminderTime: e.target.value })
                }
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Botanical Bio</label>
            <textarea
              rows={2}
              className="form-textarea"
              value={profileForm.bio}
              onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
            />
          </div>

          <div className="grid-2" style={{ gap: 14 }}>
            <div className="form-group">
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <KeyRound size={14} /> Current Password (Optional)
              </label>
              <input
                type="password"
                className="form-input"
                value={profileForm.currentPassword}
                onChange={(e) => setProfileForm({ ...profileForm, currentPassword: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">New Password (Optional)</label>
              <input
                type="password"
                className="form-input"
                value={profileForm.newPassword}
                onChange={(e) => setProfileForm({ ...profileForm, newPassword: e.target.value })}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={savingProfile} style={{ alignSelf: 'flex-start' }}>
            <Save size={16} />
            {savingProfile ? 'Saving Profile...' : 'Save Account Profile'}
          </button>
        </form>
      </div>

      {/* Interactive Backend .env Credentials Connector */}
      <form className="card" onSubmit={handleSaveCredentials} style={{ background: '#faf9f5', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyRound size={19} color="#1b4332" />
            <div>
              <h3 style={{ fontSize: '1.05rem' }}>Connect AI, Email (SMTP) & SMS (Twilio) Credentials</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Saved securely to <code>backend/.env</code> on your server and activated immediately (never exposed in frontend code)
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() =>
              setCredForm((prev) => ({
                ...prev,
                smtpHost: 'smtp.gmail.com',
                smtpPort: '587',
                smtpSecure: false,
              }))
            }
          >
            Fill Gmail SMTP Preset
          </button>
        </div>

        <div className="grid-3" style={{ gap: 14 }}>
          {/* Gemini AI Key */}
          <div style={{ padding: 14, borderRadius: 12, background: '#fff', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong style={{ fontSize: '0.9rem', color: '#1b4332' }}>1. Google Gemini AI (Text & Vision)</strong>
            <div className="form-group">
              <label className="form-label">GEMINI_API_KEY (Google AI Studio)</label>
              <input
                type="password"
                className="form-input"
                placeholder={services.aiConfigured ? 'Already configured (enter to replace)' : 'AIza...'}
                value={credForm.geminiApiKey}
                onChange={(e) => setCredForm({ ...credForm, geminiApiKey: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Gemini Model (Text + Image)</label>
              <select
                className="form-select"
                value={credForm.geminiModel}
                onChange={(e) => setCredForm({ ...credForm, geminiModel: e.target.value })}
              >
                <option value="gemini-2.5-flash">gemini-2.5-flash (Recommended)</option>
                <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                <option value="gemini-2.0-flash">gemini-2.0-flash</option>
              </select>
            </div>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              Get your key at <code>aistudio.google.com/apikey</code>.
            </span>
          </div>

          {/* SMTP */}
          <div style={{ padding: 14, borderRadius: 12, background: '#fff', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong style={{ fontSize: '0.9rem', color: '#1b4332' }}>2. Email SMTP (Nodemailer)</strong>
            <div className="grid-2" style={{ gap: 8 }}>
              <input
                className="form-input"
                placeholder="smtp.gmail.com"
                value={credForm.smtpHost}
                onChange={(e) => setCredForm({ ...credForm, smtpHost: e.target.value })}
              />
              <input
                className="form-input"
                placeholder="587"
                value={credForm.smtpPort}
                onChange={(e) => setCredForm({ ...credForm, smtpPort: e.target.value })}
              />
            </div>
            <input
              className="form-input"
              placeholder="SMTP Email / User (you@gmail.com)"
              value={credForm.smtpUser}
              onChange={(e) => setCredForm({ ...credForm, smtpUser: e.target.value })}
            />
            <input
              type="password"
              className="form-input"
              placeholder="SMTP Password / Gmail App Password"
              value={credForm.smtpPass}
              onChange={(e) => setCredForm({ ...credForm, smtpPass: e.target.value })}
            />
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              For Gmail, enable 2FA and create an App Password (16 chars).
            </span>
          </div>

          {/* Twilio */}
          <div style={{ padding: 14, borderRadius: 12, background: '#fff', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong style={{ fontSize: '0.9rem', color: '#1b4332' }}>3. Mobile SMS (Twilio)</strong>
            <input
              className="form-input"
              placeholder="TWILIO_ACCOUNT_SID (AC...)"
              value={credForm.twilioAccountSid}
              onChange={(e) => setCredForm({ ...credForm, twilioAccountSid: e.target.value })}
            />
            <input
              type="password"
              className="form-input"
              placeholder="TWILIO_AUTH_TOKEN"
              value={credForm.twilioAuthToken}
              onChange={(e) => setCredForm({ ...credForm, twilioAuthToken: e.target.value })}
            />
            <input
              className="form-input"
              placeholder="Twilio From Number (+1...)"
              value={credForm.twilioPhoneNumber}
              onChange={(e) => setCredForm({ ...credForm, twilioPhoneNumber: e.target.value })}
            />
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              Trial Twilio accounts only send SMS to verified numbers in Twilio Console.
            </span>
          </div>
        </div>

        <button type="submit" className="btn btn-primary" disabled={savingCreds} style={{ alignSelf: 'flex-start' }}>
          <Save size={16} />
          {savingCreds ? 'Saving & Activating...' : 'Save & Activate Credentials'}
        </button>
      </form>
    </div>
  );
}

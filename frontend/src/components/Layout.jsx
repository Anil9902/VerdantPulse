import React, { useState, useEffect, useCallback } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Sprout,
  Droplets,
  CalendarDays,
  HeartPulse,
  ScanSearch,
  BarChart3,
  Bell,
  Settings,
  LogOut,
  Plus,
  Menu,
  X,
  CheckCheck,
  RefreshCw,
  Leaf,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../api/client';
import PlantModal from './PlantModal';

const NAV_ITEMS = [
  { to: '/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/plants', label: 'My Plants', icon: Sprout },
  { to: '/schedule', label: 'Watering Schedule', icon: Droplets },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/health', label: 'Plant Health', icon: HeartPulse },
  { to: '/disease-detection', label: 'AI Disease Detection', icon: ScanSearch },
  { to: '/reports', label: 'Reports & Analytics', icon: BarChart3 },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const loadNotifications = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore transient poll failures
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 30000);
    return () => clearInterval(timer);
  }, [loadNotifications, refreshTick]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleMarkRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      loadNotifications();
    } catch {
      showToast('Failed to update notification.', 'error');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      loadNotifications();
      showToast('All reminders marked as read.', 'success');
    } catch {
      showToast('Failed to mark all read.', 'error');
    }
  };

  const handleCheckReminders = async () => {
    try {
      const { data } = await api.post('/notifications/check');
      await loadNotifications();
      showToast(data.message || 'Reminders refreshed.', 'info');
    } catch {
      showToast('Failed to check reminders.', 'error');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const triggerGlobalRefresh = () => setRefreshTick((t) => t + 1);

  const currentNav = NAV_ITEMS.find((n) => location.pathname.startsWith(n.to));
  const pageTitle = currentNav
    ? currentNav.label
    : location.pathname.includes('/profile')
    ? 'Profile & Preferences'
    : 'Overview';

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay ${mobileOpen ? 'open' : ''}`}
        onClick={() => setMobileOpen(false)}
      />

      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="sidebar-logo">
            <Leaf size={22} />
          </div>
          <div style={{ flex: 1 }}>
            <div className="sidebar-title">VerdantPulse</div>
            <div className="sidebar-subtitle">Botanical SaaS</div>
          </div>
          <button
            className="mobile-only btn-icon"
            style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none' }}
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Workspace</div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={18} />
                <span style={{ flex: 1 }}>{item.label}</span>
                {item.to === '/notifications' && unreadCount > 0 && (
                  <span
                    style={{
                      minWidth: 20,
                      height: 20,
                      padding: '0 6px',
                      borderRadius: 999,
                      background: '#74c69d',
                      color: '#102a1f',
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="user-pill">
            <div className="user-avatar">{initials}</div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontSize: '0.86rem',
                  fontWeight: 600,
                  color: '#fff',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user?.name}
              </div>
              <div
                style={{
                  fontSize: '0.73rem',
                  color: '#a7d7bc',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user?.email}
              </div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="nav-item"
            style={{
              border: 'none',
              background: 'rgba(255,255,255,0.04)',
              width: '100%',
              justifyContent: 'flex-start',
              color: '#fecaca',
            }}
          >
            <LogOut size={17} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="main-wrapper">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="btn-icon mobile-only"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 style={{ fontSize: '1.22rem', fontWeight: 800 }}>{pageTitle}</h1>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {user?.location ? `${user.location} • ` : ''}Automated care & watering intelligence
              </p>
            </div>
          </div>

          <div className="topbar-right">
            <button
              className="btn btn-primary btn-sm"
              onClick={() => setAddModalOpen(true)}
            >
              <Plus size={16} />
              <span>Add Plant</span>
            </button>

            <div style={{ position: 'relative' }}>
              <button
                className="btn-icon"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  if (!notifOpen) loadNotifications();
                }}
                aria-label="Notifications"
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -4,
                      right: -4,
                      minWidth: 18,
                      height: 18,
                      padding: '0 5px',
                      borderRadius: 999,
                      background: '#c53030',
                      color: '#fff',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  className="animate-in"
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 'calc(100% + 10px)',
                    width: 360,
                    maxWidth: 'calc(100vw - 24px)',
                    background: '#fff',
                    borderRadius: 16,
                    boxShadow: 'var(--shadow-lg)',
                    border: '1px solid var(--border-subtle)',
                    zIndex: 60,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      padding: '14px 16px',
                      borderBottom: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: '#faf9f5',
                    }}
                  >
                    <strong style={{ fontSize: '0.92rem' }}>
                      Reminders & Alerts ({unreadCount})
                    </strong>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        className="btn btn-outline btn-sm"
                        style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                        onClick={handleCheckReminders}
                        title="Scan watering schedules now"
                      >
                        <RefreshCw size={12} /> Scan
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                        onClick={handleMarkAllRead}
                      >
                        <CheckCheck size={12} /> Read All
                      </button>
                    </div>
                  </div>

                  <div style={{ maxHeight: 340, overflowY: 'auto' }}>
                    {notifications.length === 0 ? (
                      <div style={{ padding: 26, textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                        No reminders yet. Your plants are all set!
                      </div>
                    ) : (
                      notifications.slice(0, 15).map((n) => (
                        <div
                          key={n.id}
                          onClick={() => !n.isRead && handleMarkRead(n.id)}
                          style={{
                            padding: '12px 16px',
                            borderBottom: '1px solid var(--border-subtle)',
                            background: n.isRead ? '#ffffff' : 'rgba(216, 243, 220, 0.25)',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 3 }}>
                            <span
                              className={`badge ${
                                n.type === 'overdue' || n.type === 'disease_alert'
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
                            {!n.isRead && (
                              <span
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: '50%',
                                  background: 'var(--forest-700)',
                                  marginTop: 4,
                                }}
                              />
                            )}
                          </div>
                          <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{n.title}</div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                            {n.message}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div style={{ padding: 10, textAlign: 'center', borderTop: '1px solid var(--border-subtle)' }}>
                    <button
                      className="btn btn-outline btn-sm"
                      style={{ width: '100%' }}
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/notifications');
                      }}
                    >
                      View Full Notification History
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="page-content">
          <Outlet context={{ refreshTick, triggerGlobalRefresh, openAddPlant: () => setAddModalOpen(true) }} />
        </main>
      </div>

      <PlantModal
        open={addModalOpen}
        plant={null}
        onClose={() => setAddModalOpen(false)}
        onSaved={() => {
          triggerGlobalRefresh();
          loadNotifications();
        }}
      />
    </div>
  );
}

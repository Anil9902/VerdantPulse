import React, { useEffect, useState, useCallback } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import {
  Sprout,
  Droplets,
  AlertCircle,
  Clock,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Plus,
  ShieldAlert,
  Bell,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import api, { resolveImageUrl } from '../api/client';
import { formatDueBadge, formatReadableDate } from '../utils/dateFormat';
import { getSmartProtectionMeta, SMART_PROTECTION_META } from '../utils/protectionStatus';
import { useToast } from '../context/ToastContext';

const HEALTH_COLORS = {
  Healthy: '#2d6a4f',
  'Needs Attention': '#d97706',
  'Dry Soil Warning': '#ea580c',
  'Overwatering Warning': '#0284c7',
};

export default function OverviewPage() {
  const { refreshTick, triggerGlobalRefresh, openAddPlant } = useOutletContext();
  const { showToast } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [wateringId, setWateringId] = useState(null);
  const [seeding, setSeeding] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const res = await api.get('/analytics/overview');
      setData(res.data);
    } catch {
      showToast('Failed to load overview metrics.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview, refreshTick]);

  const handleMarkWatered = async (plant) => {
    setWateringId(plant.id);
    try {
      const res = await api.post(`/watering/${plant.id}/mark-watered`);
      showToast(res.data.message, 'success');
      await loadOverview();
      triggerGlobalRefresh();
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not mark plant as watered.', 'error');
    } finally {
      setWateringId(null);
    }
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const res = await api.post('/plants/seed-demo');
      showToast(res.data.message, 'success');
      await loadOverview();
      triggerGlobalRefresh();
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not load sample plants.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading your botanical overview...
      </div>
    );
  }

  const summary = data?.summary || {};
  const smartStatusCounts = data?.smartStatusCounts || {};
  const urgentProtectionAlerts = data?.urgentProtectionAlerts || [];
  const recentNotifications = data?.recentNotifications || [];
  const healthStats = (data?.healthStats || []).filter((h) => h.value > 0);
  const weeklyChart = data?.weeklyChart || [];
  const upcomingReminders = data?.upcomingReminders || [];
  const recentlyAdded = data?.recentlyAdded || [];

  const kpis = [
    {
      label: 'Total Plants',
      value: summary.totalPlants ?? 0,
      sub: 'Active in your collection',
      icon: Sprout,
      bg: '#eef6f0',
      color: '#1b4332',
    },
    {
      label: 'Watered Today',
      value: summary.wateredToday ?? 0,
      sub: 'Completed today',
      icon: CheckCircle2,
      bg: '#dcfce7',
      color: '#15803d',
    },
    {
      label: 'Plants Requiring Water',
      value: summary.plantsRequiringWater ?? 0,
      sub: `${summary.dueTodayPlants ?? 0} due today • ${summary.upcomingSoonPlants ?? 0} soon`,
      icon: Droplets,
      bg: '#fef3c7',
      color: '#b45309',
    },
    {
      label: 'Overdue Plants',
      value: summary.overduePlants ?? 0,
      sub: summary.overduePlants > 0 ? 'Needs immediate watering' : 'All caught up!',
      icon: AlertCircle,
      bg: '#fff1f0',
      color: '#c53030',
    },
  ];

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Empty state starter banner if user has 0 plants */}
      {summary.totalPlants === 0 && (
        <div
          className="card"
          style={{
            background: 'linear-gradient(135deg, #1b4332 0%, #2d6a4f 100%)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div>
            <h2 style={{ color: '#fff', fontSize: '1.25rem', marginBottom: 4 }}>
              Your botanical collection is ready to grow
            </h2>
            <p style={{ color: '#d8f3dc', fontSize: '0.9rem' }}>
              Add your own plants or load 6 realistic sample plants with watering schedules and history.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-secondary" onClick={openAddPlant}>
              <Plus size={16} /> Add First Plant
            </button>
            <button
              className="btn"
              style={{ background: '#74c69d', color: '#102a1f' }}
              onClick={handleSeedDemo}
              disabled={seeding}
            >
              <Sparkles size={16} /> {seeding ? 'Loading...' : 'Load 6 Sample Plants'}
            </button>
          </div>
        </div>
      )}

      {/* KPI Row */}
      <div className="kpi-grid">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="card card-hover" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  background: k.bg,
                  color: k.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Icon size={22} />
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                  {k.label}
                </div>
                <div className="tabular-nums" style={{ fontSize: '1.75rem', fontWeight: 800, lineHeight: 1.15 }}>
                  {k.value}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: 2 }}>{k.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Smart Plant Protection Statuses */}
      <div className="card" style={{ padding: '16px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h3 style={{ fontSize: '1.02rem' }}>Smart Plant Protection Status</h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Timezone-aware daily monitoring ({data?.timezone || 'Local'})
            </p>
          </div>
          <Link to="/notifications" className="btn btn-outline btn-sm">
            <Bell size={14} /> Notification Centre
          </Link>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
          {Object.keys(SMART_PROTECTION_META).map((statusName) => {
            const meta = getSmartProtectionMeta(statusName);
            const Icon = meta.icon;
            return (
              <div
                key={statusName}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: meta.bg,
                  border: `1px solid ${meta.border}`,
                  color: meta.fg,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', fontWeight: 700 }}>
                  <Icon size={16} />
                  <span>{meta.label}</span>
                </div>
                <strong className="tabular-nums" style={{ fontSize: '1.1rem' }}>
                  {smartStatusCounts[statusName] ?? 0}
                </strong>
              </div>
            );
          })}
        </div>
      </div>

      {/* Urgent Overdue & Overwatering Protection Banner */}
      {urgentProtectionAlerts.length > 0 && (
        <div
          className="card"
          style={{
            background: '#fff8f6',
            border: '1px solid #fecaca',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#c53030' }}>
            <ShieldAlert size={20} />
            <h3 style={{ fontSize: '1.02rem', color: '#c53030' }}>
              Plant Protection Alerts ({urgentProtectionAlerts.length})
            </h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {urgentProtectionAlerts.map((plant) => (
              <div
                key={plant.id}
                style={{
                  background: '#fff',
                  padding: 12,
                  borderRadius: 12,
                  border: '1px solid #fecaca',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div style={{ flex: 1, minWidth: 230 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                    <strong>{plant.name}</strong>
                    {plant.smartProtection?.isOverwatered ? (
                      <span className="badge badge-teal">Overwatering Warning — Do Not Water</span>
                    ) : (
                      <span className="badge badge-danger">
                        {plant.smartProtection?.daysOverdue} day(s) overdue
                      </span>
                    )}
                  </div>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {plant.smartProtection?.careInstruction}
                  </p>
                </div>
                {!plant.smartProtection?.isOverwatered && (
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => handleMarkWatered(plant)}
                    disabled={wateringId === plant.id}
                  >
                    <Droplets size={14} />
                    {wateringId === plant.id ? 'Updating...' : 'Check & Mark Watered'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div>
              <h3 style={{ fontSize: '1.05rem' }}>Weekly Watering Activity</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Completed waterings vs. scheduled targets (last 7 days)
              </p>
            </div>
            <Link to="/reports" className="btn btn-outline btn-sm">
              Full Analytics <ArrowRight size={14} />
            </Link>
          </div>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={weeklyChart} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(27,67,50,0.08)" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#4e6357' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#4e6357' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid rgba(27,67,50,0.12)',
                    boxShadow: '0 8px 20px rgba(16,42,31,0.1)',
                  }}
                />
                <Bar dataKey="watered" name="Watered" fill="#1b4332" radius={[6, 6, 0, 0]} />
                <Bar dataKey="scheduled" name="Due" fill="#74c69d" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div>
              <h3 style={{ fontSize: '1.05rem' }}>Plant Health Statistics</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Based on your manually logged plant observations
              </p>
            </div>
            <Link to="/health" className="btn btn-outline btn-sm">
              Health Dashboard <ArrowRight size={14} />
            </Link>
          </div>

          {healthStats.length === 0 ? (
            <div style={{ height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
              Add plants to view health breakdown.
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 16, minHeight: 260 }}>
              <div style={{ flex: '1 1 200px', height: 240 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={healthStats}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {healthStats.map((entry) => (
                        <Cell key={entry.name} fill={HEALTH_COLORS[entry.name] || '#40916c'} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ flex: '1 1 180px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {healthStats.map((h) => (
                  <div
                    key={h.name}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: 10,
                      background: 'var(--bg-cream)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', fontWeight: 500 }}>
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          background: HEALTH_COLORS[h.name] || '#40916c',
                        }}
                      />
                      {h.name}
                    </div>
                    <strong className="tabular-nums">{h.value}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Upcoming Watering Reminders & Recently Added Plants */}
      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div>
              <h3 style={{ fontSize: '1.05rem' }}>Upcoming Watering Reminders</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Prioritized by nearest or overdue watering date
              </p>
            </div>
            <Link to="/schedule" className="btn btn-secondary btn-sm">
              Open Schedule
            </Link>
          </div>

          {upcomingReminders.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', padding: '20px 0' }}>No watering reminders yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {upcomingReminders.map((plant) => {
                const due = formatDueBadge(plant.daysUntilWatering);
                return (
                  <div
                    key={plant.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '10px 12px',
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)',
                      background: '#faf9f5',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      <img
                        src={resolveImageUrl(plant.photoUrl)}
                        alt={plant.name}
                        style={{ width: 44, height: 44, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{plant.name}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', gap: 6, alignItems: 'center' }}>
                          <Clock size={12} /> {formatReadableDate(plant.nextWateringDateStr)} • Every {plant.wateringFrequencyDays}d
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      <span className={`badge badge-${due.tone}`}>{due.label}</span>
                      {plant.smartProtection?.isOverwatered ? (
                        <Link to="/health" className="btn btn-outline btn-sm" title="Overwatering Warning active">
                          Hold Water
                        </Link>
                      ) : (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => handleMarkWatered(plant)}
                          disabled={wateringId === plant.id}
                        >
                          <Droplets size={14} />
                          {wateringId === plant.id ? '...' : 'Water'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div>
              <h3 style={{ fontSize: '1.05rem' }}>Recently Added Plants</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Latest botanical additions to your workspace
              </p>
            </div>
            <Link to="/plants" className="btn btn-outline btn-sm">
              View All Plants <ArrowRight size={14} />
            </Link>
          </div>

          {recentlyAdded.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', padding: '20px 0' }}>No plants added yet.</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 14 }}>
              {recentlyAdded.map((plant) => (
                <Link
                  to="/plants"
                  key={plant.id}
                  style={{
                    borderRadius: 14,
                    border: '1px solid var(--border-subtle)',
                    overflow: 'hidden',
                    background: '#fff',
                    display: 'block',
                  }}
                >
                  <img
                    src={resolveImageUrl(plant.photoUrl)}
                    alt={plant.name}
                    style={{ width: '100%', height: 120, objectFit: 'cover', display: 'block' }}
                  />
                  <div style={{ padding: 12 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: 2 }}>{plant.name}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {plant.category} • Every {plant.wateringFrequencyDays}d
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Smart Notifications Feed on Overview */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <h3 style={{ fontSize: '1.05rem' }}>Recent Alerts & Reminders</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Latest daily reminders, missed watering notices, and protection alerts
            </p>
          </div>
          <Link to="/notifications" className="btn btn-outline btn-sm">
            Open Notification Centre <ArrowRight size={14} />
          </Link>
        </div>
        {recentNotifications.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>No alerts generated yet.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 10 }}>
            {recentNotifications.slice(0, 4).map((n) => (
              <div
                key={n.id}
                style={{
                  padding: 12,
                  borderRadius: 12,
                  border: '1px solid var(--border-subtle)',
                  background: n.isRead ? '#fff' : 'var(--bg-sage)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span
                    className={`badge ${
                      n.priority === 'critical' || n.type === 'urgent_alert' || n.type === 'missed_watering'
                        ? 'badge-danger'
                        : n.type === 'watered'
                        ? 'badge-success'
                        : 'badge-warning'
                    }`}
                  >
                    {n.type.replace('_', ' ')}
                  </span>
                  <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                    {formatReadableDate(n.createdAt)}
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{n.title}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                  {n.message}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

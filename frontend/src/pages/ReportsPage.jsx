import React, { useEffect, useState, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  FileText,
  Download,
  Award,
  AlertCircle,
  CheckCircle2,
  Droplets,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api, { resolveImageUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatReadableDate } from '../utils/dateFormat';
import { exportAnalyticsPdf } from '../utils/exportPdf';

export default function ReportsPage() {
  const { refreshTick } = useOutletContext();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [report, setReport] = useState(null);
  const [plants, setPlants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exportingCsv, setExportingCsv] = useState(false);

  const loadReports = useCallback(async () => {
    try {
      const [repRes, plantsRes] = await Promise.all([
        api.get('/analytics/reports'),
        api.get('/plants'),
      ]);
      setReport(repRes.data);
      setPlants(plantsRes.data.plants || []);
    } catch {
      showToast('Failed to load analytics reports.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadReports();
  }, [loadReports, refreshTick]);

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      const response = await api.get('/analytics/export/csv', { responseType: 'blob' });
      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `verdantpulse-report-${report?.today || 'export'}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast('CSV report downloaded!', 'success');
    } catch {
      showToast('Failed to export CSV.', 'error');
    } finally {
      setExportingCsv(false);
    }
  };

  const handleExportPdf = () => {
    try {
      exportAnalyticsPdf({ user, report, plants });
      showToast('PDF report downloaded!', 'success');
    } catch {
      showToast('Failed to generate PDF report.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
        Compiling watering analytics & reports...
      </div>
    );
  }

  const summary = report?.summary || {};
  const weeklyStats = report?.weeklyStats || [];
  const monthlyStats = report?.monthlyStats || [];
  const mostFrequent = report?.mostFrequentlyWatered || [];
  const missedHistory = report?.missedHistory || [];
  const recentActivity = report?.recentActivity || [];

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Export Header Bar */}
      <div
        className="card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 14,
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.15rem' }}>Watering Performance & Export Center</h2>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Real-time statistics computed from your SQLite watering history
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-outline" onClick={handleExportCsv} disabled={exportingCsv}>
            <Download size={16} />
            {exportingCsv ? 'Exporting CSV...' : 'Export CSV'}
          </button>
          <button className="btn btn-primary" onClick={handleExportPdf}>
            <FileText size={16} />
            Export PDF Report
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Watering Completion %
            </span>
            <CheckCircle2 size={18} color="#15803d" />
          </div>
          <div className="tabular-nums" style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--forest-800)', marginTop: 6 }}>
            {summary.completionPercentage ?? 100}%
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            {summary.onTimePercentage ?? 100}% completed on or before due date
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Total Waterings Logged
            </span>
            <Droplets size={18} color="#2d6a4f" />
          </div>
          <div className="tabular-nums" style={{ fontSize: '2rem', fontWeight: 800, marginTop: 6 }}>
            {summary.totalCompletedWaterings ?? 0}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            {summary.onTimeWaterings ?? 0} on-time • {summary.lateWaterings ?? 0} late
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Missed / Overdue Now
            </span>
            <AlertCircle size={18} color="#c53030" />
          </div>
          <div className="tabular-nums" style={{ fontSize: '2rem', fontWeight: 800, color: '#c53030', marginTop: 6 }}>
            {summary.currentlyOverdue ?? 0}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            {missedHistory.length} total late/overdue events
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Active Plants Tracked
            </span>
            <Award size={18} color="#d97706" />
          </div>
          <div className="tabular-nums" style={{ fontSize: '2rem', fontWeight: 800, marginTop: 6 }}>
            {summary.totalPlants ?? 0}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            Across {(report?.categoryStats || []).length} categories
          </div>
        </div>
      </div>

      {/* Charts Row: Weekly & Monthly Statistics */}
      <div className="grid-2">
        <div className="card">
          <h3 style={{ fontSize: '1.05rem', marginBottom: 4 }}>Weekly Watering Statistics</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 14 }}>
            On-time vs. late waterings over the last 6 weeks
          </p>
          <div style={{ width: '100%', height: 270 }}>
            <ResponsiveContainer>
              <BarChart data={weeklyStats} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(27,67,50,0.08)" />
                <XAxis dataKey="shortLabel" tick={{ fontSize: 12, fill: '#4e6357' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#4e6357' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="onTime" name="On Time" stackId="a" fill="#2d6a4f" radius={[0, 0, 0, 0]} />
                <Bar dataKey="late" name="Late" stackId="a" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h3 style={{ fontSize: '1.05rem', marginBottom: 4 }}>Monthly Watering Statistics</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 14 }}>
            6-month care consistency trend
          </p>
          <div style={{ width: '100%', height: 270 }}>
            <ResponsiveContainer>
              <LineChart data={monthlyStats} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(27,67,50,0.08)" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#4e6357' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#4e6357' }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="totalWaterings"
                  name="Total Waterings"
                  stroke="#1b4332"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="onTime"
                  name="On-Time Waterings"
                  stroke="#74c69d"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Tables: Most Frequently Watered & Missed History */}
      <div className="grid-2">
        <div className="card">
          <h3 style={{ fontSize: '1.05rem', marginBottom: 4 }}>Most Frequently Watered Plants</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 14 }}>
            Ranked by total logged waterings and cadence
          </p>
          {mostFrequent.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No plant data yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {mostFrequent.map((p, idx) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'var(--bg-cream)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 8,
                        background: idx === 0 ? '#1b4332' : '#d8f3dc',
                        color: idx === 0 ? '#fff' : '#1b4332',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {idx + 1}
                    </span>
                    <img
                      src={resolveImageUrl(p.photoUrl)}
                      alt={p.name}
                      style={{ width: 38, height: 38, borderRadius: 9, objectFit: 'cover' }}
                    />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{p.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Every {p.wateringFrequencyDays} days • {p.category}
                      </div>
                    </div>
                  </div>
                  <span className="badge badge-success tabular-nums">
                    {p.totalWaterings} watering{p.totalWaterings === 1 ? '' : 's'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3 style={{ fontSize: '1.05rem', marginBottom: 4 }}>Missed & Overdue Watering History</h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 14 }}>
            Currently overdue plants and past delayed waterings
          </p>
          {missedHistory.length === 0 ? (
            <div style={{ padding: 24, borderRadius: 12, background: 'var(--bg-sage)', color: 'var(--forest-800)', fontSize: '0.88rem' }}>
              Perfect watering record! Zero missed or overdue waterings.
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Plant</th>
                    <th>Scheduled</th>
                    <th>Delay</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {missedHistory.map((m) => (
                    <tr key={m.id}>
                      <td style={{ fontWeight: 600 }}>{m.plantName}</td>
                      <td className="tabular-nums">{formatReadableDate(m.scheduledDate)}</td>
                      <td className="tabular-nums">{m.daysOverdue}d</td>
                      <td>
                        <span
                          className={`badge ${
                            m.status === 'Currently Overdue' ? 'badge-danger' : 'badge-warning'
                          }`}
                        >
                          {m.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Plant Care Activity Feed */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <Activity size={18} color="#1b4332" />
          <h3 style={{ fontSize: '1.05rem' }}>Recent Plant Care Activity</h3>
        </div>
        {recentActivity.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No care activity recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Plant</th>
                  <th>Event</th>
                  <th>Date</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {recentActivity.map((act) => (
                  <tr key={act.id}>
                    <td style={{ fontWeight: 600 }}>{act.plantName}</td>
                    <td>
                      <span
                        className={`badge ${
                          act.status === 'completed'
                            ? act.wasOverdue
                              ? 'badge-warning'
                              : 'badge-success'
                            : 'badge-teal'
                        }`}
                      >
                        {act.status}
                      </span>
                    </td>
                    <td className="tabular-nums">{formatReadableDate(act.wateredDateStr)}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{act.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

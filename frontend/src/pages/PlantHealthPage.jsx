import React, { useEffect, useState, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  HeartPulse,
  AlertTriangle,
  Droplets,
  Sun,
  ShieldCheck,
  Info,
  Save,
} from 'lucide-react';
import api, { resolveImageUrl } from '../api/client';
import { formatReadableDate } from '../utils/dateFormat';
import { useToast } from '../context/ToastContext';

const HEALTH_OPTIONS = [
  'Healthy',
  'Needs Attention',
  'Dry Soil Warning',
  'Overwatering Warning',
];

function buildCareGuidance(plant) {
  const tips = [];

  if (plant.healthStatus === 'Dry Soil Warning') {
    tips.push(
      'Logged as Dry Soil Warning: check the top 2 inches of soil by hand and water thoroughly until excess drains from the bottom.'
    );
  } else if (plant.healthStatus === 'Overwatering Warning') {
    tips.push(
      'Logged as Overwatering Warning: pause watering until soil dries deeper down, and verify pot drainage holes are unobstructed.'
    );
  } else if (plant.healthStatus === 'Needs Attention') {
    tips.push(
      'Logged as Needs Attention: inspect leaf undersides, prune yellowed foliage, and review light placement.'
    );
  } else {
    tips.push('Logged as Healthy: maintain your current watering cadence and weekly leaf dusting.');
  }

  if (plant.daysUntilWatering < 0) {
    tips.push(
      `Schedule notice: ${Math.abs(plant.daysUntilWatering)} day(s) past scheduled watering (${formatReadableDate(
        plant.nextWateringDateStr
      )}).`
    );
  }

  if (plant.sunlightRequirement === 'Full Sun') {
    tips.push('Sunlight guide: place near an unobstructed south or west window (6+ hrs direct light).');
  } else if (plant.sunlightRequirement === 'Bright Indirect') {
    tips.push('Sunlight guide: keep near a bright east/filtered window without harsh midday rays.');
  } else if (plant.sunlightRequirement === 'Partial Shade') {
    tips.push('Sunlight guide: thrives a few feet back from bright windows with gentle morning light.');
  } else {
    tips.push('Sunlight guide: tolerates low ambient indoor light; avoid sudden direct sun exposure.');
  }

  return tips;
}

export default function PlantHealthPage() {
  const { refreshTick, triggerGlobalRefresh } = useOutletContext();
  const { showToast } = useToast();

  const [plants, setPlants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterHealth, setFilterHealth] = useState('All');
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);

  const loadPlants = useCallback(async () => {
    try {
      const { data } = await api.get('/plants', { params: { sortBy: 'name', order: 'asc' } });
      const list = data.plants || [];
      setPlants(list);
      const initDrafts = {};
      for (const p of list) {
        initDrafts[p.id] = { healthStatus: p.healthStatus, notes: p.notes || '' };
      }
      setDrafts(initDrafts);
    } catch {
      showToast('Failed to load plant health data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadPlants();
  }, [loadPlants, refreshTick]);

  const handleSaveHealth = async (plant) => {
    const draft = drafts[plant.id];
    if (!draft) return;
    setSavingId(plant.id);
    try {
      const { data } = await api.patch(`/plants/${plant.id}/health`, {
        healthStatus: draft.healthStatus,
        notes: draft.notes,
      });
      showToast(data.message, 'success');
      await loadPlants();
      triggerGlobalRefresh();
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not update health status.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return (
      <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading plant health workspace...
      </div>
    );
  }

  const healthyCount = plants.filter((p) => p.healthStatus === 'Healthy').length;
  const attentionCount = plants.filter((p) => p.healthStatus === 'Needs Attention').length;
  const drySoilCount = plants.filter((p) => p.healthStatus === 'Dry Soil Warning').length;
  const overwaterCount = plants.filter((p) => p.healthStatus === 'Overwatering Warning').length;

  const sunlightCounts = ['Full Sun', 'Bright Indirect', 'Partial Shade', 'Low Light'].map((s) => ({
    label: s,
    count: plants.filter((p) => p.sunlightRequirement === s).length,
  }));

  const visiblePlants =
    filterHealth === 'All' ? plants : plants.filter((p) => p.healthStatus === filterHealth);

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Honest Disclosure Banner */}
      <div
        className="card"
        style={{
          background: 'var(--bg-sage)',
          border: '1px solid rgba(27,67,50,0.14)',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '14px 18px',
        }}
      >
        <Info size={20} color="#1b4332" style={{ flexShrink: 0 }} />
        <p style={{ fontSize: '0.86rem', color: 'var(--forest-900)' }}>
          <strong>Manual Observation & Care Guide:</strong> Health statuses and soil warnings reflect your manual check-ins and watering schedule timestamps—no automated sensor moisture or image-based disease detection is claimed.
        </p>
      </div>

      {/* Health Summary Cards */}
      <div className="kpi-grid">
        {[
          { label: 'Healthy Plants', count: healthyCount, icon: ShieldCheck, bg: '#dcfce7', fg: '#15803d', filter: 'Healthy' },
          { label: 'Needs Attention', count: attentionCount, icon: HeartPulse, bg: '#fef3c7', fg: '#b45309', filter: 'Needs Attention' },
          { label: 'Dry Soil Warning', count: drySoilCount, icon: AlertTriangle, bg: '#ffedd5', fg: '#c2410c', filter: 'Dry Soil Warning' },
          { label: 'Overwatering Warning', count: overwaterCount, icon: Droplets, bg: '#e0f2fe', fg: '#0369a1', filter: 'Overwatering Warning' },
        ].map((card) => {
          const Icon = card.icon;
          const active = filterHealth === card.filter;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => setFilterHealth((prev) => (prev === card.filter ? 'All' : card.filter))}
              className="card card-hover"
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                border: active ? '2px solid var(--forest-800)' : '1px solid var(--border-subtle)',
              }}
            >
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 13,
                  background: card.bg,
                  color: card.fg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon size={22} />
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>{card.label}</div>
                <div className="tabular-nums" style={{ fontSize: '1.65rem', fontWeight: 800 }}>
                  {card.count}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Sunlight Requirements Summary */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 style={{ fontSize: '1.05rem' }}>Sunlight Requirements Overview</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Distribution of light zones across your collection
            </p>
          </div>
          {filterHealth !== 'All' && (
            <button className="btn btn-outline btn-sm" onClick={() => setFilterHealth('All')}>
              Showing: {filterHealth} (Clear filter)
            </button>
          )}
        </div>
        <div className="kpi-grid" style={{ gap: 12 }}>
          {sunlightCounts.map((s) => (
            <div
              key={s.label}
              style={{
                padding: '12px 14px',
                borderRadius: 12,
                background: 'var(--bg-cream)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem', fontWeight: 600 }}>
                <Sun size={16} color="#d97706" /> {s.label}
              </span>
              <strong className="tabular-nums">{s.count}</strong>
            </div>
          ))}
        </div>
      </div>

      {/* Manual Health Status & Care Recommendations per Plant */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {visiblePlants.length === 0 ? (
          <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
            No plants found for this health filter.
          </div>
        ) : (
          visiblePlants.map((plant) => {
            const draft = drafts[plant.id] || { healthStatus: plant.healthStatus, notes: plant.notes || '' };
            const tips = buildCareGuidance({ ...plant, healthStatus: draft.healthStatus });
            const badgeTone =
              draft.healthStatus === 'Healthy'
                ? 'success'
                : draft.healthStatus === 'Needs Attention'
                ? 'warning'
                : draft.healthStatus === 'Dry Soil Warning'
                ? 'danger'
                : 'teal';

            return (
              <div key={plant.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
                  <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                    <img
                      src={resolveImageUrl(plant.photoUrl)}
                      alt={plant.name}
                      style={{ width: 64, height: 64, borderRadius: 14, objectFit: 'cover' }}
                    />
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <h3 style={{ fontSize: '1.08rem' }}>{plant.name}</h3>
                        <span className={`badge badge-${badgeTone}`}>{draft.healthStatus}</span>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 3 }}>
                        {plant.category} • {plant.sunlightRequirement} • {plant.soilType}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <select
                      className="form-select"
                      style={{ width: 'auto', minWidth: 195 }}
                      value={draft.healthStatus}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [plant.id]: { ...draft, healthStatus: e.target.value },
                        }))
                      }
                    >
                      {HEALTH_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => handleSaveHealth(plant)}
                      disabled={savingId === plant.id}
                    >
                      <Save size={14} />
                      {savingId === plant.id ? 'Saving...' : 'Update Health'}
                    </button>
                  </div>
                </div>

                <div className="grid-2" style={{ gap: 14 }}>
                  <div
                    style={{
                      background: 'var(--bg-cream)',
                      padding: 14,
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 6 }}>
                      Care Recommendations
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      {tips.map((t, idx) => (
                        <li key={idx}>{t}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Manual Care & Soil Observation Notes</label>
                    <textarea
                      rows={3}
                      className="form-textarea"
                      value={draft.notes}
                      placeholder="Log leaf condition, soil moisture feel, or pruning notes..."
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [plant.id]: { ...draft, notes: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

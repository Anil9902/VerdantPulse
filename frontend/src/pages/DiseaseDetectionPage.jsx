import React, { useEffect, useState, useCallback } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import {
  ScanSearch,
  Upload,
  AlertTriangle,
  ShieldCheck,
  Bug,
  Sparkles,
  Camera,
  CheckCircle2,
  Clock,
  Info,
  RefreshCw,
  ArrowLeftRight,
} from 'lucide-react';
import api, { resolveImageUrl } from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatReadableDate } from '../utils/dateFormat';

const CATEGORIES = [
  'Indoor Foliage',
  'Tropical',
  'Succulent & Cacti',
  'Flowering',
  'Herbs & Edibles',
  'Fern & Palm',
  'Outdoor',
  'Crop / Vegetable',
  'Other',
];

function getStatusBadgeClass(status) {
  if (status === 'Healthy Plant') return 'badge-success';
  if (status === 'Possible Disease') return 'badge-danger';
  if (status === 'Possible Pest Attack') return 'badge-warning';
  if (status === 'Nutrient Deficiency') return 'badge-teal';
  return 'badge-neutral';
}

export default function DiseaseDetectionPage() {
  const { refreshTick, triggerGlobalRefresh } = useOutletContext();
  const { showToast } = useToast();

  const [aiStatus, setAiStatus] = useState({ configured: true, provider: '', model: '', message: '' });
  const [plants, setPlants] = useState([]);
  const [reports, setReports] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [photoHistories, setPhotoHistories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedPlantId, setSelectedPlantId] = useState('');
  const [customPlantName, setCustomPlantName] = useState('');
  const [plantCategory, setPlantCategory] = useState('Indoor Foliage');
  const [symptoms, setSymptoms] = useState('');
  const [observations, setObservations] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [aiErrorBanner, setAiErrorBanner] = useState('');

  const [activeReport, setActiveReport] = useState(null);
  const [compareLeftId, setCompareLeftId] = useState('');
  const [compareRightId, setCompareRightId] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [statusRes, reportsRes] = await Promise.all([
        api.get('/disease/status'),
        api.get('/disease/reports'),
      ]);
      setAiStatus(statusRes.data);
      const repList = reportsRes.data.reports || [];
      setReports(repList);
      setAlerts(reportsRes.data.alerts || []);
      const photos = reportsRes.data.photoHistories || [];
      setPhotoHistories(photos);
      const plantList = reportsRes.data.plants || [];
      setPlants(plantList);

      if (repList.length > 0 && !activeReport) {
        setActiveReport(repList[0]);
      }
      if (photos.length >= 2 && !compareLeftId && !compareRightId) {
        setCompareLeftId(String(photos[1].id));
        setCompareRightId(String(photos[0].id));
      }
    } catch {
      showToast('Failed to load disease detection workspace.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, activeReport, compareLeftId, compareRightId]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTick]);

  const handlePlantSelect = (id) => {
    setSelectedPlantId(id);
    if (id) {
      const p = plants.find((item) => String(item.id) === String(id));
      if (p) {
        setCustomPlantName(p.name);
        setPlantCategory(p.category || 'Indoor Foliage');
      }
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPreviewUrl(reader.result);
    reader.readAsDataURL(file);
  };

  const handleAnalyzeSubmit = async (e) => {
    e.preventDefault();
    if (!photoFile) {
      showToast('Please select a plant photograph to analyze.', 'warning');
      return;
    }
    const resolvedName = selectedPlantId
      ? plants.find((p) => String(p.id) === String(selectedPlantId))?.name || customPlantName
      : customPlantName;

    if (!resolvedName.trim()) {
      showToast('Please select or enter a plant name.', 'warning');
      return;
    }

    setAnalyzing(true);
    setAiErrorBanner('');
    try {
      const formData = new FormData();
      formData.append('photo', photoFile);
      if (selectedPlantId) formData.append('plantId', selectedPlantId);
      formData.append('plantName', resolvedName.trim());
      formData.append('plantCategory', plantCategory);
      formData.append('symptoms', symptoms.trim());
      formData.append('observations', observations.trim());

      const { data } = await api.post('/disease/analyze', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setActiveReport(data.report);
      showToast(data.message || 'Analysis complete!', 'success');
      if (data.alertCreated) {
        showToast(`Disease alert created for ${data.report.plantName}!`, 'warning');
      } else if (data.duplicateAlertSkipped) {
        showToast('Unchanged condition — duplicate alert suppressed.', 'info');
      }

      setPhotoFile(null);
      setPreviewUrl('');
      setSymptoms('');
      setObservations('');
      await loadData();
      triggerGlobalRefresh();
    } catch (err) {
      const msg = err.response?.data?.error || 'Could not analyze image.';
      setAiErrorBanner(msg);
      showToast(msg, 'error');
      await loadData();
    } finally {
      setAnalyzing(false);
    }
  };

  const handleResolveAlert = async (alertId) => {
    try {
      await api.patch(`/disease/alerts/${alertId}/resolve`);
      await loadData();
      triggerGlobalRefresh();
      showToast('Alert status updated.', 'success');
    } catch {
      showToast('Failed to update alert.', 'error');
    }
  };

  const handleCheckPhotoReminders = async () => {
    try {
      const { data } = await api.post('/disease/check-photo-reminders');
      showToast(data.message, 'info');
      triggerGlobalRefresh();
    } catch {
      showToast('Failed to check photo monitoring reminders.', 'error');
    }
  };

  const leftPhoto = photoHistories.find((p) => String(p.id) === String(compareLeftId));
  const rightPhoto = photoHistories.find((p) => String(p.id) === String(compareRightId));

  if (loading) {
    return (
      <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading AI Plant Disease Detection...
      </div>
    );
  }

  const unresolvedAlerts = alerts.filter((a) => !a.isResolved);

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* AI Configuration / Key Error Notice */}
      {(!aiStatus.configured || aiErrorBanner) && (
        <div
          className="card"
          style={{
            background: aiErrorBanner ? 'var(--danger-bg)' : 'var(--warning-bg)',
            border: `1px solid ${aiErrorBanner ? 'var(--danger-border)' : 'var(--warning-border)'}`,
            display: 'flex',
            gap: 12,
            alignItems: 'flex-start',
          }}
        >
          <AlertTriangle size={22} color={aiErrorBanner ? '#c53030' : '#b45309'} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <h3 style={{ fontSize: '1rem', color: aiErrorBanner ? '#9b2c2c' : '#92400e', marginBottom: 4 }}>
              {aiErrorBanner ? 'Gemini Vision Request Failed' : 'AI Vision Provider Not Configured'}
            </h3>
            <p style={{ fontSize: '0.86rem', color: aiErrorBanner ? '#742a2a' : '#78350f', lineHeight: 1.5, marginBottom: 10 }}>
              {aiErrorBanner || `${aiStatus.message} Uploaded photographs will still be stored in your Photo History, but real AI disease analysis requires a valid GEMINI_API_KEY in backend/.env (no fake diagnoses are ever generated).`}
            </p>
            <Link to="/settings" className="btn btn-primary btn-sm">
              Connect Valid Gemini Key in Settings
            </Link>
          </div>
        </div>
      )}

      {/* Active Disease Alerts Banner */}
      {unresolvedAlerts.length > 0 && (
        <div
          className="card"
          style={{
            background: 'var(--danger-bg)',
            border: '1px solid var(--danger-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--danger-text)' }}>
              <AlertTriangle size={20} />
              <h3 style={{ fontSize: '1.05rem', color: 'var(--danger-text)' }}>
                Active Disease & Pest Alerts ({unresolvedAlerts.length})
              </h3>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {unresolvedAlerts.map((alert) => (
              <div
                key={alert.id}
                style={{
                  background: '#fff',
                  borderRadius: 12,
                  padding: 14,
                  border: '1px solid var(--danger-border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <div style={{ flex: 1, minWidth: 240 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <strong>{alert.plantName}</strong>
                    <span className="badge badge-danger">{alert.possibleDisease}</span>
                    <span className="badge badge-neutral">Severity: {alert.severity}</span>
                  </div>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    <strong>Next Steps:</strong> {alert.suggestedNextSteps}
                  </p>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    Channels: {alert.deliveryNote || 'in_app'} • {formatReadableDate(alert.createdAt)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {alert.report && (
                    <button
                      className="btn btn-outline btn-sm"
                      onClick={() => setActiveReport(alert.report)}
                    >
                      View Report
                    </button>
                  )}
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleResolveAlert(alert.id)}
                  >
                    <CheckCircle2 size={14} /> Mark Resolved
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Upload & Analysis Grid */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Left: Upload & Form */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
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
                <ScanSearch size={20} />
              </div>
              <div>
                <h2 style={{ fontSize: '1.12rem' }}>Analyze Plant Photograph</h2>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  AI visual inspection + historical symptom comparison
                </p>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleCheckPhotoReminders}
              title="Run photo monitoring interval check"
            >
              <RefreshCw size={13} /> Check Photo Due
            </button>
          </div>

          <form onSubmit={handleAnalyzeSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Image Drop / Upload */}
            <label
              style={{
                border: '2px dashed var(--border-strong)',
                borderRadius: 14,
                padding: 18,
                background: 'var(--bg-cream)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                cursor: 'pointer',
                textAlign: 'center',
              }}
            >
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Selected plant"
                  style={{ maxHeight: 210, borderRadius: 12, objectFit: 'contain' }}
                />
              ) : (
                <>
                  <Camera size={32} color="#2d6a4f" />
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                    Click to upload a clear plant photograph
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    JPG, PNG, or WebP up to 5MB • Good lighting improves accuracy
                  </div>
                </>
              )}
              <span className="btn btn-secondary btn-sm">
                <Upload size={14} /> {previewUrl ? 'Change Photo' : 'Choose Image'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
            </label>

            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Select Registered Plant</label>
                <select
                  className="form-select"
                  value={selectedPlantId}
                  onChange={(e) => handlePlantSelect(e.target.value)}
                >
                  <option value="">Custom / Unlisted Plant</option>
                  {plants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.category})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Plant Name *</label>
                <input
                  className="form-input"
                  placeholder="e.g., Monstera Deliciosa"
                  value={customPlantName}
                  onChange={(e) => setCustomPlantName(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Plant Category *</label>
              <select
                className="form-select"
                value={plantCategory}
                onChange={(e) => setPlantCategory(e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Visible Symptoms (Optional)</label>
              <input
                className="form-input"
                placeholder="e.g., Brown crispy leaf tips, white powdery spots, curling leaves"
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Additional Observations (Optional)</label>
              <textarea
                rows={2}
                className="form-textarea"
                placeholder="Recent repotting, humidity changes, indoor/outdoor location..."
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={analyzing || !aiStatus.configured}
              style={{ height: 44 }}
            >
              <Sparkles size={16} />
              {analyzing ? 'Analyzing Photograph with AI...' : 'Submit for AI Disease Analysis'}
            </button>

            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              <Info size={14} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                AI separates visual observations from possible conditions and asks for a clearer photo if the image is blurry. For severe crop or plant diseases, confirm with a local agricultural specialist.
              </span>
            </div>
          </form>
        </div>

        {/* Right: Structured 10-Point AI Report */}
        <div className="card">
          <div style={{ marginBottom: 14 }}>
            <h2 style={{ fontSize: '1.12rem' }}>AI Diagnostic & Care Report</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {activeReport
                ? `Analyzed ${formatReadableDate(activeReport.analyzedAt)} • Provider: ${activeReport.aiProvider || 'AI'}`
                : 'Select a past report or analyze a photograph to view the 10-point breakdown'}
            </p>
          </div>

          {!activeReport ? (
            <div style={{ padding: '44px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
              <ShieldCheck size={38} color="#74c69d" style={{ marginBottom: 10 }} />
              <p style={{ fontSize: '0.9rem' }}>No analysis report selected yet.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
                <img
                  src={resolveImageUrl(activeReport.photoUrl)}
                  alt={activeReport.plantName}
                  style={{ width: 92, height: 92, borderRadius: 14, objectFit: 'cover', border: '1px solid var(--border-subtle)' }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                    <h3 style={{ fontSize: '1.1rem' }}>{activeReport.plantName}</h3>
                    <span className={`badge ${getStatusBadgeClass(activeReport.healthStatus)}`}>
                      {activeReport.healthStatus}
                    </span>
                    <span className="badge badge-neutral">
                      Confidence: {activeReport.confidenceLevel}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    <strong>1. Plant Identification:</strong> {activeReport.plantIdentification}
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                    <strong>3. Possible Disease / Condition:</strong> {activeReport.possibleDisease}
                  </div>
                </div>
              </div>

              {(activeReport.comparisonSummary || activeReport.newSymptomsDetected) && (
                <div
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    background: 'var(--bg-sage)',
                    border: '1px solid rgba(27,67,50,0.14)',
                    fontSize: '0.84rem',
                  }}
                >
                  <strong style={{ color: 'var(--forest-800)' }}>Timeline Comparison:</strong>{' '}
                  {activeReport.comparisonSummary}
                  {activeReport.newSymptomsDetected && (
                    <div style={{ marginTop: 4 }}>
                      <strong>Possible New Symptoms:</strong> {activeReport.newSymptomsDetected}
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 10, fontSize: '0.85rem' }}>
                {[
                  ['4. Visible Symptoms (Observations)', activeReport.visibleSymptoms],
                  ['5. Possible Causes', activeReport.possibleCauses],
                  ['6. Possible Pest Problems', activeReport.possiblePestProblems],
                  ['7. Suggested Treatment (Safe Guidance)', activeReport.suggestedTreatment],
                  ['8. Prevention Methods', activeReport.preventionMethods],
                  ['9. Recommended Follow-Up Actions', activeReport.recommendedFollowUp],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'var(--bg-cream)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--forest-800)', marginBottom: 3 }}>
                      {label}
                    </div>
                    <div style={{ color: 'var(--text-primary)', lineHeight: 1.5 }}>{val}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Photo Comparison Over Time */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ArrowLeftRight size={20} color="#1b4332" />
            <div>
              <h3 style={{ fontSize: '1.06rem' }}>Compare Plant Photographs Over Time</h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Side-by-side longitudinal check (differences alone do not imply disease without clinical symptoms)
              </p>
            </div>
          </div>

          {photoHistories.length >= 2 && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <select
                className="form-select"
                style={{ width: 'auto' }}
                value={compareLeftId}
                onChange={(e) => setCompareLeftId(e.target.value)}
              >
                {photoHistories.map((ph) => (
                  <option key={ph.id} value={ph.id}>
                    Earlier: {ph.plantName} ({formatReadableDate(ph.capturedAt)})
                  </option>
                ))}
              </select>
              <select
                className="form-select"
                style={{ width: 'auto' }}
                value={compareRightId}
                onChange={(e) => setCompareRightId(e.target.value)}
              >
                {photoHistories.map((ph) => (
                  <option key={ph.id} value={ph.id}>
                    Recent: {ph.plantName} ({formatReadableDate(ph.capturedAt)})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {photoHistories.length < 2 ? (
          <div style={{ padding: 20, borderRadius: 12, background: 'var(--bg-cream)', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Upload at least two plant photographs over time to compare health changes side-by-side.
          </div>
        ) : (
          <div className="grid-2">
            {[
              { label: 'Snapshot A', item: leftPhoto },
              { label: 'Snapshot B', item: rightPhoto },
            ].map(({ label, item }) =>
              item ? (
                <div
                  key={label}
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    background: 'var(--bg-cream)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                    <strong>
                      {label}: {item.plantName}
                    </strong>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {formatReadableDate(item.capturedAt)}
                    </span>
                  </div>
                  <img
                    src={resolveImageUrl(item.photoUrl)}
                    alt={item.plantName}
                    style={{ width: '100%', height: 220, objectFit: 'cover', borderRadius: 12, marginBottom: 10 }}
                  />
                  {item.healthReport ? (
                    <div style={{ fontSize: '0.83rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div>
                        <span className={`badge ${getStatusBadgeClass(item.healthReport.healthStatus)}`}>
                          {item.healthReport.healthStatus}
                        </span>
                      </div>
                      <div>
                        <strong>Condition:</strong> {item.healthReport.possibleDisease}
                      </div>
                      <div>
                        <strong>Symptoms:</strong> {item.healthReport.visibleSymptoms}
                      </div>
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      Photo logged ({item.symptoms || 'No symptoms entered'}) — pending AI analysis.
                    </div>
                  )}
                </div>
              ) : null
            )}
          </div>
        )}
      </div>

      {/* Previous Reports History Table */}
      <div className="card">
        <h3 style={{ fontSize: '1.05rem', marginBottom: 12 }}>Previous Disease & Health Reports</h3>
        {reports.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            No AI plant health reports recorded yet.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Plant</th>
                  <th>Date</th>
                  <th>Health Status</th>
                  <th>Possible Disease</th>
                  <th>Confidence</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <img
                          src={resolveImageUrl(r.photoUrl)}
                          alt={r.plantName}
                          style={{ width: 38, height: 38, borderRadius: 8, objectFit: 'cover' }}
                        />
                        <div>
                          <div style={{ fontWeight: 700 }}>{r.plantName}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{r.plantCategory}</div>
                        </div>
                      </div>
                    </td>
                    <td className="tabular-nums">{formatReadableDate(r.analyzedAt)}</td>
                    <td>
                      <span className={`badge ${getStatusBadgeClass(r.healthStatus)}`}>{r.healthStatus}</span>
                    </td>
                    <td>{r.possibleDisease}</td>
                    <td>{r.confidenceLevel}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn btn-outline btn-sm" onClick={() => setActiveReport(r)}>
                        Inspect Report
                      </button>
                    </td>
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

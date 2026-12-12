import React, { useState, useEffect } from 'react';
import { X, Upload, Calendar, Droplets, Sun, Sparkles } from 'lucide-react';
import api, { resolveImageUrl } from '../api/client';
import { addDaysToStr, formatReadableDate, getTodayLocalStr } from '../utils/dateFormat';
import { useToast } from '../context/ToastContext';

const CATEGORIES = [
  'Indoor Foliage',
  'Tropical',
  'Succulent & Cacti',
  'Flowering',
  'Herbs & Edibles',
  'Fern & Palm',
  'Outdoor',
  'Other',
];

const SUNLIGHT_OPTIONS = ['Full Sun', 'Bright Indirect', 'Partial Shade', 'Low Light'];

const SOIL_OPTIONS = [
  'Well-draining Potting Mix',
  'Cactus & Succulent Mix',
  'Loamy',
  'Peat-rich',
  'Sandy',
  'Orchid Bark Mix',
  'Hydroponic / LECA',
];

const HEALTH_OPTIONS = [
  'Healthy',
  'Needs Attention',
  'Dry Soil Warning',
  'Overwatering Warning',
];

const DEFAULT_PRESETS = [
  { label: 'Money Plant', url: '/uploads/defaults/money-plant.jpg' },
  { label: 'Monstera', url: '/uploads/defaults/monstera.jpg' },
  { label: 'Snake Plant', url: '/uploads/defaults/snake-plant.jpg' },
  { label: 'Fiddle Leaf', url: '/uploads/defaults/fiddle-leaf.jpg' },
  { label: 'Peace Lily', url: '/uploads/defaults/peace-lily.jpg' },
  { label: 'Succulent', url: '/uploads/defaults/succulent.jpg' },
];

export default function PlantModal({ open, plant, onClose, onSaved }) {
  const { showToast } = useToast();
  const isEdit = Boolean(plant);

  const [form, setForm] = useState({
    name: '',
    category: 'Indoor Foliage',
    species: '',
    photoUrl: '/uploads/defaults/money-plant.jpg',
    lastWateredDate: getTodayLocalStr(),
    wateringFrequencyDays: 3,
    sunlightRequirement: 'Bright Indirect',
    soilType: 'Well-draining Potting Mix',
    healthStatus: 'Healthy',
    notes: '',
  });
  const [photoFile, setPhotoFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (plant) {
        setForm({
          name: plant.name || '',
          category: plant.category || 'Indoor Foliage',
          species: plant.species || '',
          photoUrl: plant.photoUrl || '/uploads/defaults/money-plant.jpg',
          lastWateredDate: plant.lastWateredDateStr || getTodayLocalStr(),
          wateringFrequencyDays: plant.wateringFrequencyDays || 3,
          sunlightRequirement: plant.sunlightRequirement || 'Bright Indirect',
          soilType: plant.soilType || 'Well-draining Potting Mix',
          healthStatus: plant.healthStatus || 'Healthy',
          notes: plant.notes || '',
        });
        setPhotoFile(null);
        setPreviewUrl(resolveImageUrl(plant.photoUrl));
      } else {
        setForm({
          name: '',
          category: 'Indoor Foliage',
          species: '',
          photoUrl: '/uploads/defaults/money-plant.jpg',
          lastWateredDate: getTodayLocalStr(),
          wateringFrequencyDays: 3,
          sunlightRequirement: 'Bright Indirect',
          soilType: 'Well-draining Potting Mix',
          healthStatus: 'Healthy',
          notes: '',
        });
        setPhotoFile(null);
        setPreviewUrl(resolveImageUrl('/uploads/defaults/money-plant.jpg'));
      }
    }
  }, [open, plant]);

  if (!open) return null;

  const calculatedNextDate = addDaysToStr(
    form.lastWateredDate,
    Number(form.wateringFrequencyDays || 1)
  );

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPreviewUrl(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSelectPreset = (url) => {
    setPhotoFile(null);
    setForm((prev) => ({ ...prev, photoUrl: url }));
    setPreviewUrl(resolveImageUrl(url));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showToast('Please enter a plant name.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const payload = new FormData();
      payload.append('name', form.name.trim());
      payload.append('category', form.category);
      payload.append('species', form.species.trim());
      payload.append('lastWateredDate', form.lastWateredDate);
      payload.append('wateringFrequencyDays', String(form.wateringFrequencyDays));
      payload.append('sunlightRequirement', form.sunlightRequirement);
      payload.append('soilType', form.soilType);
      payload.append('healthStatus', form.healthStatus);
      payload.append('notes', form.notes.trim());

      if (photoFile) {
        payload.append('photo', photoFile);
      } else {
        payload.append('photoUrl', form.photoUrl);
      }

      if (isEdit) {
        const { data } = await api.put(`/plants/${plant.id}`, payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast(data.message || 'Plant updated!', 'success');
        onSaved(data.plant);
      } else {
        const { data } = await api.post('/plants', payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast(data.message || 'Plant added!', 'success');
        onSaved(data.plant);
      }
      onClose();
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not save plant.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 style={{ fontSize: '1.22rem' }}>
              {isEdit ? `Edit ${plant.name}` : 'Add New Plant'}
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>
              Add any plant species with custom watering cadence & care profile
            </p>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* Photo Preview & Picker */}
            <div
              style={{
                display: 'flex',
                gap: 18,
                alignItems: 'center',
                flexWrap: 'wrap',
                padding: 14,
                borderRadius: 14,
                background: 'var(--bg-cream)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <img
                src={previewUrl || resolveImageUrl(form.photoUrl)}
                alt="Plant preview"
                style={{
                  width: 92,
                  height: 92,
                  borderRadius: 14,
                  objectFit: 'cover',
                  border: '2px solid #fff',
                  boxShadow: 'var(--shadow-sm)',
                }}
              />
              <div style={{ flex: 1, minWidth: 220 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                    <Upload size={14} />
                    Upload Photo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleFileChange}
                      style={{ display: 'none' }}
                    />
                  </label>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    or pick a studio botanical preset:
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {DEFAULT_PRESETS.map((preset) => {
                    const selected = !photoFile && form.photoUrl === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => handleSelectPreset(preset.url)}
                        title={preset.label}
                        style={{
                          padding: 2,
                          borderRadius: 8,
                          border: selected
                            ? '2px solid var(--forest-800)'
                            : '1px solid var(--border-subtle)',
                          background: '#fff',
                          cursor: 'pointer',
                        }}
                      >
                        <img
                          src={resolveImageUrl(preset.url)}
                          alt={preset.label}
                          style={{ width: 34, height: 34, borderRadius: 6, objectFit: 'cover', display: 'block' }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Name, Category, Species */}
            <div className="grid-2" style={{ gap: 14 }}>
              <div className="form-group">
                <label className="form-label">Plant Name *</label>
                <input
                  className="form-input"
                  placeholder="e.g., Money Plant, Boston Fern, Basil"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Plant Category *</label>
                <select
                  className="form-select"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid-2" style={{ gap: 14 }}>
              <div className="form-group">
                <label className="form-label">Plant Species (Optional)</label>
                <input
                  className="form-input"
                  placeholder="e.g., Epipremnum aureum"
                  value={form.species}
                  onChange={(e) => setForm({ ...form, species: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Custom Image URL (Optional)</label>
                <input
                  className="form-input"
                  placeholder="https://... or leave preset"
                  value={photoFile ? '' : form.photoUrl}
                  onChange={(e) => {
                    setPhotoFile(null);
                    setForm({ ...form, photoUrl: e.target.value });
                    setPreviewUrl(resolveImageUrl(e.target.value));
                  }}
                />
              </div>
            </div>

            {/* Watering Schedule Inputs */}
            <div
              style={{
                padding: 16,
                borderRadius: 14,
                background: 'var(--bg-sage)',
                border: '1px solid rgba(27,67,50,0.12)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div className="grid-2" style={{ gap: 14 }}>
                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Calendar size={14} /> Last Watered Date *
                  </label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.lastWateredDate}
                    onChange={(e) => setForm({ ...form, lastWateredDate: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Droplets size={14} /> Watering Frequency (Every N Days) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    className="form-input"
                    value={form.wateringFrequencyDays}
                    onChange={(e) =>
                      setForm({ ...form, wateringFrequencyDays: Math.max(1, Number(e.target.value) || 1) })
                    }
                    required
                  />
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '0.84rem',
                  color: 'var(--forest-800)',
                  background: '#fff',
                  padding: '8px 12px',
                  borderRadius: 8,
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 500 }}>
                  <Sparkles size={15} color="#2d6a4f" />
                  Calculated Next Watering Date:
                </span>
                <strong className="tabular-nums">{formatReadableDate(calculatedNextDate)}</strong>
              </div>
            </div>

            {/* Sunlight, Soil, Health */}
            <div className="grid-3" style={{ gap: 12 }}>
              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Sun size={14} /> Sunlight Requirement *
                </label>
                <select
                  className="form-select"
                  value={form.sunlightRequirement}
                  onChange={(e) => setForm({ ...form, sunlightRequirement: e.target.value })}
                >
                  {SUNLIGHT_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Soil Type *</label>
                <select
                  className="form-select"
                  value={form.soilType}
                  onChange={(e) => setForm({ ...form, soilType: e.target.value })}
                >
                  {SOIL_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Current Health Status</label>
                <select
                  className="form-select"
                  value={form.healthStatus}
                  onChange={(e) => setForm({ ...form, healthStatus: e.target.value })}
                >
                  {HEALTH_OPTIONS.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Additional Notes</label>
              <textarea
                rows={3}
                className="form-textarea"
                placeholder="Care observations, fertilizer schedule, pot size, or window placement..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Plant'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

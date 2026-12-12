import React, { useEffect, useState } from 'react';
import { X, Droplets, Sun, Sprout, Calendar, Clock, Edit3, Trash2, CheckCircle2 } from 'lucide-react';
import api, { resolveImageUrl } from '../api/client';
import { formatReadableDate, formatDueBadge } from '../utils/dateFormat';

export default function PlantDetailModal({
  open,
  plantId,
  initialPlant,
  onClose,
  onWatered,
  onEdit,
  onDelete,
}) {
  const [plant, setPlant] = useState(initialPlant || null);
  const [loading, setLoading] = useState(false);
  const [watering, setWatering] = useState(false);

  useEffect(() => {
    if (open && plantId) {
      setPlant(initialPlant || null);
      setLoading(true);
      api
        .get(`/plants/${plantId}`)
        .then(({ data }) => setPlant(data.plant))
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [open, plantId, initialPlant]);

  if (!open || !plant) return null;

  const due = formatDueBadge(plant.daysUntilWatering);

  const handleMarkWatered = async () => {
    setWatering(true);
    try {
      await onWatered(plant);
      const { data } = await api.get(`/plants/${plant.id}`);
      setPlant(data.plant);
    } finally {
      setWatering(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 660 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 style={{ fontSize: '1.22rem' }}>{plant.name}</h2>
            <span className={`badge badge-${due.tone}`}>{due.label}</span>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
            <img
              src={resolveImageUrl(plant.photoUrl)}
              alt={plant.name}
              style={{
                width: 170,
                height: 170,
                borderRadius: 16,
                objectFit: 'cover',
                boxShadow: 'var(--shadow-md)',
                flexShrink: 0,
              }}
            />
            <div style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <span className="badge badge-neutral" style={{ marginBottom: 6 }}>
                  {plant.category}
                </span>
                {plant.species && (
                  <p style={{ fontStyle: 'italic', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                    {plant.species}
                  </p>
                )}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: 10,
                  marginTop: 4,
                }}
              >
                <div style={{ background: 'var(--bg-cream)', padding: 10, borderRadius: 10 }}>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', display: 'flex', gap: 4, alignItems: 'center' }}>
                    <Clock size={12} /> Frequency
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                    Every {plant.wateringFrequencyDays} day{plant.wateringFrequencyDays > 1 ? 's' : ''}
                  </div>
                </div>
                <div style={{ background: 'var(--bg-cream)', padding: 10, borderRadius: 10 }}>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', display: 'flex', gap: 4, alignItems: 'center' }}>
                    <Sun size={12} /> Sunlight
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{plant.sunlightRequirement}</div>
                </div>
                <div style={{ background: 'var(--bg-cream)', padding: 10, borderRadius: 10 }}>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', display: 'flex', gap: 4, alignItems: 'center' }}>
                    <Calendar size={12} /> Last Watered
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                    {formatReadableDate(plant.lastWateredDateStr)}
                  </div>
                </div>
                <div style={{ background: 'var(--bg-sage)', padding: 10, borderRadius: 10 }}>
                  <div style={{ fontSize: '0.73rem', color: 'var(--forest-700)', display: 'flex', gap: 4, alignItems: 'center' }}>
                    <Droplets size={12} /> Next Watering
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--forest-800)' }}>
                    {formatReadableDate(plant.nextWateringDateStr)}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                <Sprout size={15} color="#2d6a4f" />
                <span>
                  Soil: <strong>{plant.soilType}</strong> • Health: <strong>{plant.healthStatus}</strong>
                </span>
              </div>
            </div>
          </div>

          {plant.notes && (
            <div
              style={{
                background: 'var(--bg-cream)',
                padding: 14,
                borderRadius: 12,
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>
                Care Notes
              </div>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>{plant.notes}</p>
            </div>
          )}

          <div>
            <h4 style={{ fontSize: '0.95rem', marginBottom: 10 }}>Recent Watering History</h4>
            {loading && !plant.wateringHistories ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>Loading history...</p>
            ) : plant.wateringHistories && plant.wateringHistories.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 190, overflowY: 'auto' }}>
                {plant.wateringHistories.map((h) => (
                  <div
                    key={h.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '9px 12px',
                      borderRadius: 10,
                      background: '#faf9f5',
                      border: '1px solid var(--border-subtle)',
                      fontSize: '0.84rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <CheckCircle2 size={15} color={h.status === 'completed' ? '#15803d' : '#b45309'} />
                      <span style={{ fontWeight: 600 }}>
                        {formatReadableDate(h.wateredDate)}
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>— {h.notes || h.status}</span>
                    </div>
                    <span className={`badge ${h.status === 'completed' ? 'badge-success' : 'badge-warning'}`}>
                      {h.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>No watering logs yet.</p>
            )}
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => {
                onClose();
                onEdit(plant);
              }}
            >
              <Edit3 size={14} /> Edit
            </button>
            <button
              className="btn btn-danger btn-sm"
              onClick={() => {
                onClose();
                onDelete(plant);
              }}
            >
              <Trash2 size={14} /> Delete
            </button>
          </div>
          <button className="btn btn-primary" onClick={handleMarkWatered} disabled={watering}>
            <Droplets size={16} />
            {watering ? 'Updating...' : 'Mark as Watered'}
          </button>
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Search,
  Plus,
  Droplets,
  Sun,
  Edit3,
  Trash2,
  Eye,
  ArrowUpDown,
  Sprout,
} from 'lucide-react';
import api, { resolveImageUrl } from '../api/client';
import { formatDueBadge, formatReadableDate } from '../utils/dateFormat';
import { getSmartProtectionMeta } from '../utils/protectionStatus';
import { useToast } from '../context/ToastContext';
import PlantModal from '../components/PlantModal';
import PlantDetailModal from '../components/PlantDetailModal';
import ConfirmModal from '../components/ConfirmModal';

const CATEGORIES = [
  'All',
  'Indoor Foliage',
  'Tropical',
  'Succulent & Cacti',
  'Flowering',
  'Herbs & Edibles',
  'Fern & Palm',
  'Outdoor',
  'Other',
];

const SUNLIGHT_FILTERS = ['All', 'Full Sun', 'Bright Indirect', 'Partial Shade', 'Low Light'];

const STATUS_FILTERS = [
  { value: 'All', label: 'All Schedules' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'due_today', label: 'Due Today' },
  { value: 'upcoming_soon', label: 'Upcoming Soon' },
  { value: 'scheduled', label: 'On Track' },
];

export default function MyPlantsPage() {
  const { refreshTick, triggerGlobalRefresh } = useOutletContext();
  const { showToast } = useToast();

  const [plants, setPlants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sunlight, setSunlight] = useState('All');
  const [wateringStatus, setWateringStatus] = useState('All');
  const [sortBy, setSortBy] = useState('nextWateringDate');
  const [order, setOrder] = useState('asc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlant, setEditingPlant] = useState(null);
  const [detailPlant, setDetailPlant] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [wateringId, setWateringId] = useState(null);

  const loadPlants = useCallback(async () => {
    try {
      const { data } = await api.get('/plants', {
        params: { search, category, sunlight, wateringStatus, sortBy, order },
      });
      setPlants(data.plants || []);
    } catch {
      showToast('Failed to load plants.', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, category, sunlight, wateringStatus, sortBy, order, showToast]);

  useEffect(() => {
    const timer = setTimeout(loadPlants, 150);
    return () => clearTimeout(timer);
  }, [loadPlants, refreshTick]);

  const handleMarkWatered = async (plant) => {
    setWateringId(plant.id);
    try {
      const { data } = await api.post(`/watering/${plant.id}/mark-watered`);
      showToast(data.message, 'success');
      await loadPlants();
      triggerGlobalRefresh();
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not mark as watered.', 'error');
    } finally {
      setWateringId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { data } = await api.delete(`/plants/${deleteTarget.id}`);
      showToast(data.message || 'Plant deleted.', 'success');
      setDeleteTarget(null);
      await loadPlants();
      triggerGlobalRefresh();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to delete plant.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Filter & Search Toolbar */}
      <div className="card" style={{ padding: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 230px' }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-muted)' }} />
            <input
              className="form-input"
              style={{ paddingLeft: 38 }}
              placeholder="Search any plant name, species, or notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="form-select"
            style={{ width: 'auto', minWidth: 155 }}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? 'All Categories' : c}
              </option>
            ))}
          </select>

          <select
            className="form-select"
            style={{ width: 'auto', minWidth: 145 }}
            value={sunlight}
            onChange={(e) => setSunlight(e.target.value)}
          >
            {SUNLIGHT_FILTERS.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All Sunlight' : s}
              </option>
            ))}
          </select>

          <select
            className="form-select"
            style={{ width: 'auto', minWidth: 145 }}
            value={wateringStatus}
            onChange={(e) => setWateringStatus(e.target.value)}
          >
            {STATUS_FILTERS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <select
              className="form-select"
              style={{ width: 'auto' }}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="nextWateringDate">Sort: Next Watering</option>
              <option value="name">Sort: Name</option>
              <option value="lastWateredDate">Sort: Last Watered</option>
              <option value="wateringFrequencyDays">Sort: Frequency</option>
              <option value="createdAt">Sort: Recently Added</option>
            </select>
            <button
              className="btn-icon"
              onClick={() => setOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
              title={`Order: ${order.toUpperCase()}`}
            >
              <ArrowUpDown size={16} />
            </button>
          </div>

          <button
            className="btn btn-primary"
            onClick={() => {
              setEditingPlant(null);
              setModalOpen(true);
            }}
          >
            <Plus size={16} /> Add Plant
          </button>
        </div>
      </div>

      {/* Plants Grid */}
      {loading ? (
        <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading plants...
        </div>
      ) : plants.length === 0 ? (
        <div className="card" style={{ padding: 54, textAlign: 'center' }}>
          <Sprout size={38} color="#2d6a4f" style={{ marginBottom: 10 }} />
          <h3 style={{ marginBottom: 6 }}>No plants match your filters</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: 18 }}>
            Add any plant species—customizable frequency, soil, sunlight, and photo!
          </p>
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditingPlant(null);
              setModalOpen(true);
            }}
          >
            <Plus size={16} /> Add New Plant
          </button>
        </div>
      ) : (
        <div className="plant-grid">
          {plants.map((plant) => {
            const due = formatDueBadge(plant.daysUntilWatering);
            const smart = plant.smartProtection;
            const smartMeta = getSmartProtectionMeta(smart?.smartStatus || 'Healthy');
            const SmartIcon = smartMeta.icon;
            return (
              <div
                key={plant.id}
                className="card card-hover"
                style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
              >
                <div
                  style={{ position: 'relative', height: 196, cursor: 'pointer' }}
                  onClick={() => setDetailPlant(plant)}
                >
                  <img
                    src={resolveImageUrl(plant.photoUrl)}
                    alt={plant.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      top: 12,
                      left: 12,
                      right: 12,
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <span className="badge" style={{ background: 'rgba(255,255,255,0.92)', color: 'var(--forest-800)' }}>
                      {plant.category}
                    </span>
                    <span className={`badge badge-${due.tone}`}>{due.label}</span>
                  </div>
                </div>

                <div style={{ padding: 18, flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div>
                    <h3 style={{ fontSize: '1.08rem', marginBottom: 2 }}>{plant.name}</h3>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                      {plant.species || 'Custom botanical variety'}
                    </p>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 8,
                      padding: 10,
                      borderRadius: 10,
                      background: 'var(--bg-cream)',
                      fontSize: '0.78rem',
                    }}
                  >
                    <div>
                      <div style={{ color: 'var(--text-muted)' }}>Last Watered</div>
                      <div style={{ fontWeight: 600 }}>{formatReadableDate(plant.lastWateredDateStr)}</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--text-muted)' }}>Next Watering</div>
                      <div style={{ fontWeight: 700, color: 'var(--forest-800)' }}>
                        {formatReadableDate(plant.nextWateringDateStr)}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Droplets size={14} color="#2d6a4f" /> Every {plant.wateringFrequencyDays}d
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Sun size={14} color="#d97706" /> {plant.sunlightRequirement}
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '6px 10px',
                      borderRadius: 9,
                      background: smartMeta.bg,
                      border: `1px solid ${smartMeta.border}`,
                      color: smartMeta.fg,
                      fontSize: '0.76rem',
                      fontWeight: 700,
                    }}
                    title={smart?.careInstruction || ''}
                  >
                    <SmartIcon size={14} />
                    <span>{smartMeta.label}</span>
                    {smart?.daysOverdue > 0 && !smart?.isOverwatered && (
                      <span style={{ marginLeft: 'auto' }}>{smart.daysOverdue}d late</span>
                    )}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      gap: 8,
                      marginTop: 'auto',
                      paddingTop: 10,
                      borderTop: '1px solid var(--border-subtle)',
                    }}
                  >
                    {smart?.isOverwatered ? (
                      <button
                        className="btn btn-outline btn-sm"
                        style={{ flex: 1 }}
                        onClick={() => setDetailPlant(plant)}
                        title="Overwatering Warning: Do not water yet"
                      >
                        Hold Water
                      </button>
                    ) : (
                      <button
                        className="btn btn-primary btn-sm"
                        style={{ flex: 1 }}
                        onClick={() => handleMarkWatered(plant)}
                        disabled={wateringId === plant.id}
                      >
                        <Droplets size={14} />
                        {wateringId === plant.id ? 'Watering...' : 'Watered'}
                      </button>
                    )}
                    <button
                      className="btn-icon"
                      onClick={() => setDetailPlant(plant)}
                      title="View plant details"
                    >
                      <Eye size={15} />
                    </button>
                    <button
                      className="btn-icon"
                      onClick={() => {
                        setEditingPlant(plant);
                        setModalOpen(true);
                      }}
                      title="Edit plant"
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      className="btn-icon"
                      style={{ color: 'var(--danger-text)' }}
                      onClick={() => setDeleteTarget(plant)}
                      title="Delete plant"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PlantModal
        open={modalOpen}
        plant={editingPlant}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          loadPlants();
          triggerGlobalRefresh();
        }}
      />

      <PlantDetailModal
        open={Boolean(detailPlant)}
        plantId={detailPlant?.id}
        initialPlant={detailPlant}
        onClose={() => setDetailPlant(null)}
        onWatered={handleMarkWatered}
        onEdit={(p) => {
          setEditingPlant(p);
          setModalOpen(true);
        }}
        onDelete={(p) => setDeleteTarget(p)}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Plant"
        message={`Are you sure you want to remove "${deleteTarget?.name}"? Its watering history and reminders will also be deleted.`}
        confirmLabel="Delete Plant"
        danger
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

import {
  ShieldCheck,
  Droplets,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

export const SMART_PROTECTION_META = {
  Healthy: {
    label: 'Healthy',
    bg: '#eef6f0',
    fg: '#1b4332',
    border: '#bbf7d0',
    icon: ShieldCheck,
  },
  'Water Today': {
    label: 'Water Today',
    bg: '#fef3c7',
    fg: '#b45309',
    border: '#fde68a',
    icon: Droplets,
  },
  'Watering Overdue': {
    label: 'Watering Overdue',
    bg: '#fff1f0',
    fg: '#c53030',
    border: '#fecaca',
    icon: ShieldAlert,
  },
  'Needs Attention': {
    label: 'Needs Attention',
    bg: '#ffedd5',
    fg: '#c2410c',
    border: '#fed7aa',
    icon: AlertTriangle,
  },
  'Watered Today': {
    label: 'Watered Today',
    bg: '#dcfce7',
    fg: '#15803d',
    border: '#86efac',
    icon: CheckCircle2,
  },
};

export function getSmartProtectionMeta(status) {
  return SMART_PROTECTION_META[status] || SMART_PROTECTION_META.Healthy;
}

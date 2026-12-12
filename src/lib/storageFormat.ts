import type { StorageWarningLevel } from '../types/calendar';

export const ONE_GIB_BYTES = 1_073_741_824;

export function formatStorageBytes(bytes: number | null | undefined): string {
  const safe = Number.isFinite(bytes) ? Math.max(0, Number(bytes)) : 0;
  if (safe < 1024) {
    return `${Math.round(safe)} B`;
  }
  const kb = safe / 1024;
  if (kb < 1024) {
    return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  }
  const mb = kb / 1024;
  if (mb < 1024) {
    return `${mb < 10 ? mb.toFixed(2) : mb.toFixed(1)} MB`;
  }
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

export function formatStoragePercent(percent: number | null | undefined): string {
  const safe = Number.isFinite(percent) ? Math.max(0, Number(percent)) : 0;
  if (safe === 0) return '0%';
  if (safe < 0.1) return '<0.1%';
  return `${Math.min(999, safe).toFixed(1)}%`;
}

export interface StorageStatusPresentation {
  level: StorageWarningLevel;
  label: string;
  barColor: string;
  textColor: string;
  surfaceBg: string;
  borderColor: string;
  guidance: string | null;
}

export function getStorageStatusPresentation(
  level: StorageWarningLevel | undefined,
  remainingBytes: number
): StorageStatusPresentation {
  if (level === 'exceeded') {
    return {
      level: 'exceeded',
      label: 'Storage Full',
      barColor: '#DC2626',
      textColor: '#991B1B',
      surfaceBg: 'rgba(220, 38, 38, 0.08)',
      borderColor: 'rgba(220, 38, 38, 0.28)',
      guidance:
        'Your 1.00 GB storage limit is full. Delete unused photos, audio recordings, or videos from your calendars, memory walls, or keepsake albums to upload new media.',
    };
  }
  if (level === 'critical') {
    return {
      level: 'critical',
      label: 'Near Capacity',
      barColor: '#D97706',
      textColor: '#92400E',
      surfaceBg: 'rgba(217, 119, 6, 0.09)',
      borderColor: 'rgba(217, 119, 6, 0.28)',
      guidance: `Only ${formatStorageBytes(remainingBytes)} remaining. Remove older or duplicate media files if you plan to upload large albums or videos.`,
    };
  }
  if (level === 'warning') {
    return {
      level: 'warning',
      label: 'Approaching Limit',
      barColor: '#B45309',
      textColor: '#92400E',
      surfaceBg: 'rgba(217, 119, 6, 0.06)',
      borderColor: 'rgba(217, 119, 6, 0.22)',
      guidance: `You have used over 75% of your 1.00 GB storage allowance (${formatStorageBytes(remainingBytes)} free).`,
    };
  }
  return {
    level: 'normal',
    label: 'Healthy',
    barColor: 'var(--app-primary, #8F1238)',
    textColor: '#166534',
    surfaceBg: 'rgba(22, 163, 74, 0.06)',
    borderColor: 'rgba(22, 163, 74, 0.22)',
    guidance: null,
  };
}

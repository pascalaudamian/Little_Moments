import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Film,
  FileText,
  FolderArchive,
  HardDrive,
  Image as ImageIcon,
  Music,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { fetchUserStorageBreakdown } from '../../lib/api';
import {
  formatStorageBytes,
  formatStoragePercent,
  getStorageStatusPresentation,
} from '../../lib/storageFormat';
import type { StorageUsageBreakdown } from '../../types/calendar';

interface StorageUsageSectionProps {
  onLoaded?: (breakdown: StorageUsageBreakdown) => void;
}

const RESOURCE_LABELS: Record<string, string> = {
  calendar: 'Advent Calendars',
  memory_wall: 'Memory Walls',
  experience: 'Milestones & Capsules',
  wedding_guest_share: 'Wedding QR Guest Uploads',
  wedding_guest: 'Wedding QR Guest Uploads',
  pdf_export: 'Saved PDF Keepsakes',
  other: 'Other Media',
};

export function StorageUsageSection({ onLoaded }: StorageUsageSectionProps) {
  const [data, setData] = useState<StorageUsageBreakdown | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUsage = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchUserStorageBreakdown();
      setData(res.breakdown);
      onLoaded?.(res.breakdown);
    } catch (err) {
      setError((err as Error).message || 'Unable to load storage details.');
    } finally {
      setLoading(false);
    }
  }, [onLoaded]);

  useEffect(() => {
    void loadUsage();
  }, [loadUsage]);

  if (loading && !data) {
    return (
      <div className="app-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-6 w-48 rounded bg-black/5 animate-pulse" />
          <div className="h-8 w-20 rounded bg-black/5 animate-pulse" />
        </div>
        <div className="h-3 w-full rounded-full bg-black/5 animate-pulse" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-14 rounded-xl bg-black/5 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="app-card p-4 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <HardDrive className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
            <h2 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              Storage Quota &amp; Usage
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void loadUsage()}
            className="app-btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
        <p className="text-xs text-rose-700">{error}</p>
      </div>
    );
  }

  if (!data) return null;

  const { usage, byResourceType, activeObjectCount } = data;
  const status = getStorageStatusPresentation(usage.warningLevel, usage.remainingBytes);
  const clampedBarPercent = Math.min(100, Math.max(0, usage.percentUsed));
  const mediaTotal = Math.max(1, usage.usedBytes);

  const mediaCategories = [
    {
      key: 'images',
      label: 'Images & Variants',
      bytes: usage.breakdown.imagesBytes,
      icon: ImageIcon,
    },
    {
      key: 'videos',
      label: 'Videos',
      bytes: usage.breakdown.videosBytes,
      icon: Film,
    },
    {
      key: 'audio',
      label: 'Voice & Audio',
      bytes: usage.breakdown.audioBytes,
      icon: Music,
    },
    {
      key: 'documents',
      label: 'PDF & Documents',
      bytes: usage.breakdown.documentsBytes,
      icon: FileText,
    },
    {
      key: 'other',
      label: 'Other Files',
      bytes: usage.breakdown.otherBytes,
      icon: FolderArchive,
    },
  ];

  const resourceEntries = Object.entries(byResourceType)
    .filter(([, bytes]) => bytes > 0)
    .sort((a, b) => b[1] - a[1]);

  return (
    <div className="app-card p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <HardDrive className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
          <div className="min-w-0">
            <h2 className="font-serif-display text-2xl leading-tight" style={{ color: 'var(--app-text)' }}>
              Storage Quota &amp; Usage
            </h2>
            <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--app-muted)' }}>
              Includes photos, generated image variants, audio, videos, and wedding QR guest uploads ·{' '}
              {activeObjectCount} stored files
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
          <span
            className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap"
            style={{ color: status.textColor }}
          >
            {status.level === 'normal' ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : status.level === 'exceeded' ? (
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{status.label}</span>
          </span>

          <button
            type="button"
            onClick={() => void loadUsage()}
            disabled={loading}
            className="app-btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Primary Quota Meter */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 tabular-nums">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-serif-display font-medium" style={{ color: 'var(--app-text)' }}>
              {formatStorageBytes(usage.usedBytes)}
            </span>
            <span className="text-xs" style={{ color: 'var(--app-muted)' }}>
              of {formatStorageBytes(usage.quotaBytes)} used ({formatStoragePercent(usage.percentUsed)})
            </span>
          </div>
          <span className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
            {formatStorageBytes(usage.remainingBytes)} remaining
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Storage quota used"
          aria-valuenow={Math.round(clampedBarPercent)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2.5 w-full rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--app-background)', border: '1px solid var(--app-border)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${clampedBarPercent}%`,
              backgroundColor: status.barColor,
            }}
          />
        </div>

        {usage.reservedBytes > 0 && (
          <p className="text-[11px] tabular-nums" style={{ color: 'var(--app-muted)' }}>
            {formatStorageBytes(usage.reservedBytes)} currently reserved for in-progress uploads.
          </p>
        )}
      </div>

      {/* Warning / Exceeded Guidance */}
      {status.guidance && (
        <div
          className="rounded-xl border px-4 py-3 flex items-start gap-2.5 text-xs leading-relaxed"
          style={{
            backgroundColor: status.surfaceBg,
            borderColor: status.borderColor,
            color: status.textColor,
          }}
        >
          {status.level === 'exceeded' ? (
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <p className="font-medium">{status.label}</p>
            <p>{status.guidance}</p>
          </div>
        </div>
      )}

      {/* Breakdown by Media Type & Resource Category */}
      <div
        className="pt-4 border-t grid grid-cols-1 md:grid-cols-2 gap-6"
        style={{ borderColor: 'var(--app-border)' }}
      >
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-muted)' }}>
            Breakdown by Media Type
          </h3>
          <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
            {mediaCategories.map((cat) => {
              const Icon = cat.icon;
              const share = usage.usedBytes > 0 ? Math.round((cat.bytes / mediaTotal) * 100) : 0;
              return (
                <div
                  key={cat.key}
                  className="py-2 flex items-center justify-between gap-3 text-xs"
                  style={{ borderColor: 'var(--app-border)' }}
                >
                  <span className="flex items-center gap-2 min-w-0" style={{ color: 'var(--app-text)' }}>
                    <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
                    <span className="truncate">{cat.label}</span>
                  </span>
                  <span className="tabular-nums shrink-0 font-medium" style={{ color: 'var(--app-text)' }}>
                    {formatStorageBytes(cat.bytes)}{' '}
                    <span style={{ color: 'var(--app-muted)' }}>({share}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-muted)' }}>
            Breakdown by Collection
          </h3>
          {resourceEntries.length === 0 ? (
            <p className="text-xs py-2" style={{ color: 'var(--app-muted)' }}>
              No media files uploaded yet. Every registered family account includes 1.00 GB of private keepsake storage.
            </p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--app-border)' }}>
              {resourceEntries.map(([key, bytes]) => (
                <div
                  key={key}
                  className="py-2 flex items-center justify-between gap-3 text-xs"
                  style={{ borderColor: 'var(--app-border)' }}
                >
                  <span className="truncate" style={{ color: 'var(--app-text)' }}>
                    {RESOURCE_LABELS[key] || key.replace(/_/g, ' ')}
                  </span>
                  <span className="tabular-nums shrink-0 font-medium" style={{ color: 'var(--app-text)' }}>
                    {formatStorageBytes(bytes)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

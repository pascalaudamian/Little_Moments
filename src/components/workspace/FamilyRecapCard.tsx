import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Bell,
  CalendarHeart,
  ChevronRight,
  Image as ImageIcon,
  Mail,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import type {
  DailyMemoryStatus,
  FamilyRecapHighlight,
  FamilyRecapResponse,
} from '../../types/calendar';
import {
  fetchFamilyRecap,
  getLocalIsoDate,
  sendFamilyRecapEmail,
} from '../../lib/api';
import { useAccessibility } from '../../lib/accessibility';
import { useToast } from '../ToastContext';

interface FamilyRecapCardProps {
  dailyMemoryStatus?: DailyMemoryStatus | null;
  onOpenCalendarViewer: (calendarId: string) => void;
  onOpenMemoryWallViewer: (wallId: string) => void;
  onOpenExperience: (experienceId: string) => void;
  onOpenReminderSettings: () => void;
}

export function FamilyRecapCard({
  dailyMemoryStatus,
  onOpenCalendarViewer,
  onOpenMemoryWallViewer,
  onOpenExperience,
  onOpenReminderSettings,
}: FamilyRecapCardProps) {
  const { notify } = useToast();
  const prefersReducedMotion = useReducedMotion();
  const { effectiveReducedMotion } = useAccessibility();
  const skipMotion = Boolean(prefersReducedMotion || effectiveReducedMotion);

  const localDate = useMemo(() => getLocalIsoDate(), []);
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const [recap, setRecap] = useState<FamilyRecapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [sendingEmail, setSendingEmail] = useState(false);

  const statusKey = `${dailyMemoryStatus?.status || ''}:${dailyMemoryStatus?.totalCompletedDays ?? ''}`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    void fetchFamilyRecap(localDate, rangeDays)
      .then((res) => {
        if (active) setRecap(res.recap);
      })
      .catch(() => {
        // Silent fallback when offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [localDate, rangeDays, statusKey]);

  const handleOpenHighlight = (item: FamilyRecapHighlight) => {
    if (item.resourceType === 'calendar') {
      onOpenCalendarViewer(item.resourceId);
    } else if (item.resourceType === 'memory_wall') {
      onOpenMemoryWallViewer(item.resourceId);
    } else {
      onOpenExperience(item.resourceId);
    }
  };

  const handleSendRecap = async () => {
    if (sendingEmail) return;
    setSendingEmail(true);
    try {
      const res = await sendFamilyRecapEmail(localDate, rangeDays);
      setRecap(res.recap);
      notify(res.delivery.message, res.delivery.emailSent ? 'success' : 'info');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSendingEmail(false);
    }
  };

  const stats = [
    { label: 'Memories saved', value: recap?.memoriesAdded ?? 0 },
    { label: 'Photos', value: recap?.photosAdded ?? 0 },
    { label: 'Family love', value: recap?.commentsAndReactions ?? 0 },
    { label: 'Active days', value: recap?.activeDaysCount ?? 0 },
  ];

  return (
    <motion.section
      data-testid="family-recap-card"
      aria-labelledby="family-recap-heading"
      initial={skipMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="app-card p-4 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div
            className="flex items-center gap-1.5 text-xs font-medium"
            style={{ color: 'var(--app-primary)' }}
          >
            <CalendarHeart className="w-3.5 h-3.5 shrink-0" />
            <span>Family recap</span>
          </div>
          <h2
            id="family-recap-heading"
            className="font-serif-display text-2xl font-medium"
            style={{ color: 'var(--app-text)' }}
          >
            {rangeDays === 7 ? 'Your week in memories' : 'Your month in memories'}
          </h2>
          {recap && (
            <p className="text-[11px] tabular-nums" style={{ color: 'var(--app-muted)' }}>
              {recap.startDate} to {recap.endDate}
            </p>
          )}
        </div>

        <div
          className="inline-flex rounded-xl p-1 border self-start sm:self-auto shrink-0"
          style={{
            backgroundColor: 'var(--app-background)',
            borderColor: 'var(--app-border)',
          }}
          role="group"
          aria-label="Recap timeframe"
        >
          <button
            type="button"
            data-testid="family-recap-range-7"
            onClick={() => setRangeDays(7)}
            aria-pressed={rangeDays === 7}
            className="min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
            style={{
              backgroundColor: rangeDays === 7 ? 'var(--app-primary)' : 'transparent',
              color: rangeDays === 7 ? 'var(--app-primary-fg)' : 'var(--app-text)',
            }}
          >
            7 days
          </button>
          <button
            type="button"
            data-testid="family-recap-range-30"
            onClick={() => setRangeDays(30)}
            aria-pressed={rangeDays === 30}
            className="min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
            style={{
              backgroundColor: rangeDays === 30 ? 'var(--app-primary)' : 'transparent',
              color: rangeDays === 30 ? 'var(--app-primary-fg)' : 'var(--app-text)',
            }}
          >
            30 days
          </button>
        </div>
      </div>

      {/* Stat Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border px-3 py-3 min-w-0"
            style={{
              backgroundColor: 'var(--app-surface-tint)',
              borderColor: 'var(--app-border)',
            }}
          >
            <p
              className="font-serif-display text-2xl sm:text-3xl font-medium tabular-nums leading-none"
              style={{ color: 'var(--app-text)' }}
            >
              {loading && !recap ? '–' : stat.value}
            </p>
            <p
              className="mt-1.5 text-[11px] leading-snug"
              style={{ color: 'var(--app-muted)' }}
            >
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      {/* Recent Unlocked Highlights */}
      {recap && recap.highlights.length > 0 ? (
        <div className="space-y-2">
          <p className="text-[11px] font-medium" style={{ color: 'var(--app-muted)' }}>
            Recent highlights
          </p>
          <div className="divide-y rounded-xl border overflow-hidden" style={{ borderColor: 'var(--app-border)' }}>
            {recap.highlights.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleOpenHighlight(item)}
                className="w-full text-left px-3 py-2.5 min-h-[56px] flex items-center justify-between gap-3 transition-opacity hover:opacity-85"
                style={{
                  borderColor: 'var(--app-border)',
                  backgroundColor: 'var(--app-surface)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {item.thumbnailUrl ? (
                    <img
                      src={item.thumbnailUrl}
                      alt=""
                      className="w-10 h-10 rounded-lg object-cover shrink-0 border"
                      style={{ borderColor: 'var(--app-border)' }}
                      loading="lazy"
                    />
                  ) : (
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border"
                      style={{
                        backgroundColor: 'var(--app-surface-tint)',
                        borderColor: 'var(--app-border)',
                        color: 'var(--app-primary)',
                      }}
                    >
                      {item.kind === 'photo' ? (
                        <ImageIcon className="w-4 h-4" />
                      ) : item.kind === 'milestone' ? (
                        <Sparkles className="w-4 h-4" />
                      ) : (
                        <BookOpen className="w-4 h-4" />
                      )}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p
                      className="text-xs sm:text-sm font-medium truncate"
                      style={{ color: 'var(--app-text)' }}
                    >
                      {item.title}
                    </p>
                    <p
                      className="text-[11px] truncate tabular-nums"
                      style={{ color: 'var(--app-muted)' }}
                    >
                      {item.subtitle} · {item.dateLabel}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--app-muted)' }}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </div>
      ) : (
        !loading && (
          <p
            className="text-xs rounded-xl border px-3.5 py-3 leading-relaxed"
            style={{
              color: 'var(--app-muted)',
              backgroundColor: 'var(--app-background)',
              borderColor: 'var(--app-border)',
            }}
          >
            No new memories logged in the last {rangeDays} days yet. Sealed future Advent days and Time Capsules stay hidden until they open.
          </p>
        )
      )}

      {/* Footer Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
        <button
          type="button"
          data-testid="family-recap-send-email"
          disabled={sendingEmail}
          onClick={() => void handleSendRecap()}
          className="app-btn-secondary min-h-[44px] px-4 py-2 text-xs font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <Mail className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
          <span>{sendingEmail ? 'Sending recap...' : 'Send recap to email'}</span>
        </button>
        <button
          type="button"
          data-testid="family-recap-settings-btn"
          onClick={onOpenReminderSettings}
          className="app-btn-secondary min-h-[44px] px-4 py-2 text-xs font-medium inline-flex items-center justify-center gap-2"
        >
          <Bell className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
          <span>Reminder settings</span>
        </button>
      </div>
    </motion.section>
  );
}

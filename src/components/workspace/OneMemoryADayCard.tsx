import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Award, Camera, Check, CheckCircle2, FileText, Flame, Mic, X } from 'lucide-react';
import type { DailyMemoryRhythmDay, DailyMemoryStatus } from '../../types/calendar';
import {
  checkDailyMemoryReminder,
  dismissDailyMemory,
  fetchDailyMemoryStatus,
  getLocalIsoDate,
} from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { getMobileCopy } from '../../lib/mobileI18n';
import { useAccessibility } from '../../lib/accessibility';
import { useToast } from '../ToastContext';

interface OneMemoryADayCardProps {
  externalStatus?: DailyMemoryStatus | null;
  onStatusUpdated?: (status: DailyMemoryStatus) => void;
  onLaunchCapture: (mode: 'photo' | 'note' | 'voice') => void;
}

function getShortWeekday(isoDate: string, language: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '';
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  try {
    return new Intl.DateTimeFormat(language || 'en', {
      weekday: 'narrow',
      timeZone: 'UTC',
    }).format(dt);
  } catch {
    return ['S', 'M', 'T', 'W', 'T', 'F', 'S'][dt.getUTCDay()] || '';
  }
}

function RhythmStrip({
  days,
  language,
  bestStreak,
  nextMilestoneDays,
  daysUntilMilestone,
}: {
  days: DailyMemoryRhythmDay[];
  language: string;
  bestStreak?: number;
  nextMilestoneDays?: number;
  daysUntilMilestone?: number;
}) {
  if (!days || days.length === 0) return null;
  const milestoneText =
    typeof nextMilestoneDays === 'number' && typeof daysUntilMilestone === 'number'
      ? daysUntilMilestone === 0
        ? `${nextMilestoneDays}-day milestone reached`
        : `${daysUntilMilestone} ${daysUntilMilestone === 1 ? 'day' : 'days'} to ${nextMilestoneDays}-day streak`
      : null;

  return (
    <div
      data-testid="daily-streak-rhythm"
      className="pt-3 border-t flex flex-col gap-2.5"
      style={{ borderColor: 'var(--app-border)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px]">
        <span className="font-medium" style={{ color: 'var(--app-text)' }}>
          7-day rhythm
        </span>
        <div className="flex flex-wrap items-center gap-2" style={{ color: 'var(--app-muted)' }}>
          {typeof bestStreak === 'number' && bestStreak > 0 && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Award className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
              <span>Best: {bestStreak}d</span>
            </span>
          )}
          {milestoneText && (
            <>
              {typeof bestStreak === 'number' && bestStreak > 0 && <span aria-hidden="true">·</span>}
              <span className="tabular-nums">{milestoneText}</span>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5" role="list" aria-label="Last 7 days memory rhythm">
        {days.map((day) => {
          const weekday = getShortWeekday(day.date, language);
          const statusLabel =
            day.status === 'completed'
              ? 'Completed'
              : day.status === 'dismissed'
              ? 'Skipped'
              : day.isToday
              ? 'Today'
              : 'Missed';
          const isCompleted = day.status === 'completed';
          const isToday = day.isToday;
          return (
            <div
              key={day.date}
              role="listitem"
              aria-label={`${day.date}: ${statusLabel}`}
              title={`${day.date} · ${statusLabel}`}
              className="flex flex-col items-center gap-1 min-w-0"
            >
              <span
                className="text-[10px] font-medium leading-none"
                style={{ color: isToday ? 'var(--app-primary)' : 'var(--app-muted)' }}
              >
                {weekday}
              </span>
              <span
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center border transition-colors"
                style={{
                  backgroundColor: isCompleted
                    ? 'var(--app-primary)'
                    : isToday
                    ? 'var(--app-surface-tint)'
                    : 'transparent',
                  borderColor: isCompleted || isToday ? 'var(--app-primary)' : 'var(--app-border)',
                  color: isCompleted ? 'var(--app-primary-fg)' : 'var(--app-muted)',
                  borderStyle: day.status === 'dismissed' ? 'dashed' : 'solid',
                }}
              >
                {isCompleted ? (
                  <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />
                ) : isToday ? (
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--app-primary)' }}
                    aria-hidden="true"
                  />
                ) : null}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function OneMemoryADayCard({
  externalStatus,
  onStatusUpdated,
  onLaunchCapture,
}: OneMemoryADayCardProps) {
  const { language } = useI18n();
  const copy = getMobileCopy(language).dailyPrompt;
  const { notify } = useToast();
  const prefersReducedMotion = useReducedMotion();
  const { effectiveReducedMotion } = useAccessibility();
  const skipMotion = Boolean(prefersReducedMotion || effectiveReducedMotion);

  const localDate = useMemo(() => getLocalIsoDate(), []);
  const [status, setStatus] = useState<DailyMemoryStatus | null>(externalStatus || null);
  const [loading, setLoading] = useState(!externalStatus);
  const [dismissing, setDismissing] = useState(false);
  const checkedReminderRef = useRef(false);

  useEffect(() => {
    if (externalStatus) {
      setStatus(externalStatus);
      setLoading(false);
    }
  }, [externalStatus]);

  useEffect(() => {
    let active = true;
    void fetchDailyMemoryStatus(localDate)
      .then((res) => {
        if (active) {
          setStatus(res.status);
          onStatusUpdated?.(res.status);
        }
      })
      .catch(() => {
        // Silent fallback if daily prompt endpoint unavailable offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [localDate, onStatusUpdated]);

  useEffect(() => {
    if (checkedReminderRef.current) return;
    if (!status || status.status !== 'pending') return;
    checkedReminderRef.current = true;
    void checkDailyMemoryReminder(localDate).catch(() => {
      // Best-effort silent reminder check
    });
  }, [localDate, status]);

  const promptText = useMemo(() => {
    const prompts = copy.prompts;
    if (!prompts.length) return copy.subtitle;
    const daySeed = Number(localDate.replace(/-/g, '')) || 0;
    return prompts[daySeed % prompts.length] || copy.subtitle;
  }, [copy.prompts, copy.subtitle, localDate]);

  if (loading || !status || status.status === 'dismissed') {
    return null;
  }

  const streakLabel =
    status.streakCount > 0
      ? `${status.streakCount} ${status.streakCount === 1 ? copy.streakSingular : copy.streakPlural}`
      : null;

  const handleDismiss = async () => {
    if (dismissing) return;
    setDismissing(true);
    try {
      const res = await dismissDailyMemory(localDate);
      setStatus(res.status);
      onStatusUpdated?.(res.status);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setDismissing(false);
    }
  };

  if (status.status === 'completed') {
    return (
      <motion.div
        data-testid="one-memory-a-day-completed"
        initial={skipMotion ? false : { opacity: 0, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="app-card p-4 sm:p-5 space-y-3.5"
        style={{
          backgroundColor: 'var(--app-surface-tint)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'rgba(22, 163, 74, 0.12)', color: '#15803D' }}
            >
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium" style={{ color: '#15803D' }}>
                <span>{copy.completedTitle}</span>
                {streakLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums" style={{ color: 'var(--app-primary)' }}>
                      <Flame className="w-3.5 h-3.5" />
                      <span>{streakLabel}</span>
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                {copy.completedBody}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onLaunchCapture('photo')}
            className="app-btn-secondary min-h-[44px] px-4 py-2 text-xs font-medium self-start sm:self-auto shrink-0"
          >
            {copy.addAnother}
          </button>
        </div>
        {status.last7Days && status.last7Days.length > 0 && (
          <RhythmStrip
            days={status.last7Days}
            language={language}
            bestStreak={status.bestStreakCount}
            nextMilestoneDays={status.nextMilestoneDays}
            daysUntilMilestone={status.daysUntilMilestone}
          />
        )}
      </motion.div>
    );
  }

  return (
    <motion.section
      data-testid="one-memory-a-day-card"
      aria-label={copy.title}
      initial={skipMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="app-card p-4 sm:p-5 space-y-4 relative"
      style={{
        backgroundColor: 'var(--app-surface)',
        borderColor: 'var(--app-border)',
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
            <span>{copy.badge}</span>
            {streakLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Flame className="w-3.5 h-3.5" />
                  <span>{streakLabel}</span>
                </span>
              </>
            )}
          </div>
          <h2 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
            {copy.title}
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
            {promptText}
          </p>
        </div>

        <button
          type="button"
          data-testid="one-memory-a-day-dismiss"
          onClick={() => void handleDismiss()}
          disabled={dismissing}
          aria-label={copy.dismissToday}
          title={copy.dismissToday}
          className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 rounded-xl flex items-center justify-center shrink-0 transition-opacity hover:opacity-75 disabled:opacity-40"
          style={{ color: 'var(--app-muted)' }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => onLaunchCapture('photo')}
          className="app-btn-primary min-h-[44px] px-4 py-2 text-xs font-medium flex items-center justify-center gap-2"
        >
          <Camera className="w-4 h-4 shrink-0" />
          <span>{copy.addPhoto}</span>
        </button>
        <button
          type="button"
          onClick={() => onLaunchCapture('note')}
          className="app-btn-secondary min-h-[44px] px-4 py-2 text-xs font-medium flex items-center justify-center gap-2"
        >
          <FileText className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
          <span>{copy.writeNote}</span>
        </button>
        <button
          type="button"
          onClick={() => onLaunchCapture('voice')}
          className="app-btn-secondary min-h-[44px] px-4 py-2 text-xs font-medium flex items-center justify-center gap-2"
        >
          <Mic className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
          <span>{copy.recordVoice}</span>
        </button>
      </div>

      {status.last7Days && status.last7Days.length > 0 && (
        <RhythmStrip
          days={status.last7Days}
          language={language}
          bestStreak={status.bestStreakCount}
          nextMilestoneDays={status.nextMilestoneDays}
          daysUntilMilestone={status.daysUntilMilestone}
        />
      )}
    </motion.section>
  );
}

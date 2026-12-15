import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Camera, CheckCircle2, FileText, Flame, Mic, X } from 'lucide-react';
import type { DailyMemoryStatus } from '../../types/calendar';
import {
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
        className="app-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--app-surface-tint)',
          borderColor: 'var(--app-border)',
        }}
      >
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
      className="app-card p-5 space-y-4 relative"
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
    </motion.section>
  );
}

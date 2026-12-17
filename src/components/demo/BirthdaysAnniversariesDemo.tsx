import { useEffect, useState } from 'react';
import {
  BookOpen,
  Cake,
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  Heart,
  Pause,
  Play,
  Sparkles,
} from 'lucide-react';
import { DEMO_CELEBRATION_DATA } from '../../data/demoExperiences';
import { musicBox } from '../../lib/audio';

function getCountdownParts(targetDateIso: string): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
} {
  const target = new Date(`${targetDateIso}T18:00:00`).getTime();
  const diff = Math.max(0, target - Date.now());
  const totalSec = Math.floor(diff / 1000);
  return {
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
  };
}

function getDefaultFutureDate(daysAhead: number): string {
  const d = new Date(Date.now() + daysAhead * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

export function BirthdaysAnniversariesDemo() {
  const [birthdayDate, setBirthdayDate] = useState(() => getDefaultFutureDate(18));
  const [anniversaryDate, setAnniversaryDate] = useState(() => getDefaultFutureDate(42));
  const [tick, setTick] = useState(() => Date.now());
  const [activeToastId, setActiveToastId] = useState<string | null>(null);
  const [spreadIndex, setSpreadIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  void tick;
  const birthdayRemaining = getCountdownParts(birthdayDate);
  const anniversaryRemaining = getCountdownParts(anniversaryDate);
  const activeSpread = DEMO_CELEBRATION_DATA.bookSpreads[spreadIndex];

  return (
    <div className="space-y-8">
      {/* Dual Interactive Countdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div
          className="rounded-2xl border p-4 sm:p-6 space-y-5"
          style={{
            backgroundColor: 'var(--app-surface)',
            borderColor: 'var(--app-border)',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium inline-flex items-center gap-1.5" style={{ color: 'var(--app-primary)' }}>
                <Cake className="w-3.5 h-3.5 shrink-0" />
                <span>Birthday Countdown (Demo)</span>
              </p>
              <h2 className="mt-1 font-serif-display text-2xl sm:text-3xl font-medium" style={{ color: 'var(--app-text)' }}>
                {DEMO_CELEBRATION_DATA.birthdayTitle}
              </h2>
            </div>
            <label className="text-xs space-y-1 block" style={{ color: 'var(--app-muted)' }}>
              <span>Test target date</span>
              <input
                type="date"
                value={birthdayDate}
                onChange={(e) => e.target.value && setBirthdayDate(e.target.value)}
                className="block min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded-lg border text-xs app-input"
              />
            </label>
          </div>

          <div className="grid grid-cols-4 gap-1.5 min-[380px]:gap-2.5">
            {[
              { label: 'Days', value: birthdayRemaining.days },
              { label: 'Hours', value: birthdayRemaining.hours },
              { label: 'Min', value: birthdayRemaining.minutes },
              { label: 'Sec', value: birthdayRemaining.seconds },
            ].map((u) => (
              <div
                key={u.label}
                className="rounded-xl border py-2.5 sm:py-3 px-1 sm:px-2 text-center min-w-0"
                style={{
                  backgroundColor: 'var(--app-background)',
                  borderColor: 'var(--app-border)',
                }}
              >
                <p className="font-serif-display text-xl min-[380px]:text-2xl sm:text-3xl font-medium tabular-nums truncate" style={{ color: 'var(--app-text)' }}>
                  {String(u.value).padStart(2, '0')}
                </p>
                <p className="text-[10px] sm:text-[11px] mt-0.5 truncate" style={{ color: 'var(--app-muted)' }}>
                  {u.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div
          className="rounded-2xl border p-4 sm:p-6 space-y-5"
          style={{
            backgroundColor: 'var(--app-surface-tint)',
            borderColor: 'var(--app-border)',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium inline-flex items-center gap-1.5" style={{ color: 'var(--app-primary)' }}>
                <Heart className="w-3.5 h-3.5 shrink-0" />
                <span>Anniversary Countdown (Demo)</span>
              </p>
              <h2 className="mt-1 font-serif-display text-2xl sm:text-3xl font-medium" style={{ color: 'var(--app-text)' }}>
                {DEMO_CELEBRATION_DATA.anniversaryTitle}
              </h2>
            </div>
            <label className="text-xs space-y-1 block" style={{ color: 'var(--app-muted)' }}>
              <span>Test target date</span>
              <input
                type="date"
                value={anniversaryDate}
                onChange={(e) => e.target.value && setAnniversaryDate(e.target.value)}
                className="block min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded-lg border text-xs app-input"
              />
            </label>
          </div>

          <div className="grid grid-cols-4 gap-1.5 min-[380px]:gap-2.5">
            {[
              { label: 'Days', value: anniversaryRemaining.days },
              { label: 'Hours', value: anniversaryRemaining.hours },
              { label: 'Min', value: anniversaryRemaining.minutes },
              { label: 'Sec', value: anniversaryRemaining.seconds },
            ].map((u) => (
              <div
                key={u.label}
                className="rounded-xl border py-2.5 sm:py-3 px-1 sm:px-2 text-center min-w-0"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  borderColor: 'var(--app-border)',
                }}
              >
                <p className="font-serif-display text-xl min-[380px]:text-2xl sm:text-3xl font-medium tabular-nums truncate" style={{ color: 'var(--app-text)' }}>
                  {String(u.value).padStart(2, '0')}
                </p>
                <p className="text-[10px] sm:text-[11px] mt-0.5 truncate" style={{ color: 'var(--app-muted)' }}>
                  {u.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Event Timeline + Photo Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div
          className="lg:col-span-5 rounded-2xl border p-6 space-y-4"
          style={{
            backgroundColor: 'var(--app-surface)',
            borderColor: 'var(--app-border)',
          }}
        >
          <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
            Celebration Schedule
          </h3>
          <div className="space-y-3">
            {DEMO_CELEBRATION_DATA.timeline.map((step) => (
              <div
                key={step.time}
                className="rounded-xl border p-4 space-y-1"
                style={{
                  backgroundColor: 'var(--app-background)',
                  borderColor: 'var(--app-border)',
                }}
              >
                <p className="text-xs font-medium tabular-nums inline-flex items-center gap-1" style={{ color: 'var(--app-primary)' }}>
                  <Clock className="w-3 h-3" />
                  {step.time}
                </p>
                <p className="font-medium text-sm" style={{ color: 'var(--app-text)' }}>
                  {step.title}
                </p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                  {step.detail}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {DEMO_CELEBRATION_DATA.memories.map((mem) => (
            <article
              key={mem.id}
              className="rounded-2xl border overflow-hidden flex flex-col justify-between"
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
              }}
            >
              <div className="aspect-[4/3] overflow-hidden">
                <img
                  src={mem.image}
                  alt={mem.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4">
                <h4 className="font-serif-display text-xl font-medium" style={{ color: 'var(--app-text)' }}>
                  {mem.title}
                </h4>
                <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                  {mem.caption}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Video Toast Cards & Celebration Wishes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div
          className="lg:col-span-7 rounded-2xl border p-6 space-y-4"
          style={{
            backgroundColor: 'var(--app-surface)',
            borderColor: 'var(--app-border)',
          }}
        >
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
              Video Toast Previews (Demo Placeholders)
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {DEMO_CELEBRATION_DATA.videoToasts.map((toast) => {
              const playing = activeToastId === toast.id;
              return (
                <div
                  key={toast.id}
                  className="rounded-xl border p-4 space-y-2.5 flex flex-col justify-between"
                  style={{
                    backgroundColor: 'var(--app-background)',
                    borderColor: 'var(--app-border)',
                  }}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs" style={{ color: 'var(--app-accent)' }}>
                      <span>{toast.from}</span>
                      <span className="tabular-nums">{toast.duration}</span>
                    </div>
                    <p className="font-medium text-sm" style={{ color: 'var(--app-text)' }}>
                      {toast.title}
                    </p>
                    <p className="text-xs italic leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                      {toast.note}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (playing) setActiveToastId(null);
                      else {
                        musicBox.playDoorChime(true);
                        setActiveToastId(toast.id);
                      }
                    }}
                    className="min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 self-start"
                    style={{
                      borderColor: 'var(--app-primary)',
                      backgroundColor: playing ? 'var(--app-primary)' : 'var(--app-surface)',
                      color: playing ? 'var(--app-primary-fg)' : 'var(--app-primary)',
                    }}
                  >
                    {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{playing ? 'Playing Toast Preview' : 'Play Toast Preview'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div
          className="lg:col-span-5 rounded-2xl border p-6 space-y-4"
          style={{
            backgroundColor: 'var(--app-surface-tint)',
            borderColor: 'var(--app-border)',
          }}
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
              Celebration Notes
            </h3>
          </div>
          <div className="space-y-3">
            {DEMO_CELEBRATION_DATA.wishes.map((w) => (
              <div
                key={w.author}
                className="rounded-xl border p-4 space-y-1"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  borderColor: 'var(--app-border)',
                }}
              >
                <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                  {w.author}
                </p>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--app-text)' }}>
                  {w.message}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Printable Keepsake Book Demo Spread */}
      <div
        className="rounded-3xl border p-6 sm:p-8 space-y-6"
        style={{
          backgroundColor: 'var(--app-surface)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider inline-flex items-center gap-1.5" style={{ color: 'var(--app-primary)' }}>
              <BookOpen className="w-3.5 h-3.5" />
              <span>Printable Keepsake Book Preview (Demo Layout Only)</span>
            </p>
            <h3 className="mt-1 font-serif-display text-3xl font-medium" style={{ color: 'var(--app-text)' }}>
              {activeSpread.chapterTitle}
            </h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--app-muted)' }}>
              {activeSpread.pageLabel} · Real PDF book exports are available inside your authenticated workspace. No orders or payments are initiated here.
            </p>
          </div>

          <div className="app-btn-row w-full sm:w-auto shrink-0">
            <button
              type="button"
              disabled={spreadIndex === 0}
              onClick={() => setSpreadIndex((i) => Math.max(0, i - 1))}
              className="min-h-[44px] sm:min-h-[38px] flex-1 sm:flex-initial px-3.5 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1 disabled:opacity-40 app-btn-secondary"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Prev Spread</span>
            </button>
            <button
              type="button"
              disabled={spreadIndex >= DEMO_CELEBRATION_DATA.bookSpreads.length - 1}
              onClick={() =>
                setSpreadIndex((i) =>
                  Math.min(DEMO_CELEBRATION_DATA.bookSpreads.length - 1, i + 1)
                )
              }
              className="min-h-[44px] sm:min-h-[38px] flex-1 sm:flex-initial px-3.5 py-1.5 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1 disabled:opacity-40 app-btn-primary"
            >
              <span>Next Spread</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          className="rounded-2xl border p-5 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 shadow-inner"
          style={{
            backgroundColor: 'var(--app-background)',
            borderColor: 'var(--app-accent)',
          }}
        >
          <div className="space-y-3">
            <div className="aspect-[4/3] rounded-xl overflow-hidden border" style={{ borderColor: 'var(--app-border)' }}>
              <img
                src={activeSpread.imageLeft}
                alt={activeSpread.captionLeft}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <p className="text-xs text-center" style={{ color: 'var(--app-muted)' }}>
              {activeSpread.captionLeft}
            </p>
          </div>

          <div className="space-y-4 flex flex-col justify-between">
            <div className="aspect-[4/3] rounded-xl overflow-hidden border" style={{ borderColor: 'var(--app-border)' }}>
              <img
                src={activeSpread.imageRight}
                alt={activeSpread.captionRight}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="text-center space-y-1">
              <p className="font-serif-display text-xl italic" style={{ color: 'var(--app-text)' }}>
                {activeSpread.quote}
              </p>
              <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                {activeSpread.captionRight}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

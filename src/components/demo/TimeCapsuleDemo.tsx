import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Clock,
  Film,
  History,
  Lock,
  Mail,
  Mic,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import {
  DEMO_TIME_CAPSULES,
  type DemoTimeCapsuleItem,
} from '../../data/demoExperiences';
import { musicBox } from '../../lib/audio';

function computeVaultCountdown(revealDateIso: string): {
  years: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  reached: boolean;
} {
  const diffMs = new Date(revealDateIso).getTime() - Date.now();
  if (diffMs <= 0) {
    return { years: 0, days: 0, hours: 0, minutes: 0, seconds: 0, reached: true };
  }
  const totalSec = Math.floor(diffMs / 1000);
  const totalDays = Math.floor(totalSec / 86400);
  const years = Math.floor(totalDays / 365);
  const days = totalDays % 365;
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { years, days, hours, minutes, seconds, reached: false };
}

export function TimeCapsuleDemo() {
  const [selectedCapsule, setSelectedCapsule] = useState<DemoTimeCapsuleItem>(
    DEMO_TIME_CAPSULES[0]
  );
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [demoOpened, setDemoOpened] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [lockedModalOpen, setLockedModalOpen] = useState(false);
  const [playingAudioTitle, setPlayingAudioTitle] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!lockedModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLockedModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lockedModalOpen]);

  // Trigger periodic recompute cleanly
  void nowTick;
  const countdown = computeVaultCountdown(selectedCapsule.revealDateIso);

  const handleOpenDemoCapsule = () => {
    if (selectedCapsule.status !== 'openable_demo') {
      setLockedModalOpen(true);
      return;
    }
    setUnlocking(true);
    musicBox.playDoorChime(true);
    window.setTimeout(() => {
      setUnlocking(false);
      setDemoOpened(true);
    }, 520);
  };

  return (
    <div className="space-y-8">
      {/* Capsule Selector Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {DEMO_TIME_CAPSULES.map((capsule) => {
          const active = capsule.id === selectedCapsule.id;
          const isOpenable = capsule.status === 'openable_demo';
          return (
            <button
              key={capsule.id}
              type="button"
              onClick={() => {
                setSelectedCapsule(capsule);
                setDemoOpened(false);
                setPlayingAudioTitle(null);
              }}
              className="rounded-2xl border p-5 text-left transition-all duration-150 hover:-translate-y-0.5 flex flex-col justify-between gap-3"
              style={{
                backgroundColor: active ? 'var(--app-surface)' : 'var(--app-surface-tint)',
                borderColor: active ? 'var(--app-primary)' : 'var(--app-border)',
                boxShadow: active ? '0 12px 28px -18px color-mix(in srgb, var(--app-primary) 28%, transparent)' : 'none',
              }}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className="inline-flex items-center gap-1.5 font-medium"
                  style={{ color: isOpenable ? 'var(--app-success)' : 'var(--app-primary)' }}
                >
                  {isOpenable ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  <span>{isOpenable ? 'Sample Ready to Open' : 'Sealed Vault'}</span>
                </span>
                <span className="tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  {capsule.revealDateLabel}
                </span>
              </div>

              <div>
                <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                  {capsule.title}
                </h3>
                <p className="mt-1 text-xs" style={{ color: 'var(--app-muted)' }}>
                  For {capsule.recipient} · Sealed by {capsule.createdBy}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Capsule Inspection & Ceremonial Vault */}
      <div
        className="rounded-3xl border overflow-hidden grid grid-cols-1 lg:grid-cols-12"
        style={{
          backgroundColor: 'var(--app-surface)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div className="lg:col-span-7 p-4 sm:p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--app-accent)' }}>
              Recipient: {selectedCapsule.recipient} · Sealed {selectedCapsule.sealedAt}
            </p>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-medium" style={{ color: 'var(--app-text)' }}>
              {selectedCapsule.title}
            </h2>
            <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              {selectedCapsule.previewNote}
            </p>
          </div>

          {selectedCapsule.status === 'sealed' ? (
            <div
              className="rounded-2xl border p-4 sm:p-6 space-y-5"
              style={{
                backgroundColor: 'var(--app-background)',
                borderColor: 'var(--app-border)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>Countdown to {selectedCapsule.revealDateLabel}</span>
                </div>
                <span className="text-xs" style={{ color: 'var(--app-muted)' }}>
                  Server-locked
                </span>
              </div>

              <div className="grid grid-cols-5 gap-1 min-[380px]:gap-2 sm:gap-3">
                {[
                  { label: 'Years', value: countdown.years },
                  { label: 'Days', value: countdown.days },
                  { label: 'Hours', value: countdown.hours },
                  { label: 'Min', value: countdown.minutes },
                  { label: 'Sec', value: countdown.seconds },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-xl border py-2.5 sm:py-3 px-1 sm:px-2 text-center min-w-0"
                    style={{
                      backgroundColor: 'var(--app-surface)',
                      borderColor: 'var(--app-border)',
                    }}
                  >
                    <p
                      className="font-serif-display text-lg min-[380px]:text-2xl sm:text-3xl font-medium tabular-nums truncate"
                      style={{ color: 'var(--app-text)' }}
                    >
                      {String(unit.value).padStart(2, '0')}
                    </p>
                    <p className="text-[10px] sm:text-[11px] mt-0.5 truncate" style={{ color: 'var(--app-muted)' }}>
                      {unit.label}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs leading-relaxed max-w-md" style={{ color: 'var(--app-muted)' }}>
                  Until the reveal date arrives, sealed letters, audio recordings, and photos stay encrypted on the server and cannot be opened early.
                </p>
                <button
                  type="button"
                  onClick={() => setLockedModalOpen(true)}
                  className="min-h-[44px] sm:min-h-[40px] w-full sm:w-auto px-4 py-2 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 sm:whitespace-nowrap shrink-0"
                  style={{
                    borderColor: 'var(--app-primary)',
                    color: 'var(--app-primary)',
                    backgroundColor: 'var(--app-surface)',
                  }}
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>Test Locked Seal</span>
                </button>
              </div>
            </div>
          ) : !demoOpened ? (
            <motion.div
              animate={unlocking ? { scale: [1, 1.02, 0.98], opacity: [1, 0.85, 1] } : {}}
              transition={{ duration: 0.45 }}
              className="rounded-2xl border p-6 sm:p-8 text-center space-y-4"
              style={{
                backgroundColor: 'var(--app-soft-accent)',
                borderColor: 'var(--app-accent)',
                color: 'var(--app-soft-accent-fg)',
              }}
            >
              <div
                className="w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  borderColor: 'var(--app-accent)',
                  color: 'var(--app-primary)',
                }}
              >
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--app-success)' }}>
                  Reveal Date Reached · Demo Preview Ready
                </p>
                <h3 className="mt-1 font-serif-display text-3xl font-medium" style={{ color: 'var(--app-soft-accent-fg)' }}>
                  Break the Wax Seal to Preview Contents
                </h3>
                <p className="mt-1 text-sm max-w-md mx-auto" style={{ color: 'var(--app-soft-accent-fg)', opacity: 0.82 }}>
                  Experience the ceremonial capsule reveal using isolated fictional sample letters, voice notes, and photographs.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenDemoCapsule}
                disabled={unlocking}
                className="min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 app-btn-primary"
              >
                <Unlock className="w-4 h-4" />
                <span>{unlocking ? 'Breaking Seal...' : 'Open Sample Time Capsule'}</span>
              </button>
            </motion.div>
          ) : (
            <AnimatePresence>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28 }}
                className="space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--app-success)' }}>
                    Opened Demo Capsule Contents
                  </p>
                  <button
                    type="button"
                    onClick={() => setDemoOpened(false)}
                    className="min-h-[44px] sm:min-h-[32px] px-2.5 text-xs font-medium hover:underline"
                    style={{ color: 'var(--app-primary)' }}
                  >
                    Re-seal Demo Preview
                  </button>
                </div>

                {/* Letters */}
                <div className="space-y-3">
                  {selectedCapsule.contents?.letters.map((letter) => (
                    <div
                      key={letter.heading}
                      className="rounded-xl border p-4 space-y-1.5"
                      style={{
                        backgroundColor: 'var(--app-background)',
                        borderColor: 'var(--app-border)',
                      }}
                    >
                      <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                        <Mail className="w-3.5 h-3.5" />
                        <span>From {letter.from}</span>
                      </div>
                      <h4 className="font-serif-display text-xl font-medium" style={{ color: 'var(--app-text)' }}>
                        {letter.heading}
                      </h4>
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--app-text)' }}>
                        {letter.body}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Audio & Video Placeholders */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedCapsule.contents?.audioNotes.map((audio) => {
                    const isPlaying = playingAudioTitle === audio.title;
                    return (
                      <div
                        key={audio.title}
                        className="rounded-xl border p-4 space-y-2"
                        style={{
                          backgroundColor: 'var(--app-surface)',
                          borderColor: 'var(--app-border)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--app-primary)' }}>
                            <Mic className="w-3.5 h-3.5" />
                            Voice Note
                          </span>
                          <span className="tabular-nums" style={{ color: 'var(--app-muted)' }}>
                            {audio.duration}
                          </span>
                        </div>
                        <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                          {audio.title}
                        </p>
                        <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                          Recorded by {audio.speaker}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            if (isPlaying) {
                              setPlayingAudioTitle(null);
                            } else {
                              musicBox.playDoorChime(true);
                              setPlayingAudioTitle(audio.title);
                            }
                          }}
                          className="min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5"
                          style={{
                            borderColor: 'var(--app-border)',
                            backgroundColor: isPlaying ? 'var(--app-primary)' : 'var(--app-background)',
                            color: isPlaying ? 'var(--app-primary-fg)' : 'var(--app-text)',
                          }}
                        >
                          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          <span>{isPlaying ? 'Playing Demo Preview' : 'Preview Audio'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>

                {selectedCapsule.contents?.videoPlaceholder && (
                  <div
                    className="rounded-xl border p-4 flex items-center justify-between gap-4"
                    style={{
                      backgroundColor: 'var(--app-soft-accent)',
                      borderColor: 'var(--app-border)',
                      color: 'var(--app-soft-accent-fg)',
                    }}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                        <Film className="w-3.5 h-3.5" />
                        <span>Video Keepsake · {selectedCapsule.contents.videoPlaceholder.duration}</span>
                      </div>
                      <p className="text-sm font-medium" style={{ color: 'var(--app-soft-accent-fg)' }}>
                        {selectedCapsule.contents.videoPlaceholder.title}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--app-soft-accent-fg)', opacity: 0.8 }}>
                        {selectedCapsule.contents.videoPlaceholder.caption}
                      </p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedCapsule.contents?.photos.map((photo) => (
                    <figure
                      key={photo.caption}
                      className="rounded-xl overflow-hidden border"
                      style={{ borderColor: 'var(--app-border)' }}
                    >
                      <img
                        src={photo.image}
                        alt={photo.caption}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-40 object-cover"
                      />
                      <figcaption className="px-3 py-2 text-xs" style={{ color: 'var(--app-muted)' }}>
                        {photo.caption}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          )}
        </div>

        {/* Vault History Sidebar */}
        <aside
          className="lg:col-span-5 border-t lg:border-t-0 lg:border-l p-6 sm:p-8 space-y-6"
          style={{
            backgroundColor: 'var(--app-surface-tint)',
            borderColor: 'var(--app-border)',
          }}
        >
          <div className="flex items-center gap-2">
            <History className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
            <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
              Vault History
            </h3>
          </div>

          <div className="space-y-4">
            {selectedCapsule.vaultHistory.map((item) => (
              <div
                key={`${item.date}-${item.event}`}
                className="rounded-xl border p-4"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  borderColor: 'var(--app-border)',
                }}
              >
                <p className="text-xs font-medium tabular-nums" style={{ color: 'var(--app-accent)' }}>
                  {item.date}
                </p>
                <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--app-text)' }}>
                  {item.event}
                </p>
              </div>
            ))}
          </div>

          <div
            className="rounded-xl border p-4 space-y-1.5"
            style={{
              backgroundColor: 'var(--app-background)',
              borderColor: 'var(--app-border)',
            }}
          >
            <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
              <ShieldCheck className="w-4 h-4" />
              <span>Real Account Protection</span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              In real STORYNORA workspaces, sealed Time Capsules are withheld by server authorization until the exact reveal timestamp passes—never exposed to search, exports, or early viewers.
            </p>
          </div>
        </aside>
      </div>

      {/* Animated Locked State Modal */}
      <AnimatePresence>
        {lockedModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setLockedModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Time capsule sealed explanation"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border p-6 sm:p-7 text-center space-y-4 shadow-2xl"
              style={{
                backgroundColor: 'var(--app-background)',
                borderColor: 'var(--app-border)',
                color: 'var(--app-text)',
              }}
            >
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setLockedModalOpen(false)}
                  aria-label="Close modal"
                  className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] rounded-lg flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <motion.div
                animate={{ rotate: [0, -6, 6, -4, 4, 0] }}
                transition={{ duration: 0.45 }}
                className="w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  borderColor: 'var(--app-primary)',
                  color: 'var(--app-primary)',
                }}
              >
                <Lock className="w-6 h-6" />
              </motion.div>
              <h3 className="font-serif-display text-3xl font-medium" style={{ color: 'var(--app-text)' }}>
                Sealed Until {selectedCapsule.revealDateLabel}
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                This capsule is locked for {selectedCapsule.recipient}. To preview how a reveal looks when the future date arrives, select the <strong>Winter 2024 Family Capsule (Sample Reveal)</strong> card above.
              </p>
              <div className="pt-2 app-btn-row app-mobile-stack justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setLockedModalOpen(false);
                    const openable = DEMO_TIME_CAPSULES.find((c) => c.status === 'openable_demo');
                    if (openable) {
                      setSelectedCapsule(openable);
                      setDemoOpened(false);
                    }
                  }}
                  className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium app-btn-primary"
                >
                  Switch to Openable Sample
                </button>
                <button
                  type="button"
                  onClick={() => setLockedModalOpen(false)}
                  className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl border text-xs font-medium app-btn-secondary"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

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
                backgroundColor: active ? '#FFFFFF' : '#F5EEE5',
                borderColor: active ? '#7D243B' : 'rgba(216, 184, 173, 0.5)',
                boxShadow: active ? '0 12px 28px -18px rgba(125, 36, 59, 0.25)' : 'none',
              }}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className="inline-flex items-center gap-1.5 font-medium"
                  style={{ color: isOpenable ? '#2E5A44' : '#7D243B' }}
                >
                  {isOpenable ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  <span>{isOpenable ? 'Sample Ready to Open' : 'Sealed Vault'}</span>
                </span>
                <span className="tabular-nums" style={{ color: '#6B5E58' }}>
                  {capsule.revealDateLabel}
                </span>
              </div>

              <div>
                <h3 className="font-serif-display text-2xl font-medium" style={{ color: '#403632' }}>
                  {capsule.title}
                </h3>
                <p className="mt-1 text-xs" style={{ color: '#6B5E58' }}>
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
          backgroundColor: '#FFFFFF',
          borderColor: 'rgba(216, 184, 173, 0.55)',
        }}
      >
        <div className="lg:col-span-7 p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: '#C6A36B' }}>
              Recipient: {selectedCapsule.recipient} · Sealed {selectedCapsule.sealedAt}
            </p>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-medium" style={{ color: '#403632' }}>
              {selectedCapsule.title}
            </h2>
            <p className="text-sm sm:text-base leading-relaxed" style={{ color: '#6B5E58' }}>
              {selectedCapsule.previewNote}
            </p>
          </div>

          {selectedCapsule.status === 'sealed' ? (
            <div
              className="rounded-2xl border p-6 space-y-5"
              style={{
                backgroundColor: '#FBF7F1',
                borderColor: 'rgba(216, 184, 173, 0.55)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium" style={{ color: '#7D243B' }}>
                  <Clock className="w-4 h-4" />
                  <span>Countdown to {selectedCapsule.revealDateLabel}</span>
                </div>
                <span className="text-xs" style={{ color: '#6B5E58' }}>
                  Server-locked
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2 sm:gap-3">
                {[
                  { label: 'Years', value: countdown.years },
                  { label: 'Days', value: countdown.days },
                  { label: 'Hours', value: countdown.hours },
                  { label: 'Min', value: countdown.minutes },
                  { label: 'Sec', value: countdown.seconds },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-xl border py-3 px-2 text-center"
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderColor: 'rgba(216, 184, 173, 0.5)',
                    }}
                  >
                    <p
                      className="font-serif-display text-2xl sm:text-3xl font-medium tabular-nums"
                      style={{ color: '#403632' }}
                    >
                      {String(unit.value).padStart(2, '0')}
                    </p>
                    <p className="text-[11px] mt-0.5" style={{ color: '#6B5E58' }}>
                      {unit.label}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs leading-relaxed max-w-md" style={{ color: '#6B5E58' }}>
                  Until the reveal date arrives, sealed letters, audio recordings, and photos stay encrypted on the server and cannot be opened early.
                </p>
                <button
                  type="button"
                  onClick={() => setLockedModalOpen(true)}
                  className="min-h-[40px] px-4 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  style={{
                    borderColor: '#7D243B',
                    color: '#7D243B',
                    backgroundColor: '#FFFFFF',
                  }}
                >
                  <Lock className="w-3.5 h-3.5" />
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
                backgroundColor: '#F5EEE5',
                borderColor: 'rgba(198, 163, 107, 0.65)',
              }}
            >
              <div
                className="w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#C6A36B',
                  color: '#7D243B',
                }}
              >
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider" style={{ color: '#2E5A44' }}>
                  Reveal Date Reached · Demo Preview Ready
                </p>
                <h3 className="mt-1 font-serif-display text-3xl font-medium" style={{ color: '#403632' }}>
                  Break the Wax Seal to Preview Contents
                </h3>
                <p className="mt-1 text-sm max-w-md mx-auto" style={{ color: '#6B5E58' }}>
                  Experience the ceremonial capsule reveal using isolated fictional sample letters, voice notes, and photographs.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenDemoCapsule}
                disabled={unlocking}
                className="min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-medium text-white inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                style={{ backgroundColor: '#7D243B' }}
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
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium uppercase tracking-wider" style={{ color: '#2E5A44' }}>
                    Opened Demo Capsule Contents
                  </p>
                  <button
                    type="button"
                    onClick={() => setDemoOpened(false)}
                    className="text-xs font-medium hover:underline"
                    style={{ color: '#7D243B' }}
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
                        backgroundColor: '#FBF7F1',
                        borderColor: 'rgba(216, 184, 173, 0.55)',
                      }}
                    >
                      <div className="flex items-center gap-2 text-xs font-medium" style={{ color: '#7D243B' }}>
                        <Mail className="w-3.5 h-3.5" />
                        <span>From {letter.from}</span>
                      </div>
                      <h4 className="font-serif-display text-xl font-medium" style={{ color: '#403632' }}>
                        {letter.heading}
                      </h4>
                      <p className="text-sm leading-relaxed" style={{ color: '#403632' }}>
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
                          backgroundColor: '#FFFFFF',
                          borderColor: 'rgba(216, 184, 173, 0.6)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: '#7D243B' }}>
                            <Mic className="w-3.5 h-3.5" />
                            Voice Note
                          </span>
                          <span className="tabular-nums" style={{ color: '#6B5E58' }}>
                            {audio.duration}
                          </span>
                        </div>
                        <p className="text-sm font-medium" style={{ color: '#403632' }}>
                          {audio.title}
                        </p>
                        <p className="text-xs" style={{ color: '#6B5E58' }}>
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
                          className="min-h-[34px] px-3 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5"
                          style={{
                            borderColor: 'rgba(216, 184, 173, 0.7)',
                            backgroundColor: isPlaying ? '#7D243B' : '#FBF7F1',
                            color: isPlaying ? '#FFFFFF' : '#403632',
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
                      backgroundColor: '#F5EEE5',
                      borderColor: 'rgba(216, 184, 173, 0.6)',
                    }}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: '#7D243B' }}>
                        <Film className="w-3.5 h-3.5" />
                        <span>Video Keepsake · {selectedCapsule.contents.videoPlaceholder.duration}</span>
                      </div>
                      <p className="text-sm font-medium" style={{ color: '#403632' }}>
                        {selectedCapsule.contents.videoPlaceholder.title}
                      </p>
                      <p className="text-xs" style={{ color: '#6B5E58' }}>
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
                      style={{ borderColor: 'rgba(216, 184, 173, 0.5)' }}
                    >
                      <img
                        src={photo.image}
                        alt={photo.caption}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-40 object-cover"
                      />
                      <figcaption className="px-3 py-2 text-xs" style={{ color: '#6B5E58' }}>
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
            backgroundColor: '#F5EEE5',
            borderColor: 'rgba(216, 184, 173, 0.45)',
          }}
        >
          <div className="flex items-center gap-2">
            <History className="w-4 h-4" style={{ color: '#7D243B' }} />
            <h3 className="font-serif-display text-2xl font-medium" style={{ color: '#403632' }}>
              Vault History
            </h3>
          </div>

          <div className="space-y-4">
            {selectedCapsule.vaultHistory.map((item) => (
              <div
                key={`${item.date}-${item.event}`}
                className="rounded-xl border p-4"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: 'rgba(216, 184, 173, 0.45)',
                }}
              >
                <p className="text-xs font-medium tabular-nums" style={{ color: '#C6A36B' }}>
                  {item.date}
                </p>
                <p className="mt-1 text-sm leading-relaxed" style={{ color: '#403632' }}>
                  {item.event}
                </p>
              </div>
            ))}
          </div>

          <div
            className="rounded-xl border p-4 space-y-1.5"
            style={{
              backgroundColor: '#FBF7F1',
              borderColor: 'rgba(216, 184, 173, 0.5)',
            }}
          >
            <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: '#7D243B' }}>
              <ShieldCheck className="w-4 h-4" />
              <span>Real Account Protection</span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: '#6B5E58' }}>
              In real Little Moments workspaces, sealed Time Capsules are withheld by server authorization until the exact reveal timestamp passes—never exposed to search, exports, or early viewers.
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
                backgroundColor: '#FBF7F1',
                borderColor: 'rgba(216, 184, 173, 0.7)',
                color: '#403632',
              }}
            >
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setLockedModalOpen(false)}
                  aria-label="Close modal"
                  className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <motion.div
                animate={{ rotate: [0, -6, 6, -4, 4, 0] }}
                transition={{ duration: 0.45 }}
                className="w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#7D243B',
                  color: '#7D243B',
                }}
              >
                <Lock className="w-6 h-6" />
              </motion.div>
              <h3 className="font-serif-display text-3xl font-medium" style={{ color: '#403632' }}>
                Sealed Until {selectedCapsule.revealDateLabel}
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: '#6B5E58' }}>
                This capsule is locked for {selectedCapsule.recipient}. To preview how a reveal looks when the future date arrives, select the <strong>Winter 2024 Family Capsule (Sample Reveal)</strong> card above.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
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
                  className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-white"
                  style={{ backgroundColor: '#7D243B' }}
                >
                  Switch to Openable Sample
                </button>
                <button
                  type="button"
                  onClick={() => setLockedModalOpen(false)}
                  className="min-h-[40px] px-4 py-2 rounded-xl border text-xs font-medium"
                  style={{
                    borderColor: 'rgba(216, 184, 173, 0.7)',
                    backgroundColor: '#FFFFFF',
                  }}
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

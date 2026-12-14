import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DEMO_ADVENT_DOORS, type DemoAdventDoor } from '../../data/demoExperiences';
import { musicBox } from '../../lib/audio';
import { useAccessibility } from '../../lib/accessibility';
import { useCanHover } from '../../lib/motion';
import { Snowfall } from '../Snowfall';

const MOTIF_ACCENTS: Record<
  DemoAdventDoor['motif'],
  { border: string; badgeBg: string; accent: string; label: string }
> = {
  wreath: { border: '#C6A36B', badgeBg: '#F5EEE5', accent: '#7D243B', label: 'Pine Wreath' },
  star: { border: '#C6A36B', badgeBg: '#FBF7F1', accent: '#9A743B', label: 'Starlight' },
  seal: { border: '#D8B8AD', badgeBg: '#7D243B', accent: '#7D243B', label: 'Wax Seal' },
  ribbon: { border: '#D8B8AD', badgeBg: '#F5EEE5', accent: '#7D243B', label: 'Silk Ribbon' },
  pine: { border: '#B9BFA8', badgeBg: '#EEF2EA', accent: '#2E5A44', label: 'Evergreen' },
  candle: { border: '#C6A36B', badgeBg: '#FDF6EA', accent: '#8F5D24', label: 'Candlelight' },
};

export function AdventCalendarDemo() {
  const prefersReducedMotion = useReducedMotion();
  const { effectiveReducedMotion } = useAccessibility();
  const canHover = useCanHover();
  const skipMotion = Boolean(prefersReducedMotion || effectiveReducedMotion);
  const [openedDays, setOpenedDays] = useState<number[]>([1, 4]);
  const [activeDoor, setActiveDoor] = useState<DemoAdventDoor | null>(null);
  const [openingDay, setOpeningDay] = useState<number | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lullabyPlaying, setLullabyPlaying] = useState(false);
  const [snowEnabled, setSnowEnabled] = useState(true);
  const [selectedQuizIdx, setSelectedQuizIdx] = useState<number | null>(null);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const [voiceProgress, setVoiceProgress] = useState(0);
  const voiceTimerRef = useRef<number | null>(null);
  const flipTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      musicBox.stop();
      if (voiceTimerRef.current) window.clearInterval(voiceTimerRef.current);
      if (flipTimerRef.current !== null) window.clearTimeout(flipTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setSelectedQuizIdx(null);
    setVoicePlaying(false);
    setVoiceProgress(0);
    if (voiceTimerRef.current) {
      window.clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
  }, [activeDoor?.day]);

  useEffect(() => {
    if (!activeDoor) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveDoor(null);
      } else if (e.key === 'ArrowLeft') {
        const prev = DEMO_ADVENT_DOORS.find((d) => d.day === activeDoor.day - 1);
        if (prev) handleSelectDoor(prev, true);
      } else if (e.key === 'ArrowRight') {
        const next = DEMO_ADVENT_DOORS.find((d) => d.day === activeDoor.day + 1);
        if (next) handleSelectDoor(next, true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleToggleLullaby = () => {
    const playing = musicBox.toggle();
    setLullabyPlaying(playing);
  };

  const handleSelectDoor = (door: DemoAdventDoor, skipFlip = false) => {
    if (soundEnabled) {
      musicBox.playDoorChime(true);
    }
    setOpenedDays((prev) => (prev.includes(door.day) ? prev : [...prev, door.day]));

    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }

    if (skipFlip || skipMotion) {
      setOpeningDay(null);
      setActiveDoor(door);
      return;
    }

    setOpeningDay(door.day);
    flipTimerRef.current = window.setTimeout(() => {
      flipTimerRef.current = null;
      setOpeningDay(null);
      setActiveDoor(door);
    }, 460);
  };

  const handleToggleVoiceDemo = () => {
    if (voicePlaying) {
      setVoicePlaying(false);
      if (voiceTimerRef.current) {
        window.clearInterval(voiceTimerRef.current);
        voiceTimerRef.current = null;
      }
      return;
    }
    if (soundEnabled) {
      musicBox.playDoorChime(true);
    }
    setVoicePlaying(true);
    setVoiceProgress((p) => (p >= 100 ? 0 : p));
    voiceTimerRef.current = window.setInterval(() => {
      setVoiceProgress((prev) => {
        if (prev >= 100) {
          setVoicePlaying(false);
          if (voiceTimerRef.current) {
            window.clearInterval(voiceTimerRef.current);
            voiceTimerRef.current = null;
          }
          return 100;
        }
        return prev + 5;
      });
    }, 180);
  };

  const nextUnopenedDoor = DEMO_ADVENT_DOORS.find((d) => !openedDays.includes(d.day));

  return (
    <div className="space-y-8 relative">
      {snowEnabled && <Snowfall enabled />}

      {/* Interactive Controls Toolbar */}
      <div
        className="rounded-2xl border p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10"
        style={{
          backgroundColor: '#FFFFFF',
          borderColor: 'rgba(216, 184, 173, 0.5)',
        }}
      >
        <div>
          <p className="font-serif-display text-2xl font-medium" style={{ color: '#403632' }}>
            The Laurent Family · December Keepsake Demo
          </p>
          <p className="text-xs mt-0.5 tabular-nums" style={{ color: '#6B5E58' }}>
            {openedDays.length} of 24 demo doors opened · Click any door to preview animations, voice notes, and quizzes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            style={{
              borderColor: 'rgba(216, 184, 173, 0.7)',
              backgroundColor: soundEnabled ? '#F5EEE5' : '#FFFFFF',
              color: '#403632',
            }}
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5" style={{ color: '#7D243B' }} />
            ) : (
              <VolumeX className="w-3.5 h-3.5" style={{ color: '#6B5E58' }} />
            )}
            <span>Chimes: {soundEnabled ? 'On' : 'Off'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleLullaby}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            style={{
              borderColor: lullabyPlaying ? '#7D243B' : 'rgba(216, 184, 173, 0.7)',
              backgroundColor: lullabyPlaying ? '#7D243B' : '#FFFFFF',
              color: lullabyPlaying ? '#FFFFFF' : '#403632',
            }}
          >
            {lullabyPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{lullabyPlaying ? 'Pause Lullaby' : 'Play Music Box'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSnowEnabled((v) => !v)}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            style={{
              borderColor: 'rgba(216, 184, 173, 0.7)',
              backgroundColor: snowEnabled ? '#F5EEE5' : '#FFFFFF',
              color: '#403632',
            }}
          >
            <Snowflake className="w-3.5 h-3.5" style={{ color: '#C6A36B' }} />
            <span>Snow: {snowEnabled ? 'On' : 'Off'}</span>
          </button>

          {nextUnopenedDoor && (
            <button
              type="button"
              onClick={() => handleSelectDoor(nextUnopenedDoor)}
              className="min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              style={{ backgroundColor: '#7D243B' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Open Door {nextUnopenedDoor.day}</span>
            </button>
          )}

          {openedDays.length > 0 && (
            <button
              type="button"
              onClick={() => setOpenedDays([])}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              style={{
                borderColor: 'rgba(216, 184, 173, 0.7)',
                color: '#6B5E58',
                backgroundColor: '#FFFFFF',
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* 24 Interactive Doors Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4 relative z-10">
        {DEMO_ADVENT_DOORS.map((door, idx) => {
          const isOpened = openedDays.includes(door.day);
          const isAnimating = openingDay === door.day;
          const motif = MOTIF_ACCENTS[door.motif];
          const isWaxSeal = door.motif === 'seal';

          return (
            <motion.div
              key={door.day}
              initial={skipMotion ? false : { opacity: 0, y: 14, scale: 0.96 }}
              animate={skipMotion ? { opacity: 1, y: 0, scale: 1 } : undefined}
              whileInView={skipMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{
                duration: skipMotion ? 0 : 0.38,
                ease: [0.16, 1, 0.3, 1],
                delay: skipMotion ? 0 : Math.min(idx * 0.025, 0.42),
              }}
              style={skipMotion ? undefined : { willChange: 'transform, opacity' }}
            >
              <button
                type="button"
                onClick={() => handleSelectDoor(door)}
                className="group relative block w-full text-left rounded-2xl min-h-[144px] sm:min-h-[164px] [perspective:1100px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7D243B] focus-visible:ring-offset-2"
              >
                <motion.div
                  initial={false}
                  animate={
                    skipMotion
                      ? { rotateY: 0, scale: 1, y: 0 }
                      : isAnimating
                      ? { rotateY: 180, scale: 1.03, y: -4 }
                      : { rotateY: 0, scale: 1, y: 0 }
                  }
                  whileHover={
                    !skipMotion && canHover && !isAnimating
                      ? { y: -4, scale: 1.035, rotateY: -5 }
                      : undefined
                  }
                  whileTap={
                    !skipMotion && !isAnimating
                      ? { scale: 0.97 }
                      : undefined
                  }
                  transition={{
                    duration: skipMotion ? 0 : isAnimating ? 0.52 : 0.18,
                    ease: isAnimating ? [0.22, 1, 0.36, 1] : [0.16, 1, 0.3, 1],
                  }}
                  className="relative w-full h-full min-h-[144px] sm:min-h-[164px]"
                  style={{
                    transformStyle: 'preserve-3d',
                    willChange: skipMotion ? undefined : 'transform',
                  }}
                >
                {/* Front Face: Numbered Door Cover */}
                <div
                  className={`relative w-full h-full min-h-[144px] sm:min-h-[164px] rounded-2xl border p-4 flex flex-col justify-between overflow-hidden calendar-door-face ${
                    !skipMotion ? 'calendar-door-face--interactive' : ''
                  }`}
                  style={{
                    borderColor: isOpened ? '#C6A36B' : motif.border,
                    backgroundColor: isOpened ? '#FFFFFF' : isWaxSeal ? '#7D243B' : '#F5EEE5',
                    color: !isOpened && isWaxSeal ? '#FFFFFF' : '#403632',
                    ['--door-shadow' as string]: '0 6px 18px -12px rgba(64, 54, 50, 0.16)',
                    ['--door-shadow-hover' as string]: isWaxSeal && !isOpened
                      ? '0 16px 34px -12px rgba(125, 36, 59, 0.36)'
                      : '0 16px 34px -12px rgba(64, 54, 50, 0.24)',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(0deg) translateZ(1px)',
                  }}
                >
                  {isOpened && (
                    <img
                      src={door.image}
                      alt={door.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover opacity-20 group-hover:scale-105 transition-transform duration-300"
                    />
                  )}

                  <div className="relative z-10 flex items-start justify-between gap-2">
                    <span
                      className="font-serif-display text-3xl sm:text-4xl font-medium tabular-nums leading-none"
                      style={{
                        color: !isOpened && isWaxSeal ? '#FBF7F1' : '#403632',
                      }}
                    >
                      {door.day}
                    </span>
                    <span
                      className="text-[11px] font-medium"
                      style={{
                        color: !isOpened && isWaxSeal ? '#D8B8AD' : motif.accent,
                      }}
                    >
                      {isOpened ? 'Opened' : motif.label}
                    </span>
                  </div>

                  <div className="relative z-10 space-y-1">
                    <p
                      className="text-xs font-medium line-clamp-2"
                      style={{
                        color: !isOpened && isWaxSeal ? '#FBF7F1' : '#403632',
                      }}
                    >
                      {isOpened ? door.title : 'Tap to unwrap memory'}
                    </p>
                    <p
                      className="text-[11px]"
                      style={{
                        color: !isOpened && isWaxSeal ? 'rgba(251,247,241,0.78)' : '#6B5E58',
                      }}
                    >
                      {door.quiz
                        ? 'Includes Quiz'
                        : door.hasVoiceWish
                        ? 'Includes Voice Wish'
                        : door.dateLabel}
                    </p>
                  </div>
                </div>

                {/* Back Face: Interior Memory Keepsake Reveal */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-2xl border p-4 flex flex-col justify-between overflow-hidden shadow-xl"
                  style={{
                    borderColor: '#C6A36B',
                    backgroundColor: '#2B1F1B',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg) translateZ(1px)',
                  }}
                >
                  <img
                    src={door.image}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15" />
                  <div className="relative z-10 flex items-center justify-between text-[11px] font-medium text-white/90">
                    <span className="tabular-nums">Day {String(door.day).padStart(2, '0')}</span>
                    <span>{door.dateLabel}</span>
                  </div>
                  <div className="relative z-10">
                    <p className="font-serif-display text-lg font-medium leading-snug text-white line-clamp-2">
                      {door.title}
                    </p>
                  </div>
                </div>
              </motion.div>
            </button>
          </motion.div>
          );
        })}
      </div>

      {/* Door Content Modal */}
      <AnimatePresence>
        {activeDoor && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto [perspective:1200px]"
            onClick={() => setActiveDoor(null)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="demo-door-modal-title"
          >
            <motion.div
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.93, rotateY: -14, y: 16 }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 1, scale: 1, rotateY: 0, y: 0 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.96, y: 10 }
              }
              transition={
                prefersReducedMotion
                  ? { duration: 0.14 }
                  : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
              }
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl rounded-2xl border overflow-hidden shadow-2xl my-6"
              style={{
                backgroundColor: '#FBF7F1',
                borderColor: 'rgba(216, 184, 173, 0.7)',
                color: '#403632',
              }}
            >
              <div
                className="px-6 py-4 border-b flex items-center justify-between gap-4"
                style={{
                  backgroundColor: '#F5EEE5',
                  borderColor: 'rgba(216, 184, 173, 0.45)',
                }}
              >
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider" style={{ color: '#7D243B' }}>
                    DEMO MODE · Door {activeDoor.day} of 24 · {activeDoor.dateLabel}
                  </p>
                  <h2
                    id="demo-door-modal-title"
                    className="font-serif-display text-2xl sm:text-3xl font-medium"
                    style={{ color: '#403632' }}
                  >
                    {activeDoor.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDoor(null)}
                  aria-label="Close door modal"
                  className="min-h-[40px] min-w-[40px] rounded-xl border flex items-center justify-center"
                  style={{
                    borderColor: 'rgba(216, 184, 173, 0.7)',
                    backgroundColor: '#FFFFFF',
                    color: '#403632',
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-5 max-h-[75dvh] overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                  <div className="md:col-span-6">
                    <div
                      className="rounded-xl overflow-hidden border aspect-[4/3]"
                      style={{ borderColor: 'rgba(216, 184, 173, 0.5)' }}
                    >
                      <img
                        src={activeDoor.image}
                        alt={activeDoor.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <p className="mt-2 font-handwritten text-xl text-center" style={{ color: '#6B5E58' }}>
                      {activeDoor.caption}
                    </p>
                  </div>

                  <div className="md:col-span-6 space-y-4">
                    <div>
                      <p className="text-xs font-medium" style={{ color: '#C6A36B' }}>
                        Saved by {activeDoor.sender}
                      </p>
                      <p className="mt-2 text-sm sm:text-base leading-relaxed" style={{ color: '#403632' }}>
                        {activeDoor.story}
                      </p>
                    </div>

                    {activeDoor.hasVoiceWish && (
                      <div
                        className="rounded-xl border p-4 space-y-2.5"
                        style={{
                          backgroundColor: '#FFFFFF',
                          borderColor: 'rgba(216, 184, 173, 0.6)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Mic className="w-4 h-4" style={{ color: '#7D243B' }} />
                            <span className="text-xs font-medium" style={{ color: '#403632' }}>
                              {activeDoor.voiceTitle}
                            </span>
                          </div>
                          <span className="text-xs tabular-nums" style={{ color: '#6B5E58' }}>
                            {activeDoor.voiceDuration}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={handleToggleVoiceDemo}
                            className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                            style={{ backgroundColor: '#7D243B' }}
                          >
                            {voicePlaying ? (
                              <>
                                <Pause className="w-3.5 h-3.5" />
                                <span>Pause Demo Audio</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5" />
                                <span>Play Demo Audio</span>
                              </>
                            )}
                          </button>
                          <div
                            className="flex-1 h-2 rounded-full overflow-hidden"
                            style={{ backgroundColor: '#F5EEE5' }}
                          >
                            <div
                              className="h-full transition-all duration-150"
                              style={{
                                width: `${voiceProgress}%`,
                                backgroundColor: '#C6A36B',
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {activeDoor.quiz && (
                      <div
                        className="rounded-xl border p-4 space-y-3"
                        style={{
                          backgroundColor: '#FFFFFF',
                          borderColor: 'rgba(216, 184, 173, 0.6)',
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <HelpCircle className="w-4 h-4" style={{ color: '#7D243B' }} />
                          <span className="text-xs font-medium uppercase tracking-wider" style={{ color: '#7D243B' }}>
                            Interactive Family Quiz
                          </span>
                        </div>
                        <p className="text-sm font-medium" style={{ color: '#403632' }}>
                          {activeDoor.quiz.question}
                        </p>
                        <div className="space-y-2">
                          {activeDoor.quiz.options.map((opt, idx) => {
                            const selected = selectedQuizIdx === idx;
                            const isCorrect = idx === activeDoor.quiz!.answerIndex;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setSelectedQuizIdx(idx)}
                                className="w-full min-h-[40px] px-3.5 py-2 rounded-lg border text-left text-xs font-medium flex items-center justify-between gap-2 transition-colors"
                                style={{
                                  borderColor: selected
                                    ? isCorrect
                                      ? '#2E5A44'
                                      : '#7D243B'
                                    : 'rgba(216, 184, 173, 0.6)',
                                  backgroundColor: selected
                                    ? isCorrect
                                      ? '#EEF2EA'
                                      : '#F5EEE5'
                                    : '#FBF7F1',
                                  color: '#403632',
                                }}
                              >
                                <span>{opt}</span>
                                {selected && isCorrect && (
                                  <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: '#2E5A44' }} />
                                )}
                              </button>
                            );
                          })}
                        </div>
                        {selectedQuizIdx !== null && (
                          <p className="text-xs leading-relaxed" style={{ color: '#2E5A44' }}>
                            {selectedQuizIdx === activeDoor.quiz.answerIndex
                              ? activeDoor.quiz.revealNote
                              : 'Almost! Try another option to reveal the family memory note.'}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div
                className="px-6 py-4 border-t flex items-center justify-between gap-3"
                style={{
                  backgroundColor: '#F5EEE5',
                  borderColor: 'rgba(216, 184, 173, 0.45)',
                }}
              >
                <button
                  type="button"
                  disabled={activeDoor.day <= 1}
                  onClick={() => {
                    const prev = DEMO_ADVENT_DOORS.find((d) => d.day === activeDoor.day - 1);
                    if (prev) handleSelectDoor(prev, true);
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0"
                  style={{
                    borderColor: 'rgba(216, 184, 173, 0.7)',
                    backgroundColor: '#FFFFFF',
                    color: '#403632',
                  }}
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous Day</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveDoor(null)}
                  className="min-h-[40px] px-4 py-2 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0"
                  style={{
                    borderColor: 'rgba(216, 184, 173, 0.7)',
                    backgroundColor: '#FFFFFF',
                    color: '#403632',
                  }}
                >
                  Close
                </button>

                <button
                  type="button"
                  disabled={activeDoor.day >= 24}
                  onClick={() => {
                    const next = DEMO_ADVENT_DOORS.find((d) => d.day === activeDoor.day + 1);
                    if (next) handleSelectDoor(next, true);
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-white inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0"
                  style={{ backgroundColor: '#7D243B' }}
                >
                  <span>Next Day</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

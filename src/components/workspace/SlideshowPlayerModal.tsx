import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  SlidersHorizontal,
  VolumeX,
  X,
} from 'lucide-react';
import { musicBox } from '../../lib/audio';
import { useOverlayBack } from '../../lib/overlayHistory';

export interface SlideshowSlideItem {
  id: string;
  title: string;
  caption?: string;
  date?: string;
  imageUrl?: string | null;
}

interface SlideshowPlayerModalProps {
  open: boolean;
  title: string;
  items: SlideshowSlideItem[];
  backgroundAudioUrl?: string | null;
  onOpenPdfExport?: () => void;
  onClose: () => void;
}

type TransitionStyle = 'fade' | 'slide' | 'zoom';

export function SlideshowPlayerModal({
  open,
  title,
  items,
  backgroundAudioUrl = null,
  onOpenPdfExport,
  onClose,
}: SlideshowPlayerModalProps) {
  useOverlayBack('slideshow-player-modal', open, onClose);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const customAudioRef = useRef<HTMLAudioElement | null>(null);

  const [orderedSlides, setOrderedSlides] = useState<Array<SlideshowSlideItem & { enabled: boolean }>>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [durationSec, setDurationSec] = useState<3 | 5 | 8>(5);
  const [transition, setTransition] = useState<TransitionStyle>('fade');
  const [showCaptions, setShowCaptions] = useState(true);
  const [showOrderDrawer, setShowOrderDrawer] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!open) {
      musicBox.stop();
      if (customAudioRef.current) {
        customAudioRef.current.pause();
      }
      setAudioOn(false);
      return;
    }
    const filtered = items.filter((i) => Boolean(i.imageUrl || i.title || i.caption));
    setOrderedSlides(filtered.map((item) => ({ ...item, enabled: true })));
    setCurrentIndex(0);
    setIsPlaying(true);
    setShowOrderDrawer(false);
  }, [open, items]);

  const activeSlides = useMemo(
    () => orderedSlides.filter((s) => s.enabled),
    [orderedSlides]
  );

  useEffect(() => {
    if (!open || !isPlaying || activeSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % activeSlides.length);
    }, durationSec * 1000);
    return () => window.clearInterval(timer);
  }, [open, isPlaying, activeSlides.length, durationSec]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && activeSlides.length > 0) {
        setCurrentIndex((prev) => (prev + 1) % activeSlides.length);
      } else if (e.key === 'ArrowLeft' && activeSlides.length > 0) {
        setCurrentIndex((prev) => (prev - 1 + activeSlides.length) % activeSlides.length);
      } else if (e.key === ' ') {
        const target = e.target as HTMLElement | null;
        if (target && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName)) return;
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, activeSlides.length, onClose]);

  const toggleAudio = () => {
    const next = !audioOn;
    setAudioOn(next);
    if (backgroundAudioUrl) {
      if (!customAudioRef.current) {
        customAudioRef.current = new Audio(backgroundAudioUrl);
        customAudioRef.current.loop = true;
      }
      if (next) {
        void customAudioRef.current.play().catch(() => {});
      } else {
        customAudioRef.current.pause();
      }
    } else {
      if (next) musicBox.start();
      else musicBox.stop();
    }
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement && stageRef.current?.requestFullscreen) {
      await stageRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    setOrderedSlides((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  if (!open) return null;

  const currentSlide = activeSlides[currentIndex % Math.max(1, activeSlides.length)] || null;

  const transitionClass =
    transition === 'zoom'
      ? 'scale-[1.03] transition-transform duration-1000'
      : transition === 'slide'
      ? 'transition-all duration-500 ease-out'
      : 'transition-opacity duration-700';

  return (
    <div
      ref={stageRef}
      className="fixed inset-0 z-50 bg-[#0F1013] text-white flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} Slideshow`}
    >
      {/* Top Controls Bar */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-black/40 backdrop-blur-md">
        <div className="min-w-0">
          <h2 className="font-serif-display text-xl sm:text-2xl truncate">{title}</h2>
          <p className="text-xs text-white/60 tabular-nums">
            {activeSlides.length > 0
              ? `Slide ${(currentIndex % activeSlides.length) + 1} of ${activeSlides.length}`
              : 'No slides enabled'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Slide duration"
            value={durationSec}
            onChange={(e) => setDurationSec(Number(e.target.value) as 3 | 5 | 8)}
            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-xs text-white"
          >
            <option value={3} className="text-black">3s / slide</option>
            <option value={5} className="text-black">5s / slide</option>
            <option value={8} className="text-black">8s / slide</option>
          </select>

          <select
            aria-label="Transition effect"
            value={transition}
            onChange={(e) => setTransition(e.target.value as TransitionStyle)}
            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-xs text-white"
          >
            <option value="fade" className="text-black">Fade</option>
            <option value="slide" className="text-black">Slide</option>
            <option value="zoom" className="text-black">Slow Zoom</option>
          </select>

          <button
            type="button"
            onClick={() => setShowCaptions((v) => !v)}
            className="min-h-[36px] px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium"
          >
            {showCaptions ? 'Hide Captions' : 'Show Captions'}
          </button>

          <button
            type="button"
            onClick={() => setShowOrderDrawer((v) => !v)}
            className="min-h-[36px] px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-1.5"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Slides</span>
          </button>

          <button
            type="button"
            onClick={toggleAudio}
            className="min-h-[36px] px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-1.5"
          >
            {audioOn ? <Music className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{audioOn ? 'Music On' : 'Music Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label="Toggle fullscreen"
            className="min-h-[36px] min-w-[36px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close slideshow"
            className="min-h-[36px] min-w-[36px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Stage + Optional Slide Reorder Drawer */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 relative">
          {currentSlide ? (
            <div key={currentSlide.id} className={`max-w-4xl w-full flex flex-col items-center ${transitionClass}`}>
              {currentSlide.imageUrl ? (
                <img
                  src={currentSlide.imageUrl}
                  alt={currentSlide.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[64dvh] max-w-full object-contain rounded-2xl shadow-2xl"
                />
              ) : (
                <div className="w-full max-w-xl aspect-[4/3] rounded-2xl border border-white/15 bg-white/5 flex items-center justify-center p-8 text-center">
                  <p className="font-serif-display text-3xl text-white/90">{currentSlide.title}</p>
                </div>
              )}

              {showCaptions && (
                <div className="mt-5 text-center max-w-2xl space-y-1">
                  {currentSlide.date && (
                    <p className="text-xs uppercase tracking-widest text-white/60 tabular-nums">
                      {currentSlide.date}
                    </p>
                  )}
                  <h3 className="font-serif-display text-2xl sm:text-3xl">{currentSlide.title}</h3>
                  {currentSlide.caption && (
                    <p className="text-sm text-white/80 leading-relaxed">{currentSlide.caption}</p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-white/60">Enable at least one slide to play the slideshow.</p>
          )}
        </div>

        {showOrderDrawer && (
          <aside className="w-72 border-l border-white/10 bg-black/75 backdrop-blur-md p-4 overflow-y-auto space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/60 mb-2">
              Slide Order &amp; Selection
            </p>
            {orderedSlides.map((s, idx) => (
              <div
                key={s.id}
                className="rounded-lg border border-white/10 bg-white/5 p-2 flex items-center gap-2"
              >
                <input
                  type="checkbox"
                  checked={s.enabled}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setOrderedSlides((prev) =>
                      prev.map((item) => (item.id === s.id ? { ...item, enabled: checked } : item))
                    );
                  }}
                />
                <span className="text-xs truncate flex-1">{s.title}</span>
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveSlide(idx, -1)}
                  className="p-1 text-white/70 hover:text-white disabled:opacity-30"
                  aria-label="Move slide up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === orderedSlides.length - 1}
                  onClick={() => moveSlide(idx, 1)}
                  className="p-1 text-white/70 hover:text-white disabled:opacity-30"
                  aria-label="Move slide down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </aside>
        )}
      </div>

      {/* Bottom Playback Bar */}
      <div className="px-4 sm:px-6 py-3.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 bg-black/40">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={activeSlides.length <= 1}
            onClick={() => setCurrentIndex((p) => (p - 1 + activeSlides.length) % activeSlides.length)}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs flex items-center gap-1 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Prev</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="min-h-[40px] px-4 py-1.5 rounded-lg bg-white text-black font-medium text-xs flex items-center gap-1.5"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            disabled={activeSlides.length <= 1}
            onClick={() => setCurrentIndex((p) => (p + 1) % activeSlides.length)}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs flex items-center gap-1 disabled:opacity-40"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {onOpenPdfExport && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPdfExport();
            }}
            className="min-h-[40px] px-4 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-2"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Save Printable Keepsake Book (PDF)</span>
          </button>
        )}
      </div>
    </div>
  );
}

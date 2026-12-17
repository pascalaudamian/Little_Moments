import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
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
  const cancelExportRef = useRef(false);

  const [orderedSlides, setOrderedSlides] = useState<Array<SlideshowSlideItem & { enabled: boolean }>>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [durationSec, setDurationSec] = useState<3 | 5 | 8>(5);
  const [transition, setTransition] = useState<TransitionStyle>('fade');
  const [showCaptions, setShowCaptions] = useState(true);
  const [showOrderDrawer, setShowOrderDrawer] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [exportingVideo, setExportingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState('');
  const [videoNotice, setVideoNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      cancelExportRef.current = true;
      musicBox.stop();
      if (customAudioRef.current) {
        customAudioRef.current.pause();
      }
      setAudioOn(false);
      setExportingVideo(false);
      setVideoProgress('');
      return;
    }
    cancelExportRef.current = false;
    const filtered = items.filter((i) => Boolean(i.imageUrl || i.title || i.caption));
    setOrderedSlides(filtered.map((item) => ({ ...item, enabled: true })));
    setCurrentIndex(0);
    setIsPlaying(true);
    setShowOrderDrawer(false);
    setVideoNotice(null);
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

  const handleExportVideo = async () => {
    if (exportingVideo || activeSlides.length === 0) return;
    if (
      typeof MediaRecorder === 'undefined' ||
      typeof HTMLCanvasElement === 'undefined' ||
      typeof HTMLCanvasElement.prototype.captureStream !== 'function'
    ) {
      setVideoNotice('Browser video recording is unavailable here — export a Printable PDF Book instead.');
      return;
    }

    setVideoNotice(null);
    setIsPlaying(false);
    cancelExportRef.current = false;
    setExportingVideo(true);
    setVideoProgress('Preparing slides...');

    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setExportingVideo(false);
      setVideoNotice('Canvas recording context unavailable — export a Printable PDF Book instead.');
      return;
    }

    const mimeCandidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const selectedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    let stream: MediaStream;
    let recorder: MediaRecorder;
    try {
      stream = canvas.captureStream(30);
      recorder = selectedMime
        ? new MediaRecorder(stream, { mimeType: selectedMime, videoBitsPerSecond: 2_500_000 })
        : new MediaRecorder(stream);
    } catch {
      setExportingVideo(false);
      setVideoNotice('Browser video recording is unavailable here — export a Printable PDF Book instead.');
      return;
    }

    const chunks: Blob[] = [];
    recorder.ondataavailable = (evt) => {
      if (evt.data && evt.data.size > 0) chunks.push(evt.data);
    };

    const stoppedPromise = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });

    const loadImageSafe = (src?: string | null): Promise<HTMLImageElement | null> => {
      if (!src) return Promise.resolve(null);
      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const timer = window.setTimeout(() => resolve(null), 5000);
        img.onload = () => {
          window.clearTimeout(timer);
          resolve(img);
        };
        img.onerror = () => {
          window.clearTimeout(timer);
          resolve(null);
        };
        img.src = src;
      });
    };

    const drawWrappedText = (text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines: number) => {
      const words = text.split(/\s+/).filter(Boolean);
      let line = '';
      let currentY = y;
      let linesDrawn = 0;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && line) {
          ctx.fillText(line, x, currentY);
          currentY += lineHeight;
          linesDrawn += 1;
          line = word;
          if (linesDrawn >= maxLines - 1) break;
        } else {
          line = test;
        }
      }
      if (line && linesDrawn < maxLines) {
        ctx.fillText(line, x, currentY);
      }
    };

    try {
      recorder.start(250);
      const slideMs = durationSec * 1000;
      const frameStepMs = 33;

      for (let i = 0; i < activeSlides.length; i++) {
        if (cancelExportRef.current) break;
        const slide = activeSlides[i];
        setVideoProgress(`Recording slide ${i + 1} of ${activeSlides.length}...`);
        const img = await loadImageSafe(slide.imageUrl);
        if (cancelExportRef.current) break;

        const frames = Math.max(15, Math.round(slideMs / frameStepMs));
        for (let f = 0; f < frames; f++) {
          if (cancelExportRef.current) break;
          const progress = f / frames;
          const fadeAlpha = Math.min(1, progress * 4);
          const zoomScale = transition === 'zoom' ? 1 + progress * 0.05 : 1;

          ctx.globalAlpha = 1;
          ctx.fillStyle = '#0F1013';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          ctx.save();
          ctx.globalAlpha = fadeAlpha;
          if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
            const availW = canvas.width - 120;
            const availH = showCaptions ? canvas.height - 220 : canvas.height - 80;
            const ratio = Math.min(availW / img.naturalWidth, availH / img.naturalHeight) * zoomScale;
            const drawW = img.naturalWidth * ratio;
            const drawH = img.naturalHeight * ratio;
            const drawX = (canvas.width - drawW) / 2;
            const drawY = (showCaptions ? 44 : (canvas.height - drawH) / 2) + (availH - drawH) / 2;
            try {
              ctx.drawImage(img, drawX, drawY, drawW, drawH);
            } catch {
              ctx.fillStyle = '#1E1F25';
              ctx.fillRect(280, 120, 720, 400);
            }
          } else {
            ctx.fillStyle = '#1A1B20';
            ctx.fillRect(240, 110, 800, 410);
            ctx.fillStyle = '#E5D5B8';
            ctx.font = '600 40px Georgia, serif';
            ctx.textAlign = 'center';
            ctx.fillText(slide.title.slice(0, 48), canvas.width / 2, 320);
          }

          if (showCaptions) {
            const grad = ctx.createLinearGradient(0, canvas.height - 210, 0, canvas.height);
            grad.addColorStop(0, 'rgba(15,16,19,0)');
            grad.addColorStop(0.35, 'rgba(15,16,19,0.78)');
            grad.addColorStop(1, 'rgba(15,16,19,0.95)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, canvas.height - 210, canvas.width, 210);

            ctx.textAlign = 'center';
            if (slide.date) {
              ctx.fillStyle = 'rgba(255,255,255,0.65)';
              ctx.font = '500 16px sans-serif';
              ctx.fillText(slide.date, canvas.width / 2, canvas.height - 138);
            }
            ctx.fillStyle = '#FFFFFF';
            ctx.font = '600 32px Georgia, serif';
            ctx.fillText(slide.title.slice(0, 64), canvas.width / 2, canvas.height - 96);
            if (slide.caption) {
              ctx.fillStyle = 'rgba(255,255,255,0.82)';
              ctx.font = '400 20px sans-serif';
              drawWrappedText(slide.caption, canvas.width / 2, canvas.height - 58, 920, 26, 2);
            }
          }
          ctx.restore();

          await new Promise((r) => window.setTimeout(r, frameStepMs));
        }
      }

      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      await stoppedPromise;
      stream.getTracks().forEach((t) => t.stop());

      if (!cancelExportRef.current && chunks.length > 0) {
        const blob = new Blob(chunks, { type: selectedMime || 'video/webm' });
        const safeName = (title || 'storynora-slideshow')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${safeName || 'slideshow'}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
        setVideoNotice('Slideshow video (.webm) downloaded.');
      }
    } catch {
      setVideoNotice('Video recording could not be completed in this browser — export a Printable PDF Book instead.');
    } finally {
      setExportingVideo(false);
      setVideoProgress('');
    }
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
      <div className="px-3 sm:px-6 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 bg-black/40 backdrop-blur-md">
        <div className="min-w-0">
          <h2 className="font-serif-display text-xl sm:text-2xl truncate">{title}</h2>
          <p className="text-xs text-white/60 tabular-nums">
            {activeSlides.length > 0
              ? `Slide ${(currentIndex % activeSlides.length) + 1} of ${activeSlides.length}`
              : 'No slides enabled'}
          </p>
        </div>

        <div className="app-scroll-row max-w-full">
          <select
            aria-label="Slide duration"
            value={durationSec}
            onChange={(e) => setDurationSec(Number(e.target.value) as 3 | 5 | 8)}
            className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-base sm:text-xs text-white shrink-0"
          >
            <option value={3} className="text-black">3s / slide</option>
            <option value={5} className="text-black">5s / slide</option>
            <option value={8} className="text-black">8s / slide</option>
          </select>

          <select
            aria-label="Transition effect"
            value={transition}
            onChange={(e) => setTransition(e.target.value as TransitionStyle)}
            className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-base sm:text-xs text-white shrink-0"
          >
            <option value="fade" className="text-black">Fade</option>
            <option value="slide" className="text-black">Slide</option>
            <option value="zoom" className="text-black">Slow Zoom</option>
          </select>

          <button
            type="button"
            onClick={() => setShowCaptions((v) => !v)}
            className="min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium whitespace-nowrap shrink-0"
          >
            {showCaptions ? 'Hide Captions' : 'Show Captions'}
          </button>

          <button
            type="button"
            onClick={() => setShowOrderDrawer((v) => !v)}
            className="min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Slides</span>
          </button>

          <button
            type="button"
            onClick={toggleAudio}
            className="min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {audioOn ? <Music className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{audioOn ? 'Music On' : 'Music Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label="Toggle fullscreen"
            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close slideshow"
            className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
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
          <aside className="w-full sm:w-72 absolute sm:static inset-0 sm:inset-auto z-20 border-l border-white/10 bg-black/90 sm:bg-black/75 backdrop-blur-md p-4 overflow-y-auto space-y-2">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
                Slide Order &amp; Selection
              </p>
              <button
                type="button"
                onClick={() => setShowOrderDrawer(false)}
                aria-label="Close slide list"
                className="sm:hidden min-h-[44px] min-w-[44px] rounded-lg bg-white/10 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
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
                  className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] flex items-center justify-center p-1 text-white/70 hover:text-white disabled:opacity-30"
                  aria-label="Move slide up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === orderedSlides.length - 1}
                  onClick={() => moveSlide(idx, 1)}
                  className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] flex items-center justify-center p-1 text-white/70 hover:text-white disabled:opacity-30"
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
      <div className="px-4 sm:px-6 py-3 pb-safe border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 bg-black/40">
        <div className="app-btn-row">
          <button
            type="button"
            disabled={activeSlides.length <= 1 || exportingVideo}
            onClick={() => setCurrentIndex((p) => (p - 1 + activeSlides.length) % activeSlides.length)}
            className="min-h-[44px] sm:min-h-[40px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs flex items-center gap-1 disabled:opacity-40 whitespace-nowrap"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Prev</span>
          </button>

          <button
            type="button"
            disabled={exportingVideo}
            onClick={() => setIsPlaying((p) => !p)}
            className="min-h-[44px] sm:min-h-[40px] px-4 py-1.5 rounded-lg bg-white text-black font-medium text-xs flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            disabled={activeSlides.length <= 1 || exportingVideo}
            onClick={() => setCurrentIndex((p) => (p + 1) % activeSlides.length)}
            className="min-h-[44px] sm:min-h-[40px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs flex items-center gap-1 disabled:opacity-40 whitespace-nowrap"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="app-btn-row">
          {videoNotice && (
            <span className="text-xs text-amber-200">{videoNotice}</span>
          )}
          {exportingVideo ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-white/80 tabular-nums">{videoProgress}</span>
              <button
                type="button"
                onClick={() => {
                  cancelExportRef.current = true;
                }}
                className="min-h-[44px] sm:min-h-[40px] px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium whitespace-nowrap"
              >
                Cancel Export
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={activeSlides.length === 0}
              onClick={() => void handleExportVideo()}
              className="min-h-[44px] sm:min-h-[40px] px-4 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-2 disabled:opacity-40 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>Export Video (.webm)</span>
            </button>
          )}

          {onOpenPdfExport && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPdfExport();
              }}
              className="min-h-[44px] sm:min-h-[40px] px-4 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium flex items-center gap-2 sm:whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Save Printable Keepsake Book (PDF)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

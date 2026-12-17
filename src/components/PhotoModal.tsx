import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'motion/react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Gift,
  Heart,
  HelpCircle,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  CalendarThemeConfig,
  PublicCalendarDay,
  SignedImageVariantsMap,
} from '../types/calendar';
import {
  FONT_FAMILY_MAP,
  buildDefaultThemeConfig,
  getButtonRadiusPx,
  getPhotoFrameStyles,
} from '../lib/themes';
import { musicBox } from '../lib/audio';
import { toggleFavorite } from '../lib/api';
import { ResponsivePicture } from './ResponsivePicture';
import { useOverlayBack } from '../lib/overlayHistory';
import { useAccessibility } from '../lib/accessibility';
import { useI18n } from '../lib/i18n';
import { formatLocalizedDate, getMobileCopy } from '../lib/mobileI18n';
import { usePinchZoom } from '../lib/usePinchZoom';
import { useToast } from './ToastContext';
import { CommentsReactionsPanel } from './workspace/CommentsReactionsPanel';

interface PhotoModalProps {
  calendarId?: string;
  day: PublicCalendarDay | null;
  availableDays: PublicCalendarDay[];
  babyName?: string;
  soundEffectsEnabled?: boolean;
  confettiEnabled?: boolean;
  commentsEnabled?: boolean;
  canComment?: boolean;
  currentUserId?: string | null;
  currentGuestMemberId?: string | null;
  guestDisplayName?: string | null;
  onClose: () => void;
  onNavigateDay: (day: PublicCalendarDay) => void;
  theme?: CalendarThemeConfig;
}

function formatLongDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

function safeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

const CONFETTI_SPECS = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${8 + ((i * 5.1) % 84)}%`,
  delay: `${(i % 5) * 0.06}s`,
  xShift: (i % 2 === 0 ? 1 : -1) * (18 + (i % 4) * 14),
  rotate: (i * 47) % 360,
}));

const SMOOTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const MODAL_STAGGER_CONTAINER: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.06,
    },
  },
};

const MODAL_STAGGER_ITEM: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.34, ease: SMOOTH_EASE },
  },
};

const DETAILS_STAGGER_CONTAINER: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.04,
    },
  },
};

const DETAILS_STAGGER_ITEM: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: SMOOTH_EASE },
  },
};

const THUMB_STAGGER_CONTAINER: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.035,
      delayChildren: 0.08,
    },
  },
};

const THUMB_STAGGER_ITEM: Variants = {
  hidden: { opacity: 0, scale: 0.9, y: 6 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.24, ease: SMOOTH_EASE },
  },
};

const QUIZ_LIST_VARIANTS: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.05,
    },
  },
};

const QUIZ_OPTION_VARIANTS: Variants = {
  hidden: { opacity: 0, x: -8 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.24, ease: SMOOTH_EASE },
  },
};

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = () => setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isMobile;
}

export function PhotoModal({
  calendarId,
  day,
  availableDays,
  babyName,
  soundEffectsEnabled = true,
  confettiEnabled = true,
  commentsEnabled = true,
  canComment = true,
  currentUserId = null,
  currentGuestMemberId = null,
  guestDisplayName = null,
  onClose,
  onNavigateDay,
  theme,
}: PhotoModalProps) {
  const { notify } = useToast();
  const { language } = useI18n();
  const viewerCopy = getMobileCopy(language).viewer;
  const zoom = usePinchZoom();
  const prefersReducedMotion = useReducedMotion();
  const { effectiveReducedMotion } = useAccessibility();
  const skipMotion = Boolean(prefersReducedMotion || effectiveReducedMotion);
  const [fullscreen, setFullscreen] = useState(false);
  const isMobile = useIsMobileViewport();
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [selectedQuizOption, setSelectedQuizOption] = useState<string | null>(null);
  const [surpriseRevealed, setSurpriseRevealed] = useState(false);
  // Details panel: open state is per day so it collapses on every photo change; mounted lazily on first open.
  const [detailsOpenDay, setDetailsOpenDay] = useState<number | null>(null);
  const [detailsMountDay, setDetailsMountDay] = useState<number | null>(null);
  const detailsOpen = day != null && detailsOpenDay === day.day_number;
  const detailsMounted = day != null && detailsMountDay === day.day_number;
  const toggleDetails = () => {
    if (!day) return;
    if (detailsOpen) {
      setDetailsOpenDay(null);
    } else {
      setDetailsOpenDay(day.day_number);
      setDetailsMountDay(day.day_number);
    }
  };
  const [favorited, setFavorited] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useOverlayBack('photo-modal', Boolean(day), onClose);
  useOverlayBack('photo-fullscreen', Boolean(day && fullscreen), () => setFullscreen(false));

  useEffect(() => {
    if (!day) return;
    zoom.reset();
    setImgLoaded(false);
    setImgError(false);
    setFullscreen(false);
    setActivePhotoIndex(0);
    setSelectedQuizOption(null);
    setSurpriseRevealed(false);
    musicBox.playDoorChime(soundEffectsEnabled);

    if (skipMotion || !confettiEnabled) {
      setShowConfetti(false);
      return;
    }

    setShowConfetti(true);
    const ct = window.setTimeout(() => setShowConfetti(false), 1800);
    return () => window.clearTimeout(ct);
  }, [day?.day_number, soundEffectsEnabled, confettiEnabled, skipMotion, zoom.reset]);

  useEffect(() => {
    zoom.reset();
  }, [activePhotoIndex, zoom.reset]);

  useEffect(() => {
    if (!day) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (fullscreen) {
          setFullscreen(false);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowLeft') {
        const idx = availableDays.findIndex((d) => d.day_number === day.day_number);
        if (idx > 0) onNavigateDay(availableDays[idx - 1]);
      } else if (e.key === 'ArrowRight') {
        const idx = availableDays.findIndex((d) => d.day_number === day.day_number);
        if (idx >= 0 && idx < availableDays.length - 1) onNavigateDay(availableDays[idx + 1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [day, fullscreen, availableDays, onClose, onNavigateDay]);

  const extraImages = useMemo(() => {
    if (!day) return [];
    const list: Array<{
      url: string;
      thumbnailUrl?: string | null;
      variants?: SignedImageVariantsMap | null;
      imageWidth?: number | null;
      imageHeight?: number | null;
      title?: string;
    }> = [];
    if (day.photo_url || day.thumbnail_url) {
      list.push({
        url: day.photo_url || day.thumbnail_url || '',
        thumbnailUrl: day.thumbnail_url,
        variants: day.variants,
        imageWidth: day.image_width,
        imageHeight: day.image_height,
        title: day.photo_title || `Day ${day.day_number}`,
      });
    }
    for (const m of day.media_items || []) {
      if (m.media_kind === 'image' && m.signed_url) {
        list.push({
          url: m.signed_url,
          thumbnailUrl: m.thumbnail_url,
          variants: m.variants,
          imageWidth: m.image_width,
          imageHeight: m.image_height,
          title: m.title,
        });
      }
    }
    for (const blk of day.content_blocks || []) {
      if (blk.type === 'photo' && (blk.media_url || blk.url)) {
        list.push({ url: blk.media_url || blk.url || '', title: blk.title });
      }
    }
    return list;
  }, [day]);

  const resolvedTheme = theme || buildDefaultThemeConfig('elegant-christmas');
  const isDark = Boolean(resolvedTheme.custom_design_settings?.isDark);
  const typo = resolvedTheme.typography_settings;
  const tile = resolvedTheme.tile_settings;
  const titleFont = FONT_FAMILY_MAP[typo.titleFont];
  const surfaceBg = isDark ? '#10231C' : resolvedTheme.background_color || '#FAF8F3';
  const frameStyles = getPhotoFrameStyles(tile.photoFrameStyle, tile, typo.accentColor, isDark);
  const buttonRadius = getButtonRadiusPx(tile.buttonStyle);

  const currentIdx = day ? availableDays.findIndex((d) => d.day_number === day.day_number) : -1;
  const prevDay = currentIdx > 0 ? availableDays[currentIdx - 1] : null;
  const nextDay =
    currentIdx >= 0 && currentIdx < availableDays.length - 1 ? availableDays[currentIdx + 1] : null;

  const safeHref = day ? safeExternalUrl(day.external_link) : null;
  const activeExtraImg = activePhotoIndex > 0 ? extraImages[activePhotoIndex] : null;
  const viewTitle =
    (activeExtraImg && activeExtraImg.title ? activeExtraImg.title : day?.photo_title) ||
    `Day ${day?.day_number ?? ''}`;

  const isInteractiveTouchTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof Element)) return false;
    return Boolean(
      target.closest('input, textarea, select, button, a, audio, video, [data-no-swipe="true"]')
    );
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (zoom.isZoomed || e.touches.length > 1 || isInteractiveTouchTarget(e.target)) {
      touchStartRef.current = null;
      return;
    }
    const touch = e.touches[0];
    touchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (zoom.isZoomed || !touchStartRef.current) {
      touchStartRef.current = null;
      return;
    }
    const touch = e.changedTouches[0];
    if (!touch) {
      touchStartRef.current = null;
      return;
    }
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(deltaX) < 56 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.4) return;
    if (deltaX > 0 && prevDay) {
      onNavigateDay(prevDay);
    } else if (deltaX < 0 && nextDay) {
      onNavigateDay(nextDay);
    }
  };

  const handleToggleFav = async () => {
    if (!calendarId || !day) return;
    try {
      const res = await toggleFavorite({
        resource_type: 'calendar',
        resource_id: calendarId,
        entry_id: `day-${day.day_number}`,
        title_snapshot: day.photo_title || `Day ${day.day_number}`,
        subtitle_snapshot: day.caption || formatLongDate(day.scheduled_date),
        preview_url: day.thumbnail_url || day.photo_url,
      });
      setFavorited(res.favorited);
      notify(res.favorited ? 'Saved to Favorites.' : 'Removed from Favorites.', 'info');
    } catch {
      notify('Sign in to save favorites to your personal workspace.', 'info');
    }
  };

  return (
    <AnimatePresence>
      {day ? (
      <motion.div
        key="photo-modal-backdrop"
        initial={skipMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={skipMotion ? { opacity: 0 } : { opacity: 0 }}
        transition={{ duration: skipMotion ? 0.1 : 0.22 }}
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-6 [perspective:1200px]"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label={`Day ${day.day_number} Memory`}
      >
        {/* Fullscreen Lightbox View */}
        {fullscreen && (day.photo_url || day.thumbnail_url || day.variants || activeExtraImg) ? (
          <motion.div
            key="fullscreen-lightbox"
            initial={skipMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: skipMotion ? 0.1 : 0.22 }}
            className="fixed inset-0 z-60 h-[100dvh] w-screen bg-[#111111]/95 flex flex-col items-center justify-center p-4"
            onClick={(e) => {
              e.stopPropagation();
              setFullscreen(false);
            }}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <button
              type="button"
              onClick={() => setFullscreen(false)}
              aria-label="Exit fullscreen photo"
              className="absolute top-4 right-4 min-h-[48px] min-w-[48px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
            >
              <Minimize2 className="w-5 h-5" />
            </button>
            <motion.div
              initial={skipMotion ? false : { opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: skipMotion ? 0.1 : 0.28, ease: SMOOTH_EASE }}
              className="flex items-center justify-center"
            >
              {activeExtraImg ? (
                <ResponsivePicture
                  key={`modal-fs-extra-${activeExtraImg.url}`}
                  variants={activeExtraImg.variants}
                  photoUrl={activeExtraImg.url}
                  thumbnailUrl={activeExtraImg.thumbnailUrl}
                  imageWidth={activeExtraImg.imageWidth}
                  imageHeight={activeExtraImg.imageHeight}
                  context="fullscreen"
                  alt={activeExtraImg.title || `Day ${day.day_number} memory`}
                  className="flex items-center justify-center"
                  imgClassName="max-h-[82dvh] max-w-[94vw] object-contain rounded-lg shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <ResponsivePicture
                  key={`modal-fs-${day.day_number}`}
                  variants={day.variants}
                  photoUrl={day.photo_url}
                  thumbnailUrl={day.thumbnail_url}
                  imageWidth={day.image_width}
                  imageHeight={day.image_height}
                  context="fullscreen"
                  alt={day.photo_title || `Day ${day.day_number} baby memory`}
                  className="flex items-center justify-center"
                  imgClassName="max-h-[82dvh] max-w-[94vw] object-contain rounded-lg shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                />
              )}
            </motion.div>
            {(day.photo_title || day.caption) && (
              <motion.p
                initial={skipMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: skipMotion ? 0.1 : 0.28, delay: skipMotion ? 0 : 0.08, ease: SMOOTH_EASE }}
                className="mt-4 font-handwritten text-2xl text-white/90 text-center px-4"
              >
                {day.photo_title || day.caption}
              </motion.p>
            )}
          </motion.div>
        ) : isMobile ? (
          <motion.div
            key="mobile-viewer"
            data-testid="mobile-photo-viewer"
            initial={skipMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
            animate={skipMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={skipMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
            transition={skipMotion ? { duration: 0.14 } : { duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="fixed inset-0 z-50 flex flex-col h-[100dvh] w-full overflow-hidden"
            style={{
              backgroundColor: surfaceBg,
              color: typo.titleColor,
              paddingTop: 'env(safe-area-inset-top)',
              ['--app-surface' as string]: tile.cardBg,
              ['--app-background' as string]: surfaceBg,
              ['--app-text' as string]: typo.titleColor,
              ['--app-muted' as string]: typo.subtitleColor,
              ['--app-border' as string]: tile.borderColor,
              ['--app-primary' as string]: typo.accentColor,
            }}
          >
            {/* Compact Top Action Bar */}
            <div
              className="flex items-center justify-between px-3 py-1.5 border-b shrink-0 gap-2"
              style={{ backgroundColor: tile.cardBg, borderColor: tile.borderColor }}
            >
              <button
                type="button"
                onClick={onClose}
                aria-label={viewerCopy.closeViewer}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center shrink-0"
                style={{ color: typo.titleColor }}
              >
                <X className="w-5 h-5" />
              </button>

              <span
                className="text-xs font-medium tabular-nums truncate"
                style={{ color: typo.subtitleColor }}
              >
                Day {String(day.day_number).padStart(2, '0')}
                {currentIdx >= 0 && availableDays.length > 1
                  ? ` · ${currentIdx + 1} / ${availableDays.length}`
                  : ''}
              </span>

              <div className="flex items-center gap-0.5 shrink-0">
                {zoom.isZoomed && (
                  <button
                    type="button"
                    onClick={() => zoom.reset()}
                    className="min-h-[44px] px-2.5 rounded-xl text-[11px] font-medium whitespace-nowrap"
                    style={{ color: typo.accentColor }}
                  >
                    {viewerCopy.resetZoom}
                  </button>
                )}
                {calendarId && (
                  <button
                    type="button"
                    onClick={() => void handleToggleFav()}
                    aria-label={viewerCopy.favorite}
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center"
                    style={{ color: favorited ? '#E11D48' : typo.titleColor }}
                  >
                    <Heart className={`w-4 h-4 ${favorited ? 'fill-current' : ''}`} />
                  </button>
                )}
                {(day.photo_url || day.thumbnail_url || day.variants || activeExtraImg) && !imgError && (
                  <button
                    type="button"
                    onClick={() => setFullscreen(true)}
                    aria-label={viewerCopy.fullscreen}
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center"
                    style={{ color: typo.titleColor }}
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Immersive stage: the photo fills the space left after the header; the title overlays its bottom edge */}
            <motion.div
              key={`mobile-stage-${day.day_number}`}
              variants={MODAL_STAGGER_CONTAINER}
              initial={skipMotion ? false : 'hidden'}
              animate="visible"
              className="flex-1 min-h-0 flex flex-col"
            >
              {/* 1. Photo stage (uncropped object-contain, centred, pinch/double-tap zoom) */}
              <motion.div
                variants={MODAL_STAGGER_ITEM}
                data-testid="mobile-viewer-photo"
                className="relative flex-1 min-h-[32dvh] w-full bg-[#0d0c0b] flex items-center justify-center overflow-hidden"
                onTouchStart={zoom.handlers.onTouchStart}
                onTouchMove={zoom.handlers.onTouchMove}
                onTouchEnd={zoom.handlers.onTouchEnd}
                onDoubleClick={() => zoom.toggleDoubleTap()}
              >
                {(day.photo_url || day.thumbnail_url || day.variants || activeExtraImg) && !imgError ? (
                  <div style={zoom.transformStyle} className="h-full w-full flex items-center justify-center p-2">
                    {activeExtraImg ? (
                      <ResponsivePicture
                        key={`modal-mob-extra-${day.day_number}-${activeExtraImg.url}`}
                        variants={activeExtraImg.variants}
                        photoUrl={activeExtraImg.url}
                        thumbnailUrl={activeExtraImg.thumbnailUrl}
                        imageWidth={activeExtraImg.imageWidth}
                        imageHeight={activeExtraImg.imageHeight}
                        context="fullscreen"
                        alt={activeExtraImg.title || day.photo_title || `Day ${day.day_number} memory`}
                        className="flex items-center justify-center h-full w-full"
                        imgClassName="max-h-full max-w-full object-contain select-none"
                        onError={() => setImgError(true)}
                      />
                    ) : (
                      <ResponsivePicture
                        key={`modal-mob-${day.day_number}`}
                        variants={day.variants}
                        photoUrl={day.photo_url}
                        thumbnailUrl={day.thumbnail_url}
                        imageWidth={day.image_width}
                        imageHeight={day.image_height}
                        context="fullscreen"
                        alt={day.photo_title || `Day ${day.day_number} photograph`}
                        className="flex items-center justify-center h-full w-full"
                        imgClassName="max-h-full max-w-full object-contain select-none"
                        onError={() => setImgError(true)}
                      />
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center p-6 text-center text-white/70">
                    <ImageIcon className="w-8 h-8 mb-2 opacity-75" />
                    <p className="text-sm">{viewerCopy.noPhoto}</p>
                  </div>
                )}

                {!zoom.isZoomed && (day.photo_url || day.thumbnail_url || activeExtraImg) && !imgError && (
                  <span className="pointer-events-none absolute top-2 right-3 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] text-white/80">
                    {viewerCopy.zoomInHint}
                  </span>
                )}

                {/* 2. Photo title overlay at the bottom edge (never covers the header or footer) */}
                <motion.div
                  key={`mobile-overlay-${day.day_number}-${activePhotoIndex}`}
                  initial={skipMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: skipMotion ? 0.1 : 0.32, delay: skipMotion ? 0 : 0.08, ease: SMOOTH_EASE }}
                  data-testid="mobile-viewer-overlay"
                  className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pt-14 pb-3"
                  style={{
                    background:
                      'linear-gradient(to top, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.5) 60%, rgba(0,0,0,0) 100%)',
                  }}
                >
                  <h2
                    data-testid="mobile-viewer-title"
                    className="text-xl leading-snug font-medium break-words text-white"
                    style={{ fontFamily: titleFont, textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
                  >
                    {viewTitle}
                  </h2>
                  <p
                    data-testid="mobile-viewer-metadata"
                    className="mt-1 text-xs text-white/80 tabular-nums"
                    style={{ textShadow: '0 1px 4px rgba(0,0,0,0.55)' }}
                  >
                    {formatLocalizedDate(day.scheduled_date, language)}
                    <span aria-hidden="true"> · </span>
                    Day {String(day.day_number).padStart(2, '0')}
                  </p>
                </motion.div>
              </motion.div>

              {/* Extra photo thumbnails strip when multiple images exist */}
              {extraImages.length > 1 && (
                <motion.div
                  variants={THUMB_STAGGER_CONTAINER}
                  initial={skipMotion ? false : 'hidden'}
                  animate="visible"
                  data-no-swipe="true"
                  className="shrink-0 px-4 pt-2 flex items-center gap-2 overflow-x-auto"
                >
                  {extraImages.map((img, i) => (
                    <motion.button
                      key={`${day.day_number}-thumb-${i}`}
                      variants={THUMB_STAGGER_ITEM}
                      whileTap={skipMotion ? undefined : { scale: 0.94 }}
                      type="button"
                      onClick={() => {
                        setImgError(false);
                        setActivePhotoIndex(i);
                      }}
                      className="w-14 h-11 rounded-lg overflow-hidden border-2 shrink-0 transition-opacity"
                      style={{
                        borderColor: activePhotoIndex === i ? typo.accentColor : 'transparent',
                        opacity: activePhotoIndex === i ? 1 : 0.65,
                      }}
                    >
                      <img
                        src={img.url}
                        alt={img.title || `Photo ${i + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </motion.button>
                  ))}
                </motion.div>
              )}

              {/* 3. View Details toggle, directly under the photo */}
              <motion.div variants={MODAL_STAGGER_ITEM} className="shrink-0 px-4 py-2">
                <button
                  type="button"
                  aria-expanded={detailsOpen}
                  aria-controls="mobile-viewer-details"
                  onClick={toggleDetails}
                  className="w-full min-h-[44px] rounded-xl border flex items-center justify-center gap-2 text-sm font-medium transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2"
                  style={{
                    backgroundColor: tile.cardBg,
                    borderColor: tile.borderColor,
                    color: typo.accentColor,
                  }}
                >
                  <span>{detailsOpen ? viewerCopy.hideDetails : viewerCopy.viewDetails}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`w-4 h-4 transition-transform duration-300 ${detailsOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              </motion.div>

              {/* 4. Details panel: expands below the photo; collapsed by default; animates height only */}
              <div
                className="shrink-0 grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none"
                style={{ gridTemplateRows: detailsOpen ? '1fr' : '0fr' }}
                inert={!detailsOpen}
              >
                <div className="min-h-0 overflow-hidden">
                  <div
                    id="mobile-viewer-details"
                    role="region"
                    aria-label={viewerCopy.details}
                    data-no-swipe="true"
                    className="max-h-[50dvh] overflow-y-auto overscroll-contain px-4 pt-3 pb-5 pb-safe border-t"
                    style={{ borderColor: tile.borderColor }}
                  >
                    {detailsMounted && (
                      <motion.div
                        key={`mob-details-${day.day_number}`}
                        variants={DETAILS_STAGGER_CONTAINER}
                        initial={skipMotion ? false : 'hidden'}
                        animate={detailsOpen ? 'visible' : 'hidden'}
                        className="space-y-4"
                      >
                        {/* A. Photo information */}
                        <motion.div variants={DETAILS_STAGGER_ITEM} className="space-y-1.5">
                          <p
                            className="text-lg leading-snug font-medium break-words"
                            style={{ fontFamily: titleFont, color: typo.titleColor }}
                          >
                            {viewTitle}
                          </p>
                          <p className="text-xs tabular-nums" style={{ color: typo.subtitleColor }}>
                            {formatLocalizedDate(day.scheduled_date, language)}
                            <span aria-hidden="true"> · </span>
                            Day {String(day.day_number).padStart(2, '0')}
                            {babyName ? <span style={{ color: typo.accentColor }}>{` · ${babyName}`}</span> : null}
                          </p>
                          {day.caption && (
                            <p className="text-sm leading-relaxed break-words" style={{ color: typo.subtitleColor }}>
                              {day.caption}
                            </p>
                          )}
                        </motion.div>

                        {/* B/C/D. Reactions, comments, family notes (existing component, not duplicated) */}
                        {calendarId && commentsEnabled && (
                          <motion.div variants={DETAILS_STAGGER_ITEM}>
                            <CommentsReactionsPanel
                              key={`details-${day.day_number}`}
                              resourceType="calendar"
                              resourceId={calendarId}
                              entryId={`day-${day.day_number}`}
                              canComment={canComment}
                              currentUserId={currentUserId}
                              currentGuestMemberId={currentGuestMemberId}
                              guestDisplayName={guestDisplayName}
                              compact
                              showFamilyNotesSection
                            />
                          </motion.div>
                        )}

                        {/* Personalized Story / Audio / Video / Interactive Extras */}
                        {day.message && (
                          <motion.p
                            variants={DETAILS_STAGGER_ITEM}
                            className="text-base italic leading-relaxed break-words"
                            style={{ fontFamily: titleFont, color: typo.titleColor }}
                          >
                            &ldquo;{day.message}&rdquo;
                          </motion.p>
                        )}

                        {day.audio_url && (
                          <motion.div
                            variants={DETAILS_STAGGER_ITEM}
                            data-no-swipe="true"
                            className="rounded-2xl border p-3.5 space-y-2"
                            style={{ backgroundColor: tile.cardBg, borderColor: tile.borderColor }}
                          >
                            <p className="text-xs font-medium" style={{ color: typo.accentColor }}>
                              Voice Memory Recording
                            </p>
                            <audio controls src={day.audio_url} className="w-full h-10" />
                          </motion.div>
                        )}

                        {day.video_url && (
                          <motion.div
                            variants={DETAILS_STAGGER_ITEM}
                            data-no-swipe="true"
                            className="rounded-2xl border p-3.5 space-y-2"
                            style={{ backgroundColor: tile.cardBg, borderColor: tile.borderColor }}
                          >
                            <p className="text-xs font-medium" style={{ color: typo.accentColor }}>
                              Video Memory Clip
                            </p>
                            <video
                              controls
                              playsInline
                              preload="metadata"
                              src={day.video_url}
                              className="w-full max-h-72 rounded-xl bg-black"
                            />
                          </motion.div>
                        )}

                        {day.activity_prompt && (
                          <motion.div
                            variants={DETAILS_STAGGER_ITEM}
                            className="rounded-2xl border p-3.5 space-y-1"
                            style={{ backgroundColor: tile.cardBg, borderColor: tile.borderColor }}
                          >
                            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: typo.accentColor }}>
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Today&apos;s Family Activity</span>
                            </div>
                            <p className="text-sm leading-relaxed" style={{ color: typo.titleColor }}>
                              {day.activity_prompt}
                            </p>
                          </motion.div>
                        )}

                        {day.quiz_question && (
                          <motion.div
                            variants={DETAILS_STAGGER_ITEM}
                            className="rounded-2xl border p-3.5 space-y-2.5"
                            style={{ backgroundColor: tile.cardBg, borderColor: tile.borderColor }}
                          >
                            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: typo.accentColor }}>
                              <HelpCircle className="w-3.5 h-3.5" />
                              <span>Family Question</span>
                            </div>
                            <p className="text-sm font-medium" style={{ color: typo.titleColor }}>
                              {day.quiz_question}
                            </p>
                            {day.quiz_options && day.quiz_options.length > 0 && (
                              <motion.div
                                variants={QUIZ_LIST_VARIANTS}
                                className="grid grid-cols-1 gap-2"
                              >
                                {day.quiz_options.map((opt) => {
                                  const chosen = selectedQuizOption === opt;
                                  const isCorrect =
                                    day.quiz_answer &&
                                    opt.trim().toLowerCase() === day.quiz_answer.trim().toLowerCase();
                                  return (
                                    <motion.button
                                      key={opt}
                                      variants={QUIZ_OPTION_VARIANTS}
                                      whileTap={skipMotion ? undefined : { scale: 0.985 }}
                                      type="button"
                                      onClick={() => setSelectedQuizOption(opt)}
                                      className="min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium text-left transition-colors"
                                      style={{
                                        borderColor: chosen ? typo.accentColor : tile.borderColor,
                                        backgroundColor: chosen ? surfaceBg : tile.cardBg,
                                        color: typo.titleColor,
                                      }}
                                    >
                                      <span>{opt}</span>
                                      {chosen && day.quiz_answer && (
                                        <span
                                          className="ml-2 text-[11px]"
                                          style={{ color: isCorrect ? '#15803D' : typo.subtitleColor }}
                                        >
                                          {isCorrect ? '✓ Exact match!' : `· Answer: ${day.quiz_answer}`}
                                        </span>
                                      )}
                                    </motion.button>
                                  );
                                })}
                              </motion.div>
                            )}
                            {(!day.quiz_options || day.quiz_options.length === 0) && day.quiz_answer && (
                              <p className="text-xs italic" style={{ color: typo.subtitleColor }}>
                                Answer: {day.quiz_answer}
                              </p>
                            )}
                          </motion.div>
                        )}

                        {day.surprise_note && (
                          <motion.div
                            variants={DETAILS_STAGGER_ITEM}
                            className="rounded-2xl border p-3.5 space-y-2"
                            style={{ backgroundColor: tile.cardBg, borderColor: tile.borderColor }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: typo.accentColor }}>
                                <Gift className="w-3.5 h-3.5" />
                                <span>Surprise Note</span>
                              </div>
                              {!surpriseRevealed && (
                                <button
                                  type="button"
                                  onClick={() => setSurpriseRevealed(true)}
                                  className="min-h-[44px] px-2 text-xs font-medium underline shrink-0"
                                  style={{ color: typo.accentColor }}
                                >
                                  Tap to Unwrap
                                </button>
                              )}
                            </div>
                            <AnimatePresence mode="wait">
                              {surpriseRevealed ? (
                                <motion.p
                                  key="mob-surprise-open"
                                  initial={skipMotion ? false : { opacity: 0, y: 6, scale: 0.98 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  transition={{ duration: skipMotion ? 0.1 : 0.28, ease: SMOOTH_EASE }}
                                  className="text-sm leading-relaxed"
                                  style={{ color: typo.titleColor }}
                                >
                                  {day.surprise_note}
                                </motion.p>
                              ) : (
                                <motion.p
                                  key="mob-surprise-closed"
                                  exit={{ opacity: 0 }}
                                  className="text-xs"
                                  style={{ color: typo.subtitleColor }}
                                >
                                  A hidden note is tucked inside this door.
                                </motion.p>
                              )}
                            </AnimatePresence>
                          </motion.div>
                        )}

                        {safeHref && (
                          <motion.div variants={DETAILS_STAGGER_ITEM}>
                            <a
                              href={safeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border text-xs font-medium"
                              style={{
                                borderColor: tile.borderColor,
                                backgroundColor: tile.cardBg,
                                color: typo.accentColor,
                              }}
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Open Keepsake Link</span>
                            </a>
                          </motion.div>
                        )}

                        {day.content_blocks &&
                          day.content_blocks.filter((b) => b.type !== 'photo').length > 0 && (
                            <motion.div variants={DETAILS_STAGGER_ITEM} className="space-y-2.5">
                              {day.content_blocks
                                .filter((b) => b.type !== 'photo')
                                .map((blk) => (
                                  <motion.div
                                    key={blk.id}
                                    variants={DETAILS_STAGGER_ITEM}
                                    className="rounded-xl border p-3.5 space-y-1"
                                    style={{ backgroundColor: tile.cardBg, borderColor: tile.borderColor }}
                                  >
                                    {blk.title && (
                                      <p className="text-xs font-semibold" style={{ color: typo.accentColor }}>
                                        {blk.title}
                                      </p>
                                    )}
                                    {blk.body && (
                                      <p className="text-sm leading-relaxed break-words" style={{ color: typo.titleColor }}>
                                        {blk.body}
                                      </p>
                                    )}
                                    {blk.url && safeExternalUrl(blk.url) && (
                                      <a
                                        href={safeExternalUrl(blk.url) || '#'}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-xs underline"
                                        style={{ color: typo.accentColor }}
                                      >
                                        <ExternalLink className="w-3 h-3" />
                                        <span>Visit link</span>
                                      </a>
                                    )}
                                  </motion.div>
                                ))}
                            </motion.div>
                          )}
                      </motion.div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Compact Thumb-Zone Prev/Next Navigation Footer */}
            <div
              className="flex items-center justify-between gap-2 px-3 py-2 border-t shrink-0 pb-safe"
              style={{ backgroundColor: surfaceBg, borderColor: tile.borderColor }}
            >
              <button
                type="button"
                disabled={!prevDay}
                onClick={() => prevDay && onNavigateDay(prevDay)}
                className="min-h-[44px] max-w-[42%] px-3 min-[380px]:px-3.5 py-2 rounded-xl border text-xs font-medium flex items-center gap-1 disabled:opacity-40 min-w-0"
                style={{
                  backgroundColor: tile.cardBg,
                  borderColor: tile.borderColor,
                  color: typo.titleColor,
                }}
              >
                <ChevronLeft className="w-4 h-4 shrink-0" />
                <span className="truncate">{prevDay ? `Day ${prevDay.day_number}` : viewerCopy.previousMemory}</span>
              </button>

              <span className="text-xs tabular-nums shrink-0" style={{ color: typo.subtitleColor }}>
                {currentIdx >= 0 ? `${currentIdx + 1} / ${availableDays.length}` : ''}
              </span>

              <button
                type="button"
                disabled={!nextDay}
                onClick={() => nextDay && onNavigateDay(nextDay)}
                className="min-h-[44px] max-w-[42%] px-3 min-[380px]:px-3.5 py-2 rounded-xl border text-xs font-medium flex items-center gap-1 disabled:opacity-40 min-w-0"
                style={{
                  backgroundColor: tile.cardBg,
                  borderColor: tile.borderColor,
                  color: typo.titleColor,
                }}
              >
                <span className="truncate">{nextDay ? `Day ${nextDay.day_number}` : viewerCopy.nextMemory}</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="desktop-viewer"
            initial={
              skipMotion
                ? false
                : { opacity: 0, y: 18, scale: 0.93, rotateY: -14 }
            }
            animate={
              skipMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scale: 1, rotateY: 0 }
            }
            exit={
              skipMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 12, scale: 0.96 }
            }
            transition={
              skipMotion
                ? { duration: 0.14 }
                : { duration: 0.36, ease: SMOOTH_EASE }
            }
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative w-full max-w-2xl max-h-[92dvh] flex flex-col border-t sm:border rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden"
            style={{ backgroundColor: surfaceBg, borderColor: tile.borderColor }}
          >
            {/* Celebratory Confetti Overlay */}
            {showConfetti && (
              <div className="pointer-events-none absolute inset-x-0 top-0 h-56 z-40 overflow-hidden">
                {CONFETTI_SPECS.map((c) => (
                  <motion.span
                    key={c.id}
                    initial={{ y: -12, x: 0, opacity: 1, rotate: 0 }}
                    animate={{ y: 220, x: c.xShift, opacity: 0, rotate: c.rotate }}
                    transition={{ duration: 1.4, delay: Number.parseFloat(c.delay), ease: 'easeOut' }}
                    className="absolute top-0 w-2 h-2.5 rounded-xs"
                    style={{
                      left: c.left,
                      backgroundColor:
                        c.id % 3 === 0
                          ? typo.accentColor
                          : c.id % 3 === 1
                          ? '#EAB308'
                          : '#10B981',
                    }}
                  />
                ))}
              </div>
            )}

            {/* Mobile Sheet Grab Indicator */}
            <div
              className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0"
              style={{ backgroundColor: tile.cardBg }}
            >
              <span
                className="w-10 h-1 rounded-full"
                style={{ backgroundColor: tile.borderColor }}
                aria-hidden="true"
              />
            </div>

            {/* Sticky Modal Header */}
            <div
              className="flex items-center justify-between px-4 sm:px-7 py-3 sm:py-4 border-b shrink-0"
              style={{ backgroundColor: tile.cardBg, borderColor: tile.borderColor }}
            >
              <div className="flex items-center gap-2 text-xs sm:text-sm" style={{ color: typo.subtitleColor }}>
                <span className="font-medium tabular-nums" style={{ color: typo.accentColor }}>
                  Day {String(day.day_number).padStart(2, '0')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatLongDate(day.scheduled_date)}</span>
              </div>

              <div className="flex items-center gap-1">
                {calendarId && (
                  <button
                    type="button"
                    onClick={() => void handleToggleFav()}
                    aria-label="Favorite this day"
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-colors"
                    style={{ color: favorited ? '#E11D48' : typo.titleColor }}
                  >
                    <Heart className={`w-4 h-4 ${favorited ? 'fill-current' : ''}`} />
                  </button>
                )}
                {(day.photo_url || activeExtraImg) && !imgError && (
                  <button
                    type="button"
                    onClick={() => setFullscreen(true)}
                    aria-label="View photo in fullscreen"
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-colors"
                    style={{ color: typo.titleColor }}
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close memory modal"
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-colors"
                  style={{ color: typo.titleColor }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Framed Photo, Multi-Media & Interactive Body with Staggered Reveal */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-8">
              <motion.div
                key={`desktop-body-${day.day_number}`}
                variants={MODAL_STAGGER_CONTAINER}
                initial={skipMotion ? false : 'hidden'}
                animate="visible"
                className="space-y-6"
              >
                <motion.div
                  variants={MODAL_STAGGER_ITEM}
                  style={{
                    ...frameStyles.containerStyle,
                    boxShadow:
                      frameStyles.containerStyle.boxShadow ||
                      '0 14px 34px -16px rgba(0, 0, 0, 0.25)',
                  }}
                >
                  <div
                    className="relative w-full h-[min(58dvh,520px)] sm:h-[min(64vh,600px)] overflow-hidden"
                    style={{
                      borderRadius: frameStyles.imageRadius,
                      backgroundColor: tile.lockedBg,
                    }}
                  >
                    {activeExtraImg ? (
                      <ResponsivePicture
                        key={`modal-std-extra-${activeExtraImg.url}`}
                        variants={activeExtraImg.variants}
                        photoUrl={activeExtraImg.url}
                        thumbnailUrl={activeExtraImg.thumbnailUrl}
                        imageWidth={activeExtraImg.imageWidth}
                        imageHeight={activeExtraImg.imageHeight}
                        context="modal"
                        alt={activeExtraImg.title || `Day ${day.day_number}`}
                        className="block w-full h-full"
                        imgClassName="w-full h-full object-contain cursor-zoom-in"
                        onClick={() => setFullscreen(true)}
                      />
                    ) : (day.photo_url || day.thumbnail_url || day.variants) && !imgError ? (
                      <>
                        {!imgLoaded && (
                          <div
                            className="absolute inset-0 animate-pulse opacity-60"
                            style={{ backgroundColor: tile.lockedBg }}
                          />
                        )}
                        <ResponsivePicture
                          key={`modal-std-${day.day_number}`}
                          variants={day.variants}
                          photoUrl={day.photo_url}
                          thumbnailUrl={day.thumbnail_url}
                          imageWidth={day.image_width}
                          imageHeight={day.image_height}
                          context="modal"
                          alt={day.photo_title || `Day ${day.day_number} photograph`}
                          className="block w-full h-full"
                          imgClassName={`w-full h-full object-contain cursor-zoom-in transition-opacity duration-300 ${
                            imgLoaded ? 'opacity-100' : 'opacity-0'
                          }`}
                          onLoad={() => setImgLoaded(true)}
                          onError={() => setImgError(true)}
                          onClick={() => setFullscreen(true)}
                        />
                      </>
                    ) : (
                      <div
                        className="w-full h-full flex flex-col items-center justify-center p-6 text-center"
                        style={{ color: typo.subtitleColor }}
                      >
                        <ImageIcon className="w-8 h-8 mb-2" style={{ color: typo.accentColor }} />
                        <p className="text-sm">Photograph unavailable</p>
                      </div>
                    )}
                  </div>

                  {/* Extra photo thumbnails switcher when multiple photos attached */}
                  {extraImages.length > 1 && (
                    <motion.div
                      variants={THUMB_STAGGER_CONTAINER}
                      initial={skipMotion ? false : 'hidden'}
                      animate="visible"
                      className="mt-3 flex items-center gap-2 overflow-x-auto pb-1"
                    >
                      {extraImages.map((img, i) => (
                        <motion.button
                          key={i}
                          variants={THUMB_STAGGER_ITEM}
                          whileHover={skipMotion ? undefined : { scale: 1.04 }}
                          whileTap={skipMotion ? undefined : { scale: 0.95 }}
                          type="button"
                          onClick={() => setActivePhotoIndex(i)}
                          className="w-14 h-11 rounded-lg overflow-hidden border-2 shrink-0 transition-opacity"
                          style={{
                            borderColor: activePhotoIndex === i ? typo.accentColor : 'transparent',
                            opacity: activePhotoIndex === i ? 1 : 0.65,
                          }}
                        >
                          <img
                            src={img.url}
                            alt={img.title || `Photo ${i + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </motion.button>
                      ))}
                    </motion.div>
                  )}

                  {/* Handwritten Footnote */}
                  <motion.div
                    variants={MODAL_STAGGER_ITEM}
                    className="mt-3.5 sm:mt-5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-0.5 sm:gap-2 px-1"
                  >
                    <p
                      className="font-handwritten text-2xl sm:text-3xl"
                      style={{ color: typo.titleColor }}
                    >
                      {day.photo_title || `Moment ${day.day_number}`}
                    </p>
                    <p className="font-handwritten text-lg" style={{ color: typo.accentColor }}>
                      {day.caption || (babyName ? `${babyName}'s 1st Christmas` : 'December keepsake')}
                    </p>
                  </motion.div>
                </motion.div>

                {/* Personalized Message */}
                {day.message && (
                  <motion.div variants={MODAL_STAGGER_ITEM} className="text-center max-w-lg mx-auto px-1">
                    <p
                      className="text-xl sm:text-2xl italic leading-relaxed"
                      style={{ fontFamily: titleFont, color: typo.titleColor }}
                    >
                      &ldquo;{day.message}&rdquo;
                    </p>
                  </motion.div>
                )}

                {/* Voice Memory Player */}
                {day.audio_url && (
                  <motion.div
                    variants={MODAL_STAGGER_ITEM}
                    className="rounded-2xl border p-4 space-y-2"
                    style={{ backgroundColor: tile.cardBg, borderColor: tile.borderColor }}
                  >
                    <p className="text-xs font-medium" style={{ color: typo.accentColor }}>
                      Voice Memory Recording
                    </p>
                    <audio controls src={day.audio_url} className="w-full h-10" />
                  </motion.div>
                )}

                {/* Video Memory Player */}
                {day.video_url && (
                  <motion.div
                    variants={MODAL_STAGGER_ITEM}
                    className="rounded-2xl border p-4 space-y-2"
                    style={{ backgroundColor: tile.cardBg, borderColor: tile.borderColor }}
                  >
                    <p className="text-xs font-medium" style={{ color: typo.accentColor }}>
                      Video Memory Clip
                    </p>
                    <video
                      controls
                      playsInline
                      preload="metadata"
                      src={day.video_url}
                      className="w-full max-h-80 rounded-xl bg-black"
                    />
                  </motion.div>
                )}

                {/* Family Activity Prompt */}
                {day.activity_prompt && (
                  <motion.div
                    variants={MODAL_STAGGER_ITEM}
                    className="rounded-2xl border p-4 space-y-1.5"
                    style={{ backgroundColor: tile.cardBg, borderColor: tile.borderColor }}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: typo.accentColor }}>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Today&apos;s Family Activity</span>
                    </div>
                    <p className="text-sm leading-relaxed" style={{ color: typo.titleColor }}>
                      {day.activity_prompt}
                    </p>
                  </motion.div>
                )}

                {/* Interactive Quiz */}
                {day.quiz_question && (
                  <motion.div
                    variants={MODAL_STAGGER_ITEM}
                    className="rounded-2xl border p-4 space-y-3"
                    style={{ backgroundColor: tile.cardBg, borderColor: tile.borderColor }}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: typo.accentColor }}>
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>Family Question</span>
                    </div>
                    <p className="text-sm font-medium" style={{ color: typo.titleColor }}>
                      {day.quiz_question}
                    </p>
                    {day.quiz_options && day.quiz_options.length > 0 && (
                      <motion.div
                        variants={QUIZ_LIST_VARIANTS}
                        className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                      >
                        {day.quiz_options.map((opt) => {
                          const chosen = selectedQuizOption === opt;
                          const isCorrect =
                            day.quiz_answer &&
                            opt.trim().toLowerCase() === day.quiz_answer.trim().toLowerCase();
                          return (
                            <motion.button
                              key={opt}
                              variants={QUIZ_OPTION_VARIANTS}
                              whileTap={skipMotion ? undefined : { scale: 0.985 }}
                              type="button"
                              onClick={() => setSelectedQuizOption(opt)}
                              className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium text-left transition-colors"
                              style={{
                                borderColor: chosen ? typo.accentColor : tile.borderColor,
                                backgroundColor: chosen ? surfaceBg : tile.cardBg,
                                color: typo.titleColor,
                              }}
                            >
                              <span>{opt}</span>
                              {chosen && day.quiz_answer && (
                                <span
                                  className="ml-2 text-[11px]"
                                  style={{ color: isCorrect ? '#15803D' : typo.subtitleColor }}
                                >
                                  {isCorrect ? '✓ Exact match!' : `· Answer: ${day.quiz_answer}`}
                                </span>
                              )}
                            </motion.button>
                          );
                        })}
                      </motion.div>
                    )}
                    {(!day.quiz_options || day.quiz_options.length === 0) && day.quiz_answer && (
                      <p className="text-xs italic" style={{ color: typo.subtitleColor }}>
                        Answer: {day.quiz_answer}
                      </p>
                    )}
                  </motion.div>
                )}

                {/* Tap-to-Reveal Surprise Note */}
                {day.surprise_note && (
                  <motion.div
                    variants={MODAL_STAGGER_ITEM}
                    className="rounded-2xl border p-4 space-y-2"
                    style={{ backgroundColor: tile.cardBg, borderColor: tile.borderColor }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: typo.accentColor }}>
                        <Gift className="w-3.5 h-3.5" />
                        <span>Surprise Note</span>
                      </div>
                      {!surpriseRevealed && (
                        <button
                          type="button"
                          onClick={() => setSurpriseRevealed(true)}
                          className="min-h-[44px] sm:min-h-0 px-2 sm:px-0 text-xs font-medium underline shrink-0"
                          style={{ color: typo.accentColor }}
                        >
                          Tap to Unwrap
                        </button>
                      )}
                    </div>
                    <AnimatePresence mode="wait">
                      {surpriseRevealed ? (
                        <motion.p
                          key="std-surprise-open"
                          initial={skipMotion ? false : { opacity: 0, y: 6, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ duration: skipMotion ? 0.1 : 0.28, ease: SMOOTH_EASE }}
                          className="text-sm leading-relaxed"
                          style={{ color: typo.titleColor }}
                        >
                          {day.surprise_note}
                        </motion.p>
                      ) : (
                        <motion.p
                          key="std-surprise-closed"
                          exit={{ opacity: 0 }}
                          className="text-xs"
                          style={{ color: typo.subtitleColor }}
                        >
                          A hidden note is tucked inside this door.
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}

                {/* Safe External Link */}
                {safeHref && (
                  <motion.div variants={MODAL_STAGGER_ITEM}>
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border text-xs font-medium"
                      style={{
                        borderColor: tile.borderColor,
                        backgroundColor: tile.cardBg,
                        color: typo.accentColor,
                      }}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Keepsake Link</span>
                    </a>
                  </motion.div>
                )}

                {/* Additional Modular Content Blocks */}
                {day.content_blocks &&
                  day.content_blocks.filter((b) => b.type !== 'photo').length > 0 && (
                    <motion.div variants={MODAL_STAGGER_ITEM} className="space-y-2.5">
                      {day.content_blocks
                        .filter((b) => b.type !== 'photo')
                        .map((blk) => (
                          <motion.div
                            key={blk.id}
                            variants={MODAL_STAGGER_ITEM}
                            className="rounded-xl border p-3.5 space-y-1"
                            style={{ backgroundColor: tile.cardBg, borderColor: tile.borderColor }}
                          >
                            {blk.title && (
                              <p className="text-xs font-semibold" style={{ color: typo.accentColor }}>
                                {blk.title}
                              </p>
                            )}
                            {blk.body && (
                              <p className="text-sm leading-relaxed" style={{ color: typo.titleColor }}>
                                {blk.body}
                              </p>
                            )}
                            {blk.url && safeExternalUrl(blk.url) && (
                              <a
                                href={safeExternalUrl(blk.url) || '#'}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs underline"
                                style={{ color: typo.accentColor }}
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Visit link</span>
                              </a>
                            )}
                          </motion.div>
                        ))}
                    </motion.div>
                  )}

                {/* Family Comments & Reactions */}
                {calendarId && commentsEnabled && (
                  <motion.div variants={MODAL_STAGGER_ITEM}>
                    <CommentsReactionsPanel
                      resourceType="calendar"
                      resourceId={calendarId}
                      entryId={`day-${day.day_number}`}
                      canComment={canComment}
                      currentUserId={currentUserId}
                      currentGuestMemberId={currentGuestMemberId}
                      guestDisplayName={guestDisplayName}
                      compact
                    />
                  </motion.div>
                )}
              </motion.div>
            </div>

            {/* Sticky Thumb-Zone Footer Navigation */}
            <div
              className="px-4 sm:px-8 py-3.5 border-t flex items-center justify-between gap-3 shrink-0 pb-safe sm:pb-4"
              style={{ backgroundColor: surfaceBg, borderColor: tile.borderColor }}
            >
              <button
                type="button"
                disabled={!prevDay}
                onClick={() => prevDay && onNavigateDay(prevDay)}
                className="min-h-[46px] px-4 py-2 text-sm font-medium flex items-center gap-1.5 border disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
                style={{
                  borderRadius: buttonRadius,
                  backgroundColor: tile.cardBg,
                  borderColor: tile.borderColor,
                  color: typo.titleColor,
                }}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{prevDay ? `Day ${prevDay.day_number}` : 'Prev'}</span>
              </button>

              <span className="text-xs tabular-nums text-center" style={{ color: typo.subtitleColor }}>
                {currentIdx >= 0 ? `${currentIdx + 1} / ${availableDays.length}` : ''}
              </span>

              <button
                type="button"
                disabled={!nextDay}
                onClick={() => nextDay && onNavigateDay(nextDay)}
                className="min-h-[46px] px-4 py-2 text-sm font-medium flex items-center gap-1.5 border disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
                style={{
                  borderRadius: buttonRadius,
                  backgroundColor: tile.cardBg,
                  borderColor: tile.borderColor,
                  color: typo.titleColor,
                }}
              >
                <span>{nextDay ? `Day ${nextDay.day_number}` : 'Next'}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

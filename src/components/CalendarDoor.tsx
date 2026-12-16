import { Lock, Check } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type {
  CalendarThemeConfig,
  DecorativeAccentStyle,
  PublicCalendarDay,
} from '../types/calendar';
import { FONT_FAMILY_MAP, getHoverShadowStyle, getRadiusPx, getShadowStyle } from '../lib/themes';
import { useAccessibility } from '../lib/accessibility';
import { useCanHover } from '../lib/motion';
import { ResponsivePicture } from './ResponsivePicture';

interface CalendarDoorProps {
  day: PublicCalendarDay;
  isOpenedLocally: boolean;
  isFlipping?: boolean;
  onSelect: (day: PublicCalendarDay) => void;
  theme?: CalendarThemeConfig;
}

function DoorMotif({
  dayNumber,
  active,
  accentStyle = 'classic',
  accentColor = '#C4A477',
  mutedColor = 'rgba(169, 139, 104, 0.45)',
}: {
  dayNumber: number;
  active: boolean;
  accentStyle?: DecorativeAccentStyle;
  accentColor?: string;
  mutedColor?: string;
}) {
  if (accentStyle === 'minimal') {
    return (
      <span
        aria-hidden="true"
        className="inline-block w-2 h-2 rounded-full"
        style={{ backgroundColor: active ? accentColor : mutedColor }}
      />
    );
  }

  const color = active ? accentColor : mutedColor;
  const variant = dayNumber % 4;

  if (accentStyle === 'celestial' || variant === 0) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ color }} aria-hidden="true">
        <path
          d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (accentStyle === 'snowflake' || variant === 2) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ color }} aria-hidden="true">
        <path
          d="M12 3V21M4.2 7.5L19.8 16.5M19.8 7.5L4.2 16.5"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (accentStyle === 'botanical' || accentStyle === 'autumn') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ color }} aria-hidden="true">
        <path
          d="M12 20V6M12 10C9 7 6 7.5 6 10.5C6 13.5 9 13 12 10ZM12 14C15 11 18 11.5 18 14.5C18 17.5 15 17 12 14Z"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (accentStyle === 'floral') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ color }} aria-hidden="true">
        <circle cx="12" cy="12" r="2.2" stroke="currentColor" strokeWidth="1.35" />
        <path
          d="M12 5a2.5 2.5 0 012.2 3.8M17.5 8.5a2.5 2.5 0 01-1.2 4.1M15.5 16.8a2.5 2.5 0 01-3.5-.1M8.5 16.8a2.5 2.5 0 01-1.1-3.9M6.5 8.5a2.5 2.5 0 013.3-1"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (accentStyle === 'hearts') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ color }} aria-hidden="true">
        <path
          d="M12 19.5s-6.5-4.3-6.5-9A3.7 3.7 0 0112 8.2a3.7 3.7 0 016.5 2.3c0 4.7-6.5 9-6.5 9z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (accentStyle === 'confetti') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ color }} aria-hidden="true">
        <path
          d="M6 18l3.5-9.5L15.5 14.5L6 18zM14 5.5l1.5 2M18.5 9l1.5-.8M11 4.5v2"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (accentStyle === 'coastal') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ color }} aria-hidden="true">
        <circle cx="12" cy="9" r="3" stroke="currentColor" strokeWidth="1.35" />
        <path
          d="M4 16.5c2.2-1.4 4.2-1.4 6 0s3.8 1.4 6 0 2.8-1 4 0"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (accentStyle === 'vintage' || accentStyle === 'academic') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ color }} aria-hidden="true">
        <rect x="5" y="5" width="14" height="14" rx="2" stroke="currentColor" strokeWidth="1.35" />
        <path d="M8.5 12h7M12 8.5v7" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (accentStyle === 'pets') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ color }} aria-hidden="true">
        <ellipse cx="12" cy="14.8" rx="3.8" ry="3" stroke="currentColor" strokeWidth="1.35" />
        <circle cx="8" cy="10" r="1.2" fill="currentColor" />
        <circle cx="10.8" cy="8" r="1.2" fill="currentColor" />
        <circle cx="13.6" cy="8" r="1.2" fill="currentColor" />
        <circle cx="16.2" cy="10" r="1.2" fill="currentColor" />
      </svg>
    );
  }

  if (accentStyle === 'travel') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ color }} aria-hidden="true">
        <circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="1.35" />
        <path d="M5 12h14M12 5a9.5 9.5 0 010 14M12 5a9.5 9.5 0 000 14" stroke="currentColor" strokeWidth="1.1" />
      </svg>
    );
  }

  if (accentStyle === 'playful' || variant === 3) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ color }} aria-hidden="true">
        <path
          d="M12 12C9 8.5 5 8 5 11C5 14 9 13.5 12 12ZM12 12C15 8.5 19 8 19 11C19 14 15 13.5 12 12ZM12 12L9 19M12 12L15 19"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style={{ color }} aria-hidden="true">
      <circle cx="12" cy="14" r="6.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10 7.5H14M12 3V7.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function formatShortDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[monthIdx] || 'Dec'} ${day}`;
}

export function CalendarDoor({
  day,
  isOpenedLocally,
  isFlipping = false,
  onSelect,
  theme,
}: CalendarDoorProps) {
  const prefersReducedMotion = useReducedMotion();
  const { effectiveReducedMotion } = useAccessibility();
  const canHover = useCanHover();
  const skipMotion = Boolean(prefersReducedMotion || effectiveReducedMotion);
  const isLockedFuture = !day.is_unlocked;
  const isToday = day.is_today;
  const isAvailable = day.is_available;

  const tile = theme?.tile_settings;
  const typography = theme?.typography_settings;
  const design = theme?.custom_design_settings;
  const isDark = Boolean(design?.isDark);

  const accentColor = typography?.accentColor || '#C4A477';
  const subtitleColor = typography?.subtitleColor || '#7B7065';
  const titleFont = FONT_FAMILY_MAP[typography?.titleFont || 'cormorant'];
  const numberFont = FONT_FAMILY_MAP[typography?.numberFont || 'cormorant'];
  const radius = getRadiusPx(tile?.radius || 'lg');
  const borderWidth = tile?.borderWidth ?? 1;
  const cardBg = tile?.cardBg || '#FFFFFF';
  const lockedBg = tile?.lockedBg || '#EFE7DB';
  const borderColor = tile?.borderColor || '#E8DED0';
  const numberColor = tile?.numberColor || '#51483F';
  const lockedNumberColor = tile?.lockedNumberColor || '#8B7F73';
  const shadow = getShadowStyle(tile?.shadow || 'soft', isDark);
  const hoverShadow = getHoverShadowStyle(tile?.shadow || 'soft', isDark);

  const hasVerticalRibbon = day.day_number % 2 === 1;
  const showHairline = design?.decorativeAccents !== 'minimal';
  const hasPreviewImage = Boolean(day.thumbnail_url || day.photo_url || day.variants);

  return (
    <button
      type="button"
      onClick={() => onSelect(day)}
      aria-disabled={isLockedFuture}
      aria-label={
        isLockedFuture
          ? `Day ${day.day_number}, opens on ${formatShortDate(day.scheduled_date)}`
          : isAvailable
          ? `Open Day ${day.day_number} memory`
          : `Day ${day.day_number}, waiting for today's surprise`
      }
      className={`group relative block w-full min-h-[108px] sm:min-h-[148px] text-left touch-manipulation [perspective:1100px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
        isLockedFuture
          ? 'cursor-not-allowed opacity-85'
          : 'cursor-pointer'
      }`}
      style={{
        borderRadius: radius,
        ['--tw-ring-color' as string]: accentColor,
      }}
    >
      <motion.div
        initial={false}
        animate={
          skipMotion
            ? { rotateY: 0, scale: 1, y: 0 }
            : isFlipping
            ? { rotateY: 180, scale: 1.03, y: -4 }
            : { rotateY: 0, scale: 1, y: 0 }
        }
        whileHover={
          !skipMotion && canHover && !isLockedFuture && !isFlipping
            ? { y: -4, scale: 1.035, rotateY: -5 }
            : undefined
        }
        whileTap={
          !skipMotion && !isLockedFuture && !isFlipping
            ? { scale: 0.97 }
            : undefined
        }
        transition={{
          duration: skipMotion ? 0 : isFlipping ? 0.52 : 0.18,
          ease: isFlipping ? [0.22, 1, 0.36, 1] : [0.16, 1, 0.3, 1],
        }}
        className="relative w-full h-full min-h-[108px] sm:min-h-[148px]"
        style={{
          transformStyle: 'preserve-3d',
          willChange: skipMotion ? undefined : 'transform',
        }}
      >
        {/* Front Face: Numbered Advent Door Cover */}
        <div
          className={`relative w-full h-full min-h-[108px] sm:min-h-[148px] flex flex-col justify-between p-3 sm:p-4 overflow-hidden calendar-door-face ${
            !isLockedFuture && !skipMotion ? 'calendar-door-face--interactive' : ''
          } ${!isLockedFuture && isToday && isAvailable ? 'today-door-glow' : ''}`}
          style={{
            borderRadius: radius,
            backgroundColor: isLockedFuture ? lockedBg : cardBg,
            borderWidth: `${borderWidth}px`,
            borderStyle: !isLockedFuture && !isAvailable ? 'dashed' : 'solid',
            borderColor: isToday && isAvailable ? accentColor : borderColor,
            ['--door-shadow' as string]: isLockedFuture ? 'none' : shadow,
            ['--door-shadow-hover' as string]: isLockedFuture ? 'none' : hoverShadow,
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(0deg) translateZ(1px)',
          }}
        >
          {/* Subtle warm hover sheen on unlocked doors */}
          {!isLockedFuture && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
              style={{
                background: `radial-gradient(circle at 50% 0%, ${accentColor}1f, transparent 70%)`,
              }}
            />
          )}

          {/* Delicate theme ribbon hairline */}
          {!isLockedFuture && showHairline && (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute opacity-25 ${
                hasVerticalRibbon ? 'inset-y-0 left-1/2 w-px' : 'inset-x-0 top-1/2 h-px'
              }`}
              style={{
                background: hasVerticalRibbon
                  ? `linear-gradient(to bottom, transparent, ${accentColor}, transparent)`
                  : `linear-gradient(to right, transparent, ${accentColor}, transparent)`,
              }}
            />
          )}

          {/* Top row: Motif + Lock/Opened status */}
          <div className="relative z-10 flex items-center justify-between w-full">
            <DoorMotif
              dayNumber={day.day_number}
              active={!isLockedFuture}
              accentStyle={design?.decorativeAccents || 'classic'}
              accentColor={accentColor}
              mutedColor={lockedNumberColor}
            />

            {isLockedFuture ? (
              <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: lockedNumberColor }} />
            ) : isOpenedLocally && isAvailable ? (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-medium"
                style={{ color: accentColor }}
              >
                <Check className="w-3 h-3" />
                <span className="hidden sm:inline">Opened</span>
              </span>
            ) : isToday ? (
              <span className="text-[11px] font-medium" style={{ color: accentColor }}>
                Today
              </span>
            ) : null}
          </div>

          {/* Center / Bottom: Oversized Editorial Number & Date */}
          <div className="relative z-10 mt-2.5 sm:mt-3 flex items-end justify-between gap-1.5 sm:gap-2">
            <div>
              <span
                className="text-[1.75rem] sm:text-4xl font-medium leading-none tabular-nums transition-colors"
                style={{
                  fontFamily: numberFont,
                  color: isLockedFuture ? lockedNumberColor : numberColor,
                }}
              >
                {String(day.day_number).padStart(2, '0')}
              </span>
              <p className="mt-1 text-[11px] whitespace-nowrap" style={{ color: subtitleColor }}>
                {formatShortDate(day.scheduled_date)}
              </p>
            </div>

            {/* Tiny thumbnail peek if opened previously and thumbnail exists */}
            {!isLockedFuture && isAvailable && isOpenedLocally && hasPreviewImage && (
              <div
                className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg overflow-hidden border shrink-0"
                style={{ borderColor, backgroundColor: lockedBg }}
              >
                <ResponsivePicture
                  variants={day.variants}
                  photoUrl={day.photo_url}
                  thumbnailUrl={day.thumbnail_url}
                  context="door"
                  loading="lazy"
                  alt=""
                  className="block w-full h-full"
                  imgClassName="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        </div>

        {/* Back Face: Interior Memory Keepsake Reveal (shown during 180deg 3D flip) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 flex flex-col justify-between p-3 sm:p-4 overflow-hidden"
          style={{
            borderRadius: radius,
            backgroundColor: cardBg,
            borderWidth: `${Math.max(1, borderWidth)}px`,
            borderStyle: 'solid',
            borderColor: accentColor,
            boxShadow: isDark
              ? '0 18px 36px -14px rgba(0, 0, 0, 0.55)'
              : '0 18px 34px -14px rgba(125, 36, 59, 0.25)',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(180deg) translateZ(1px)',
          }}
        >
          {hasPreviewImage ? (
            <>
              <ResponsivePicture
                variants={day.variants}
                photoUrl={day.photo_url}
                thumbnailUrl={day.thumbnail_url}
                context="door"
                loading="lazy"
                alt=""
                className="absolute inset-0 w-full h-full"
                imgClassName="w-full h-full object-cover"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/10"
              />
              <div className="relative z-10 flex items-center justify-between text-[11px] font-medium text-white/90">
                <span className="tabular-nums">Day {String(day.day_number).padStart(2, '0')}</span>
                <span>{formatShortDate(day.scheduled_date)}</span>
              </div>
              <div className="relative z-10">
                <p
                  className="text-sm sm:text-base font-medium leading-snug text-white line-clamp-2"
                  style={{ fontFamily: titleFont }}
                >
                  {day.photo_title || 'Unwrapping memory'}
                </p>
              </div>
            </>
          ) : (
            <div
              className="relative w-full h-full flex flex-col justify-between p-2 rounded-lg border"
              style={{ borderColor: `${accentColor}55` }}
            >
              <div className="flex items-center justify-between">
                <DoorMotif
                  dayNumber={day.day_number}
                  active
                  accentStyle={design?.decorativeAccents || 'classic'}
                  accentColor={accentColor}
                  mutedColor={lockedNumberColor}
                />
                <span className="text-[11px] font-medium tabular-nums" style={{ color: accentColor }}>
                  Day {String(day.day_number).padStart(2, '0')}
                </span>
              </div>
              <div>
                <p
                  className="text-sm sm:text-base font-medium leading-snug line-clamp-2"
                  style={{ fontFamily: titleFont, color: numberColor }}
                >
                  {day.photo_title || 'Opening memory'}
                </p>
                <p className="mt-0.5 text-[11px]" style={{ color: subtitleColor }}>
                  {formatShortDate(day.scheduled_date)}
                </p>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </button>
  );
}

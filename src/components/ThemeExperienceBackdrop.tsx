import { motion } from 'motion/react';
import type { CalendarThemeConfig } from '../types/calendar';
import { getThemeExperienceProfile, type ThemeExperienceProfile } from '../lib/themes';
import { useAccessibility } from '../lib/accessibility';
import { useScrollParallax } from '../lib/motion';

interface ThemeExperienceBackdropProps {
  theme: CalendarThemeConfig;
  profile?: ThemeExperienceProfile;
  contained?: boolean;
  parallax?: boolean;
}

/**
 * Renders restrained, occasion-specific organic atmospheric accents
 * behind Memory Walls and Live Theme Previews so each theme delivers
 * a distinct visual mood rather than just swapped colors.
 */
export function ThemeExperienceBackdrop({
  theme,
  profile,
  contained = false,
  parallax = true,
}: ThemeExperienceBackdropProps) {
  const { effectiveReducedMotion } = useAccessibility();
  const resolvedProfile = profile || getThemeExperienceProfile(theme.theme_id);
  const accent = theme.typography_settings?.accentColor || '#C4A477';
  const border = theme.tile_settings?.borderColor || '#E8DED0';
  const isDark = Boolean(theme.custom_design_settings?.isDark);

  const offsetY = useScrollParallax(
    Boolean(parallax && !contained && !effectiveReducedMotion),
    resolvedProfile.parallaxFactor,
    68
  );

  const posClass = contained ? 'absolute inset-0' : 'fixed inset-0';
  const motif = resolvedProfile.backdropMotif;

  return (
    <div
      aria-hidden="true"
      className={`${posClass} pointer-events-none overflow-hidden select-none z-[5]`}
    >
      <div
        className="absolute inset-0 will-change-transform"
        style={{
          transform: offsetY ? `translate3d(0, ${-offsetY}px, 0)` : undefined,
        }}
      >
        {/* Top-left ambient wash */}
        <div
          className="absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full blur-3xl"
          style={{
            background: `radial-gradient(circle, ${accent} 0%, transparent 70%)`,
            opacity: isDark ? 0.16 : 0.11,
          }}
        />

        {/* Bottom-right warm counterbalance */}
        <div
          className="absolute -bottom-28 -right-24 w-[460px] h-[460px] rounded-full blur-3xl"
          style={{
            background: `radial-gradient(circle, ${border} 0%, transparent 72%)`,
            opacity: isDark ? 0.2 : 0.22,
          }}
        />

        {motif === 'clouds-stars' && (
          <>
            <motion.svg
              viewBox="0 0 260 120"
              className="absolute top-12 right-[6%] w-52 sm:w-72 opacity-45"
              animate={
                effectiveReducedMotion || contained
                  ? undefined
                  : { y: [0, -6, 0], x: [0, 4, 0] }
              }
              transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
            >
              <path
                d="M42 84a22 22 0 0140-10 18 18 0 0128 8 14 14 0 01-4 27H45a15 15 0 01-3-25z"
                fill={isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.68)'}
                stroke={border}
                strokeWidth="1.2"
              />
              <path
                d="M196 24l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"
                fill={accent}
                opacity="0.45"
              />
              <circle cx="156" cy="36" r="14" fill={accent} opacity="0.16" />
            </motion.svg>
            <svg
              viewBox="0 0 220 90"
              className="hidden sm:block absolute bottom-10 left-[5%] w-52 opacity-35"
            >
              <path
                d="M28 66a18 18 0 0134-8 14 14 0 0122 6 12 12 0 01-3 22H31a12 12 0 01-3-20z"
                fill={isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.62)'}
                stroke={border}
                strokeWidth="1"
              />
            </svg>
          </>
        )}

        {motif === 'floral-silk' && (
          <>
            <svg
              viewBox="0 0 220 220"
              className="absolute -top-6 -right-6 w-48 sm:w-64 opacity-25"
            >
              <circle cx="150" cy="70" r="46" fill="none" stroke={accent} strokeWidth="0.9" />
              <circle cx="168" cy="54" r="24" fill={accent} opacity="0.14" />
              <path
                d="M110 18c18 28 32 48 64 62M146 16c4 26 16 50 42 74"
                stroke={accent}
                strokeWidth="1.2"
                fill="none"
                strokeLinecap="round"
              />
              <circle cx="132" cy="48" r="10" fill={accent} opacity="0.22" />
              <circle cx="176" cy="86" r="8" fill={accent} opacity="0.18" />
            </svg>
            <div
              className="hidden md:block absolute inset-5 rounded-3xl border pointer-events-none"
              style={{ borderColor: `${accent}24` }}
            />
          </>
        )}

        {motif === 'archival-paper' && (
          <div
            className="hidden sm:block absolute inset-4 rounded-2xl border pointer-events-none"
            style={{
              borderColor: `${border}`,
              boxShadow: `inset 0 0 60px ${isDark ? 'rgba(0,0,0,0.22)' : 'rgba(139,109,75,0.06)'}`,
            }}
          />
        )}

        {motif === 'celebration-float' && (
          <motion.svg
            viewBox="0 0 320 180"
            className="absolute top-10 right-[4%] w-56 sm:w-80 opacity-30"
            animate={
              effectiveReducedMotion || contained
                ? undefined
                : { y: [0, -8, 0] }
            }
            transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
          >
            <ellipse cx="220" cy="46" rx="18" ry="23" fill={accent} opacity="0.24" />
            <path d="M220 69c-2 18 3 28 1 42" stroke={accent} strokeWidth="1" fill="none" opacity="0.45" />
            <ellipse cx="264" cy="64" rx="14" ry="18" fill={border} opacity="0.55" />
            <path d="M264 82c1 14-2 22 0 34" stroke={accent} strokeWidth="1" fill="none" opacity="0.4" />
            <circle cx="176" cy="36" r="3" fill={accent} opacity="0.45" />
            <circle cx="292" cy="38" r="2.5" fill={accent} opacity="0.4" />
          </motion.svg>
        )}

        {motif === 'coastal-horizon' && (
          <svg
            viewBox="0 0 1200 180"
            preserveAspectRatio="none"
            className="absolute bottom-0 inset-x-0 w-full h-24 sm:h-32 opacity-35"
          >
            <path
              d="M0 96c180-36 320 26 520 0s360-42 680 8v76H0z"
              fill={accent}
              opacity="0.14"
            />
            <path
              d="M0 124c220-26 420 24 640-6s340-26 560 10v52H0z"
              fill={accent}
              opacity="0.18"
            />
          </svg>
        )}

        {motif === 'botanical-petals' && (
          <svg
            viewBox="0 0 240 200"
            className="absolute top-8 left-[3%] w-48 sm:w-64 opacity-25"
          >
            <path
              d="M16 140C48 96 96 64 156 54"
              stroke={accent}
              strokeWidth="1.5"
              fill="none"
              strokeLinecap="round"
            />
            <circle cx="72" cy="84" r="11" fill={accent} opacity="0.22" />
            <circle cx="116" cy="62" r="9" fill={accent} opacity="0.28" />
            <circle cx="152" cy="54" r="7" fill={accent} opacity="0.2" />
          </svg>
        )}

        {motif === 'autumn-canopy' && (
          <svg
            viewBox="0 0 240 160"
            className="absolute top-10 right-[4%] w-48 sm:w-64 opacity-25"
          >
            <path
              d="M150 96c0-26 24-44 40-44 0 24-16 44-40 44zm0 0l28-28"
              fill={accent}
              opacity="0.24"
              stroke={accent}
              strokeWidth="1.1"
            />
            <path
              d="M96 58c0-18 16-30 28-30 0 18-12 30-28 30z"
              fill={accent}
              opacity="0.18"
            />
          </svg>
        )}

        {motif === 'winter-aurora' && (
          <div
            className="absolute -top-32 inset-x-[12%] h-72 rounded-full blur-3xl"
            style={{
              background: `linear-gradient(120deg, transparent 10%, ${accent} 50%, transparent 90%)`,
              opacity: isDark ? 0.14 : 0.08,
            }}
          />
        )}

        {motif === 'minimal-hairline' && (
          <div
            className="hidden md:block absolute inset-6 border pointer-events-none"
            style={{ borderColor: `${border}99` }}
          />
        )}
      </div>
    </div>
  );
}

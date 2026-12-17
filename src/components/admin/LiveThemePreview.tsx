import type { CSSProperties } from 'react';
import { Monitor, Smartphone, Lock, Check } from 'lucide-react';
import type { CalendarThemeConfig } from '../../types/calendar';
import {
  FONT_FAMILY_MAP,
  getButtonRadiusPx,
  getHoverShadowStyle,
  getPhotoFrameStyles,
  getRadiusPx,
  getShadowStyle,
  getThemeExperienceProfile,
  isHexLight,
} from '../../lib/themes';
import { ThemeBackgroundLayer } from '../ThemeBackgroundLayer';
import { ThemeEffectsCanvas } from '../ThemeEffectsCanvas';
import { ThemeExperienceBackdrop } from '../ThemeExperienceBackdrop';

interface LiveThemePreviewProps {
  theme: CalendarThemeConfig;
  calendarTitle: string;
  babyName?: string;
  heroTitle: string;
  heroSubtitle: string;
  device: 'desktop' | 'mobile';
  onChangeDevice: (device: 'desktop' | 'mobile') => void;
}

const PREVIEW_SAMPLE_IMAGE = '/src/assets/images/hero_christmas_keepsake_1796115383770.webp';

export function LiveThemePreview({
  theme,
  calendarTitle,
  babyName,
  heroTitle,
  heroSubtitle,
  device,
  onChangeDevice,
}: LiveThemePreviewProps) {
  const isDark = Boolean(theme.custom_design_settings?.isDark);
  const experience = getThemeExperienceProfile(theme.theme_id);
  const typo = theme.typography_settings;
  const tile = theme.tile_settings;
  const titleFont = FONT_FAMILY_MAP[typo.titleFont];
  const bodyFont = FONT_FAMILY_MAP[typo.bodyFont];
  const numberFont = FONT_FAMILY_MAP[typo.numberFont];
  const radius = getRadiusPx(tile.radius);
  const buttonRadius = getButtonRadiusPx(tile.buttonStyle);
  const frameStyles = getPhotoFrameStyles(
    tile.photoFrameStyle,
    tile,
    typo.accentColor,
    isDark
  );

  const btnText =
    tile.buttonStyle === 'outline'
      ? typo.accentColor
      : isHexLight(typo.accentColor)
      ? '#1B1714'
      : '#FFFFFF';

  const sampleDoors = [
    { num: 1, state: 'opened' as const },
    { num: 2, state: 'today' as const },
    { num: 3, state: 'available' as const },
    { num: 4, state: 'locked' as const },
    { num: 5, state: 'locked' as const },
    { num: 6, state: 'locked' as const },
  ];

  return (
    <div className="app-card overflow-hidden shadow-xs">
      {/* Preview Toolbar */}
      <div
        className="px-4 py-3 border-b flex items-center justify-between gap-3"
        style={{
          borderColor: 'var(--app-border)',
          backgroundColor: 'var(--app-background)',
        }}
      >
        <div>
          <p className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
            Live Instant Preview
          </p>
          <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
            Updates immediately as you customize — click Apply &amp; Save when ready.
          </p>
        </div>

        <div
          className="flex items-center gap-1 p-1 rounded-xl border shrink-0"
          style={{
            backgroundColor: 'var(--app-surface)',
            borderColor: 'var(--app-border)',
          }}
        >
          <button
            type="button"
            onClick={() => onChangeDevice('desktop')}
            aria-label="Preview Desktop view"
            className="min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
            style={
              device === 'desktop'
                ? {
                    backgroundColor: 'var(--app-primary)',
                    color: 'var(--app-primary-fg)',
                  }
                : { color: 'var(--app-muted)' }
            }
          >
            <Monitor className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Desktop</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeDevice('mobile')}
            aria-label="Preview Mobile view"
            className="min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
            style={
              device === 'mobile'
                ? {
                    backgroundColor: 'var(--app-primary)',
                    color: 'var(--app-primary-fg)',
                  }
                : { color: 'var(--app-muted)' }
            }
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Mobile</span>
          </button>
        </div>
      </div>

      {/* Responsive Frame Container */}
      <div
        className="p-3 sm:p-4 flex justify-center"
        style={{ backgroundColor: 'var(--app-surface-tint)' }}
      >
        <div
          className={`calendar-scope relative overflow-hidden border transition-all duration-300 shadow-lg ${
            device === 'mobile'
              ? 'w-full max-w-[320px] rounded-[28px]'
              : 'w-full rounded-2xl'
          }`}
          style={
            {
              fontFamily: bodyFont,
              backgroundColor: theme.background_color,
              borderColor: 'var(--app-border)',
              '--calendar-heading-font': titleFont,
              '--calendar-body-font': bodyFont,
            } as CSSProperties
          }
        >
          <ThemeBackgroundLayer
            theme={theme}
            contained
            forceViewport={device}
          />
          <ThemeExperienceBackdrop
            theme={theme}
            profile={experience}
            contained
            parallax={false}
          />
          <ThemeEffectsCanvas
            effects={theme.background_effects}
            accentColor={typo.accentColor}
            isDark={isDark}
            contained
            motifHint={theme.background_effects?.pattern}
          />

          {/* Preview Content Layer */}
          <div className="relative z-20 flex flex-col">
            {/* Mini Header */}
            <div
              className={`px-4 py-2.5 border-b flex items-center justify-between ${
                theme.custom_design_settings.headerStyle === 'frosted'
                  ? 'backdrop-blur-md'
                  : ''
              }`}
              style={{
                borderColor:
                  theme.custom_design_settings.headerStyle === 'minimal'
                    ? 'transparent'
                    : tile.borderColor,
                backgroundColor:
                  theme.custom_design_settings.headerStyle === 'minimal'
                    ? 'transparent'
                    : isDark
                    ? 'rgba(14, 31, 26, 0.85)'
                    : 'rgba(255, 255, 255, 0.78)',
              }}
            >
              <span
                className="text-sm font-medium truncate"
                style={{ fontFamily: titleFont, color: typo.titleColor }}
              >
                {calendarTitle || 'STORYNORA Keepsake'}
              </span>
              <span
                className="text-[10px] font-medium px-2 py-0.5"
                style={{
                  borderRadius: buttonRadius,
                  border: `1px solid ${tile.borderColor}`,
                  backgroundColor: tile.cardBg,
                  color: typo.titleColor,
                }}
              >
                Memory Wall
              </span>
            </div>

            {/* Mini Hero + Sample Framed Photo */}
            <div
              className={`p-4 sm:p-5 grid gap-4 items-center ${
                device === 'mobile' ? 'grid-cols-1' : 'grid-cols-12'
              }`}
            >
              <div className={device === 'mobile' ? '' : 'col-span-7'}>
                <p
                  className="text-[10px] font-medium uppercase tracking-wider mb-0.5"
                  style={{ color: typo.accentColor }}
                >
                  {experience.heroBadgeLabel} · {experience.mood} motion
                </p>
                {babyName?.trim() && (
                  <p
                    className="font-handwritten text-base"
                    style={{ color: typo.accentColor }}
                  >
                    For {babyName.trim()}
                  </p>
                )}
                <h4
                  className="font-medium leading-tight"
                  style={{
                    fontFamily: titleFont,
                    color: typo.titleColor,
                    fontSize:
                      typo.titleSize === 'xl'
                        ? '1.6rem'
                        : typo.titleSize === 'lg'
                        ? '1.4rem'
                        : typo.titleSize === 'md'
                        ? '1.25rem'
                        : '1.1rem',
                  }}
                >
                  {heroTitle || 'A Little Surprise Every Day'}
                </h4>
                <p
                  className="mt-1 text-xs leading-relaxed line-clamp-2"
                  style={{ color: typo.subtitleColor }}
                >
                  {heroSubtitle || '24 days. 24 little memories. One beautiful story.'}
                </p>

                <div className="mt-3">
                  <span
                    className="inline-flex items-center px-3.5 py-1.5 text-[11px] font-medium"
                    style={
                      tile.buttonStyle === 'outline'
                        ? {
                            borderRadius: buttonRadius,
                            border: `1.5px solid ${typo.accentColor}`,
                            color: btnText,
                            backgroundColor: 'transparent',
                          }
                        : {
                            borderRadius: buttonRadius,
                            backgroundColor: typo.accentColor,
                            color: btnText,
                          }
                    }
                  >
                    Open Chapter 02
                  </span>
                </div>
              </div>

              <div className={device === 'mobile' ? '' : 'col-span-5'}>
                <div
                  className="max-w-[190px] mx-auto"
                  style={{
                    ...frameStyles.containerStyle,
                    boxShadow:
                      frameStyles.containerStyle.boxShadow ||
                      getShadowStyle(tile.shadow, isDark),
                  }}
                >
                  <div
                    className="aspect-[4/3] overflow-hidden"
                    style={{
                      borderRadius: frameStyles.imageRadius,
                      backgroundColor: tile.lockedBg,
                    }}
                  >
                    <img
                      src={PREVIEW_SAMPLE_IMAGE}
                      alt="Sample keepsake preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p
                    className="mt-1.5 font-handwritten text-sm truncate"
                    style={{ color: typo.titleColor }}
                  >
                    {theme.theme_id.includes('christmas') || theme.theme_id === 'winter-magic'
                      ? 'First Christmas Morning'
                      : 'A Cherished Memory'}
                  </p>
                </div>
              </div>
            </div>

            {/* Mini Door Grid */}
            <div className="px-4 sm:px-5 pb-5">
              <div
                className={`grid gap-2 ${
                  device === 'mobile' ? 'grid-cols-3' : 'grid-cols-6'
                }`}
              >
                {sampleDoors.map((d) => {
                  const locked = d.state === 'locked';
                  const today = d.state === 'today';
                  return (
                    <div
                      key={d.num}
                      className={`p-2.5 min-h-[72px] flex flex-col justify-between calendar-door-face ${
                        !locked
                          ? 'calendar-door-face--interactive transition-[transform,box-shadow] duration-200 ease-out hover:scale-[1.03] hover:-translate-y-0.5'
                          : ''
                      }`}
                      style={{
                        borderRadius: radius,
                        backgroundColor: locked ? tile.lockedBg : tile.cardBg,
                        borderWidth: `${tile.borderWidth}px`,
                        borderStyle: 'solid',
                        borderColor: today ? typo.accentColor : tile.borderColor,
                        ['--door-shadow' as string]: locked ? 'none' : getShadowStyle(tile.shadow, isDark),
                        ['--door-shadow-hover' as string]: locked
                          ? 'none'
                          : getHoverShadowStyle(tile.shadow, isDark),
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{
                            backgroundColor: locked
                              ? tile.lockedNumberColor
                              : typo.accentColor,
                          }}
                        />
                        {locked ? (
                          <Lock
                            className="w-2.5 h-2.5"
                            style={{ color: tile.lockedNumberColor }}
                          />
                        ) : d.state === 'opened' ? (
                          <Check
                            className="w-2.5 h-2.5"
                            style={{ color: typo.accentColor }}
                          />
                        ) : (
                          <span
                            className="text-[9px] font-medium"
                            style={{ color: typo.accentColor }}
                          >
                            Today
                          </span>
                        )}
                      </div>
                      <span
                        className="text-lg font-medium tabular-nums leading-none"
                        style={{
                          fontFamily: numberFont,
                          color: locked ? tile.lockedNumberColor : tile.numberColor,
                        }}
                      >
                        0{d.num}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

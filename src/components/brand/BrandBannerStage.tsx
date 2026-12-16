import { useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { BrandBannerConfig, BrandLogoConfig } from '../../types/calendar';
import { BRAND } from '../../lib/brand';
import {
  BRAND_BANNER_PRESETS,
  getBrandBannerFocalObjectPosition,
} from '../../lib/brandIdentity';
import {
  getBannerCollageAccents,
  resolveBannerArtworkForViewport,
  type BrandBannerViewport,
} from '../../lib/brandBannerAssets';
import { BrandLogoArtwork } from './BrandLogoArtwork';
import { GoldenMemoryThread } from './GoldenMemoryThread';

interface BrandBannerStageProps {
  bannerConfig: BrandBannerConfig;
  logoConfig?: BrandLogoConfig;
  viewportMode?: BrandBannerViewport | 'responsive';
  eyebrowText?: string;
  headlineOverride?: string;
  supportingOverride?: string;
  studioCaptionText?: string;
  handwrittenCaptionText?: string;
  trustItems?: string[];
  actionsSlot?: ReactNode;
  previewDeckSlot?: ReactNode;
  imageOverlayButton?: ReactNode;
  heroFrameRef?: React.RefObject<HTMLDivElement | null>;
}

function getOverlayBackground(style: BrandBannerConfig['overlay_style'], fullBleed: boolean): string {
  if (style === 'none') {
    return fullBleed
      ? 'linear-gradient(180deg, rgba(31,21,19,0.22) 0%, rgba(31,21,19,0.52) 100%)'
      : 'linear-gradient(180deg, rgba(31,21,19,0) 45%, rgba(31,21,19,0.42) 100%)';
  }
  if (style === 'editorial') {
    return fullBleed
      ? 'linear-gradient(115deg, rgba(31,21,19,0.78) 0%, rgba(64,49,47,0.52) 55%, rgba(31,21,19,0.34) 100%)'
      : 'linear-gradient(180deg, rgba(31,21,19,0.06) 35%, rgba(31,21,19,0.82) 100%)';
  }
  if (style === 'warm-scrim') {
    return fullBleed
      ? 'linear-gradient(125deg, color-mix(in srgb, var(--app-primary) 72%, transparent) 0%, color-mix(in srgb, var(--app-text) 68%, transparent) 65%, rgba(31,21,19,0.52) 100%)'
      : 'linear-gradient(180deg, color-mix(in srgb, var(--app-primary) 10%, transparent) 28%, rgba(31,21,19,0.86) 100%)';
  }
  // default 'soft'
  return fullBleed
    ? 'linear-gradient(180deg, rgba(31,21,19,0.42) 0%, rgba(31,21,19,0.74) 100%)'
    : 'linear-gradient(180deg, rgba(31,21,19,0) 42%, rgba(31,21,19,0.78) 100%)';
}

export function BrandBannerStage({
  bannerConfig,
  logoConfig,
  viewportMode = 'responsive',
  eyebrowText,
  headlineOverride,
  supportingOverride,
  studioCaptionText,
  handwrittenCaptionText,
  trustItems,
  actionsSlot,
  previewDeckSlot,
  imageOverlayButton,
  heroFrameRef,
}: BrandBannerStageProps) {
  const prefersReducedMotion = useReducedMotion();
  const [imgError, setImgError] = useState(false);

  const preset = BRAND_BANNER_PRESETS[bannerConfig.active_banner_id];
  const resolvedViewport: BrandBannerViewport =
    viewportMode === 'responsive' ? 'desktop' : viewportMode;

  const desktopArt = resolveBannerArtworkForViewport(
    bannerConfig.active_banner_id,
    bannerConfig.desktop_artwork_key,
    'desktop'
  );
  const tabletArt = resolveBannerArtworkForViewport(
    bannerConfig.active_banner_id,
    bannerConfig.tablet_artwork_key,
    'tablet'
  );
  const mobileArt = resolveBannerArtworkForViewport(
    bannerConfig.active_banner_id,
    bannerConfig.mobile_artwork_key,
    'mobile'
  );

  const activeArt =
    resolvedViewport === 'mobile'
      ? mobileArt
      : resolvedViewport === 'tablet'
      ? tabletArt
      : desktopArt;

  const collageAccents = getBannerCollageAccents(bannerConfig.active_banner_id);

  const headline =
    (bannerConfig.custom_headline || '').trim() ||
    headlineOverride ||
    preset.headline;
  const supporting =
    (bannerConfig.custom_supporting_text || '').trim() ||
    supportingOverride ||
    preset.supportingText;
  const captionLabel = eyebrowText || preset.captionLabel;

  const isOverlayPlacement = bannerConfig.text_placement !== 'split-left';
  const isCenteredText = bannerConfig.text_alignment === 'center';
  const objectPosition = getBrandBannerFocalObjectPosition(bannerConfig.focal_point);

  const paddingClass =
    viewportMode === 'mobile'
      ? 'px-4 pt-6 pb-8'
      : viewportMode === 'tablet'
      ? 'px-5 pt-9 pb-12'
      : 'px-4 sm:px-6 pt-8 pb-12 sm:pt-14 sm:pb-20';

  const logoElement = bannerConfig.show_logo_badge ? (
    <div className={isCenteredText ? 'flex justify-center mb-3' : 'mb-3'}>
      <BrandLogoArtwork
        logoId={logoConfig?.active_logo_id || 'primary'}
        tone={isOverlayPlacement ? 'light' : 'burgundy'}
        size={viewportMode === 'mobile' ? 'sm' : 'md'}
        displayMode={logoConfig?.display_mode || 'symbol-wordmark'}
      />
    </div>
  ) : null;

  // ---------------------------------------------------------------------------
  // Mode A: Full-bleed Overlay Composition (overlay-bottom / overlay-center)
  // ---------------------------------------------------------------------------
  if (isOverlayPlacement) {
    return (
      <section
        className="relative overflow-hidden border-b"
        style={{
          backgroundColor: 'var(--app-background)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div className={`max-w-6xl mx-auto ${paddingClass} space-y-6`}>
          <div
            ref={heroFrameRef}
            className={`relative w-full overflow-hidden rounded-2xl border ${
              viewportMode === 'mobile'
                ? 'aspect-[4/4.3]'
                : viewportMode === 'tablet'
                ? 'aspect-[4/3]'
                : 'min-h-[420px] sm:min-h-[490px] lg:min-h-[540px]'
            }`}
            style={{
              backgroundColor: 'var(--app-soft-accent)',
              borderColor: 'var(--app-border)',
              boxShadow: '0 26px 54px -28px rgba(31, 24, 22, 0.32)',
            }}
          >
            {activeArt.src && !imgError ? (
              viewportMode === 'responsive' ? (
                <picture className="absolute inset-0 block w-full h-full">
                  {mobileArt.src && (
                    <source media="(max-width: 639px)" srcSet={mobileArt.src} />
                  )}
                  {tabletArt.src && (
                    <source media="(max-width: 1023px)" srcSet={tabletArt.src} />
                  )}
                  <img
                    src={desktopArt.src || activeArt.src}
                    alt={activeArt.alt}
                    loading="eager"
                    decoding="async"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover transition-transform duration-700"
                    style={{ objectPosition }}
                  />
                </picture>
              ) : (
                <img
                  src={activeArt.src}
                  alt={activeArt.alt}
                  loading="eager"
                  decoding="async"
                  onError={() => setImgError(true)}
                  className="absolute inset-0 w-full h-full object-cover"
                  style={{ objectPosition }}
                />
              )
            ) : (
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(135deg, var(--app-background) 0%, var(--app-soft-accent) 100%)',
                }}
              />
            )}

            {/* Contrast Scrim */}
            <div
              className="absolute inset-0"
              style={{
                background: getOverlayBackground(bannerConfig.overlay_style, true),
              }}
            />

            {/* Optional Golden Memory Thread flourish */}
            {bannerConfig.show_golden_thread && (
              <div className="pointer-events-none absolute top-4 right-4 sm:top-6 sm:right-8 w-44 sm:w-64 opacity-80">
                <GoldenMemoryThread
                  variant="corner"
                  primaryColor="#E9D5C5"
                  secondaryColor="#FBF5EE"
                  opacity={0.75}
                />
              </div>
            )}

            {/* Text & CTAs */}
            <div
              className={`relative z-10 h-full flex flex-col p-6 sm:p-10 lg:p-14 ${
                bannerConfig.text_placement === 'overlay-center'
                  ? 'justify-center min-h-[380px] sm:min-h-[490px]'
                  : 'justify-end min-h-[380px] sm:min-h-[490px]'
              } ${isCenteredText ? 'items-center text-center mx-auto max-w-3xl' : 'items-start max-w-2xl'}`}
            >
              {logoElement}

              <p className="text-[11px] sm:text-xs font-medium tracking-[0.16em] uppercase text-[#E9D5C5]">
                {captionLabel}
              </p>

              {bannerConfig.show_headline && (
                <h1
                  className="mt-3 font-serif-display text-3xl sm:text-5xl lg:text-[3.5rem] font-medium leading-[1.06] tracking-tight text-[#FBF5EE]"
                  style={{ textWrap: 'balance' }}
                >
                  {headline}
                </h1>
              )}

              {bannerConfig.show_supporting_text && (
                <p className="mt-4 text-sm sm:text-lg leading-relaxed text-[#FBF5EE]/90 max-w-xl">
                  {supporting}
                </p>
              )}

              {actionsSlot && (
                <div
                  className={`mt-6 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 ${
                    isCenteredText ? 'justify-center' : ''
                  }`}
                >
                  {actionsSlot}
                </div>
              )}

              {trustItems && trustItems.length > 0 && (
                <div className="mt-5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-[#E9D5C5]">
                  {trustItems.map((item, idx) => (
                    <span key={item} className="inline-flex items-center gap-3.5">
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <span>{item}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {previewDeckSlot}
        </div>
      </section>
    );
  }

  // ---------------------------------------------------------------------------
  // Mode B: Signature Editorial Split Layout (split-left)
  // ---------------------------------------------------------------------------
  const isSingleColViewport = viewportMode === 'mobile' || viewportMode === 'tablet';

  return (
    <section
      className="relative overflow-hidden border-b"
      style={{
        background:
          'linear-gradient(135deg, var(--app-background) 0%, color-mix(in srgb, var(--app-soft-accent) 55%, var(--app-background)) 100%)',
        backgroundColor: 'var(--app-background)',
        borderColor: 'var(--app-border)',
      }}
    >
      <div className={`max-w-6xl mx-auto ${paddingClass}`}>
        <div
          className={`grid gap-8 items-center ${
            isSingleColViewport ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12 lg:gap-12'
          }`}
        >
          {/* Left Column: Editorial Headline, Golden Thread & CTAs */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className={`${isSingleColViewport ? '' : 'lg:col-span-6'} flex flex-col justify-center ${
              isCenteredText ? 'items-center text-center' : 'items-start text-left'
            }`}
          >
            {logoElement}

            <p
              className="text-xs sm:text-[13px] font-medium tracking-[0.14em] uppercase"
              style={{ color: 'var(--app-primary)' }}
            >
              {captionLabel}
            </p>

            {bannerConfig.show_headline && (
              <h1
                className={`mt-3.5 font-serif-display font-medium leading-[1.05] tracking-tight ${
                  viewportMode === 'mobile'
                    ? 'text-3xl'
                    : viewportMode === 'tablet'
                    ? 'text-4xl'
                    : 'text-4xl sm:text-5xl lg:text-[3.6rem]'
                }`}
                style={{ color: 'var(--app-text)', textWrap: 'balance' }}
              >
                {headline}
              </h1>
            )}

            {bannerConfig.show_supporting_text && (
              <p
                className="mt-5 text-base sm:text-lg leading-relaxed max-w-xl"
                style={{ color: 'var(--app-muted)' }}
              >
                {supporting}
              </p>
            )}

            {bannerConfig.show_golden_thread && (
              <div className={`mt-5 w-48 sm:w-64 ${isCenteredText ? 'mx-auto' : ''}`}>
                <GoldenMemoryThread variant="divider" opacity={0.85} />
              </div>
            )}

            {actionsSlot && (
              <div
                className={`mt-6 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 w-full ${
                  isCenteredText ? 'justify-center' : ''
                }`}
              >
                {actionsSlot}
              </div>
            )}

            {trustItems && trustItems.length > 0 && (
              <div
                className={`mt-7 pt-5 border-t flex flex-wrap items-center gap-x-4 gap-y-2 text-xs w-full ${
                  isCenteredText ? 'justify-center' : ''
                }`}
                style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
              >
                {trustItems.map((item, idx) => (
                  <span key={item} className="inline-flex items-center gap-4">
                    {idx > 0 && (
                      <span aria-hidden="true" style={{ color: 'var(--app-accent)' }}>
                        ·
                      </span>
                    )}
                    <span>{item}</span>
                  </span>
                ))}
              </div>
            )}
          </motion.div>

          {/* Right Column: Art-Directed Banner Photography + Collage Accents + Product Deck */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className={`${isSingleColViewport ? '' : 'lg:col-span-6'} relative`}
          >
            {/* Subtle Collage Frame Accent on Banner 01 ("story-forever") */}
            {bannerConfig.active_banner_id === 'story-forever' && collageAccents.length >= 2 && (
              <div
                aria-hidden="true"
                className="hidden sm:flex absolute -top-3 -right-2 z-20 gap-1.5 pointer-events-none"
              >
                <span
                  className="w-12 h-14 rounded-lg p-1 border shadow-md -rotate-3 overflow-hidden block"
                  style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
                >
                  <img
                    src={collageAccents[0].src}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover rounded-xs"
                  />
                </span>
                <span
                  className="w-12 h-14 rounded-lg p-1 border shadow-md rotate-3 overflow-hidden block mt-2"
                  style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
                >
                  <img
                    src={collageAccents[1].src}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover rounded-xs"
                  />
                </span>
              </div>
            )}

            <div
              ref={heroFrameRef}
              className={`relative w-full rounded-2xl border overflow-hidden ${
                viewportMode === 'mobile'
                  ? 'aspect-[4/3]'
                  : viewportMode === 'tablet'
                  ? 'aspect-[4/3]'
                  : 'aspect-[4/3] sm:aspect-[16/12] lg:aspect-[5/4.2]'
              }`}
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
                boxShadow: '0 26px 54px -28px rgba(31, 24, 22, 0.32)',
              }}
            >
              {activeArt.src && !imgError ? (
                viewportMode === 'responsive' ? (
                  <picture className="block w-full h-full">
                    {mobileArt.src && (
                      <source media="(max-width: 639px)" srcSet={mobileArt.src} />
                    )}
                    {tabletArt.src && (
                      <source media="(max-width: 1023px)" srcSet={tabletArt.src} />
                    )}
                    <img
                      src={desktopArt.src || activeArt.src}
                      width={1200}
                      height={896}
                      loading="eager"
                      fetchPriority="high"
                      decoding="async"
                      alt={activeArt.alt}
                      onError={() => setImgError(true)}
                      className="w-full h-full object-cover"
                      style={{ objectPosition }}
                    />
                  </picture>
                ) : (
                  <img
                    src={activeArt.src}
                    alt={activeArt.alt}
                    loading="eager"
                    decoding="async"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover"
                    style={{ objectPosition }}
                  />
                )
              ) : (
                <div
                  className="w-full h-full flex flex-col items-center justify-center p-8 text-center gap-3"
                  style={{ backgroundColor: 'var(--app-soft-accent)' }}
                >
                  <BrandLogoArtwork
                    logoId={logoConfig?.active_logo_id || 'primary'}
                    tone="burgundy"
                    size="lg"
                  />
                  {bannerConfig.show_golden_thread && (
                    <div className="w-40">
                      <GoldenMemoryThread variant="divider" />
                    </div>
                  )}
                  <p className="text-xs tracking-[0.14em] uppercase" style={{ color: 'var(--app-muted)' }}>
                    {BRAND.tagline}
                  </p>
                </div>
              )}

              {/* Subtle Golden Thread Overlay on Connected By Memories or Storybook */}
              {bannerConfig.show_golden_thread && bannerConfig.active_banner_id !== 'story-forever' && (
                <div className="pointer-events-none absolute top-3 right-3 w-36 sm:w-44 opacity-85">
                  <GoldenMemoryThread
                    variant="corner"
                    primaryColor="#E9D5C5"
                    secondaryColor="#FBF5EE"
                  />
                </div>
              )}

              {/* Bottom Caption & Optional Preview Demo Button */}
              <div
                className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3"
                style={{
                  background: getOverlayBackground(bannerConfig.overlay_style, false),
                }}
              >
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#E9D5C5]">
                    {studioCaptionText || preset.captionLabel}
                  </p>
                  <p className="font-handwritten text-2xl sm:text-3xl text-[#FBF5EE]">
                    {handwrittenCaptionText || BRAND.tagline}
                  </p>
                </div>
                {imageOverlayButton}
              </div>
            </div>

            {previewDeckSlot}
          </motion.div>
        </div>
      </div>
    </section>
  );
}

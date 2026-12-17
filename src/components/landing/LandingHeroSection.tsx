import { useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Baby,
  CalendarHeart,
  Compass,
  Eye,
  Images,
  Play,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { DEMO_EXPERIENCE_LIST, type DemoRouteKey } from '../../data/demoExperiences';
import { buildDefaultBrandBannerConfig } from '../../lib/brandIdentity';
import { getBrandStudioCopy } from '../../lib/brandStudioI18n';
import { useI18n } from '../../lib/i18n';
import { getLandingCopy } from '../../lib/landingI18n';
import { getLandingV2Copy } from '../../lib/landingV2I18n';
import { useOptionalGlobalAppearance } from '../GlobalAppearanceContext';
import { BrandBannerStage } from '../brand/BrandBannerStage';
import { PWAInstallButton } from '../PWAInstallButton';

interface LandingHeroSectionProps {
  isAuthenticated: boolean;
  onSignUp: () => void;
  onOpenWorkspace: () => void;
  onExploreExperiences: () => void;
  onOpenExplorer: (route: DemoRouteKey) => void;
}

export function LandingHeroSection({
  isAuthenticated,
  onSignUp,
  onOpenWorkspace,
  onExploreExperiences,
  onOpenExplorer,
}: LandingHeroSectionProps) {
  const { language, t } = useI18n();
  const copy = getLandingCopy(language);
  const v2 = getLandingV2Copy(language);
  const brandCopy = getBrandStudioCopy(language);
  const prefersReducedMotion = useReducedMotion();
  const heroFrameRef = useRef<HTMLDivElement | null>(null);

  const appearanceCtx = useOptionalGlobalAppearance();
  const activeBanner =
    appearanceCtx?.effectiveBanner || buildDefaultBrandBannerConfig('story-forever');
  const activeLogo = appearanceCtx?.effectiveLogo;

  // Preserve classic localized landing copy on Banner 01 when no custom override is set;
  // switch seamlessly to localized concept headlines for Banner 02 / Banner 03.
  const localizedPreset = brandCopy.banners[activeBanner.active_banner_id];
  const headlineOverride =
    activeBanner.active_banner_id === 'story-forever'
      ? t('hero.headline')
      : localizedPreset.headline;
  const supportingOverride =
    activeBanner.active_banner_id === 'story-forever'
      ? t('hero.description')
      : localizedPreset.supporting;
  const eyebrowText =
    activeBanner.active_banner_id === 'story-forever'
      ? t('hero.eyebrow')
      : localizedPreset.caption;

  const actionsSlot = isAuthenticated ? (
    <>
      <button
        type="button"
        onClick={onOpenWorkspace}
        className="app-btn-primary w-full sm:w-auto min-h-[48px] px-5 sm:px-6 py-3 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-all duration-150 hover:opacity-95 active:scale-[0.98] sm:whitespace-nowrap shrink-0 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
      >
        <Sparkles className="w-4 h-4 shrink-0" />
        <span>{v2.smartCta.openWorkspace}</span>
        <ArrowRight className="w-4 h-4 shrink-0" />
      </button>

      <button
        type="button"
        onClick={onExploreExperiences}
        className="w-full sm:w-auto min-h-[48px] px-5 sm:px-6 py-3 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-opacity duration-150 hover:opacity-95 sm:whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2"
        style={{
          borderColor: 'var(--app-border)',
          backgroundColor: 'var(--app-soft-accent)',
          color: 'var(--app-soft-accent-fg)',
        }}
      >
        <Compass className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
        <span>{v2.smartCta.exploreExperiences}</span>
      </button>

      <PWAInstallButton variant="hero" />
    </>
  ) : (
    <>
      <button
        type="button"
        onClick={onSignUp}
        className="app-btn-primary w-full sm:w-auto min-h-[48px] px-5 sm:px-6 py-3 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-all duration-150 hover:opacity-95 active:scale-[0.98] sm:whitespace-nowrap shrink-0 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
      >
        <UserPlus className="w-4 h-4 shrink-0" />
        <span>{v2.smartCta.createStory}</span>
        <ArrowRight className="w-4 h-4 shrink-0" />
      </button>

      <button
        type="button"
        onClick={onExploreExperiences}
        className="w-full sm:w-auto min-h-[48px] px-5 sm:px-6 py-3 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-opacity duration-150 hover:opacity-95 sm:whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2"
        style={{
          borderColor: 'var(--app-border)',
          backgroundColor: 'var(--app-soft-accent)',
          color: 'var(--app-soft-accent-fg)',
        }}
      >
        <Play className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
        <span>{v2.smartCta.exploreLiveDemo}</span>
      </button>

      <PWAInstallButton variant="hero" />
    </>
  );

  const imageOverlayButton = (
    <button
      type="button"
      onClick={() => onOpenExplorer('demo-advent')}
      className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-[#FBF5EE] border border-[#E9D5C5]/45 bg-[#1F1816]/72 backdrop-blur-xs inline-flex items-center gap-1.5 transition-colors self-start sm:self-auto sm:whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2"
    >
      <Eye className="w-3.5 h-3.5 shrink-0" />
      <span>{copy.hero.previewDemo}</span>
    </button>
  );

  const previewDeckSlot = (
    <div className="mt-3.5 lg:mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      {/* 1. Advent Calendar Miniature Product Card */}
      <motion.button
        type="button"
        whileHover={prefersReducedMotion ? undefined : { y: -3 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        onClick={() => onOpenExplorer('demo-advent')}
        aria-label={`${v2.heroPreviews.adventTitle}: ${v2.heroPreviews.adventCta}`}
        className="group rounded-xl border p-3 text-left transition-shadow duration-150 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 flex flex-col justify-between gap-2.5"
        style={{
          backgroundColor: 'var(--app-surface)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div
          className="rounded-lg p-2 border flex items-center justify-between gap-1.5"
          style={{
            backgroundColor: 'var(--app-christmas-green)',
            borderColor: 'var(--app-accent)',
          }}
        >
          <div className="grid grid-cols-3 gap-1 flex-1" aria-hidden="true">
            <span className="h-5 rounded bg-white/15 border border-white/30 text-[9px] text-white flex items-center justify-center tabular-nums">
              10
            </span>
            <span className="h-5 rounded bg-white/15 border border-white/30 text-[9px] text-white flex items-center justify-center tabular-nums">
              11
            </span>
            <span
              className="h-5 rounded border text-[9px] font-semibold flex items-center justify-center tabular-nums"
              style={{
                backgroundColor: 'var(--app-primary)',
                borderColor: 'var(--app-accent)',
                color: 'var(--app-primary-fg)',
              }}
            >
              12
            </span>
          </div>
          <CalendarHeart className="w-4 h-4 shrink-0 text-white/90" aria-hidden="true" />
        </div>

        <div>
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-semibold truncate" style={{ color: 'var(--app-text)' }}>
              {v2.heroPreviews.adventTitle}
            </p>
            <ArrowRight
              className="w-3 h-3 shrink-0 opacity-60 group-hover:translate-x-0.5 transition-transform"
              style={{ color: 'var(--app-primary)' }}
              aria-hidden="true"
            />
          </div>
          <p className="mt-0.5 text-[11px] leading-snug line-clamp-2" style={{ color: 'var(--app-muted)' }}>
            {v2.heroPreviews.adventDesc}
          </p>
        </div>
      </motion.button>

      {/* 2. Memory Wall Miniature Product Card */}
      <motion.button
        type="button"
        whileHover={prefersReducedMotion ? undefined : { y: -3 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        onClick={() => onOpenExplorer('demo-memory-wall')}
        aria-label={`${v2.heroPreviews.wallTitle}: ${v2.heroPreviews.wallCta}`}
        className="group rounded-xl border p-3 text-left transition-shadow duration-150 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 flex flex-col justify-between gap-2.5"
        style={{
          backgroundColor: 'var(--app-surface)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div
          className="rounded-lg p-1.5 border flex items-center justify-between gap-1.5"
          style={{
            backgroundColor: 'var(--app-background)',
            borderColor: 'var(--app-border)',
          }}
        >
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span
              className="w-7 h-5 rounded-xs border p-0.5 -rotate-3 overflow-hidden shadow-2xs block"
              style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
            >
              <img
                src={DEMO_EXPERIENCE_LIST[1].image}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </span>
            <span
              className="w-7 h-5 rounded-xs border p-0.5 rotate-2 overflow-hidden shadow-2xs block"
              style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
            >
              <img
                src={DEMO_EXPERIENCE_LIST[5].image}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </span>
          </div>
          <Images className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} aria-hidden="true" />
        </div>

        <div>
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-semibold truncate" style={{ color: 'var(--app-text)' }}>
              {v2.heroPreviews.wallTitle}
            </p>
            <ArrowRight
              className="w-3 h-3 shrink-0 opacity-60 group-hover:translate-x-0.5 transition-transform"
              style={{ color: 'var(--app-primary)' }}
              aria-hidden="true"
            />
          </div>
          <p className="mt-0.5 text-[11px] leading-snug line-clamp-2" style={{ color: 'var(--app-muted)' }}>
            {v2.heroPreviews.wallDesc}
          </p>
        </div>
      </motion.button>

      {/* 3. Baby's First Year Miniature Product Card */}
      <motion.button
        type="button"
        whileHover={prefersReducedMotion ? undefined : { y: -3 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        onClick={() => onOpenExplorer('demo-baby')}
        aria-label={`${v2.heroPreviews.babyTitle}: ${v2.heroPreviews.babyCta}`}
        className="group rounded-xl border p-3 text-left transition-shadow duration-150 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 flex flex-col justify-between gap-2.5"
        style={{
          backgroundColor: 'var(--app-surface)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div
          className="rounded-lg p-1.5 border flex items-center justify-between gap-1.5"
          style={{
            backgroundColor: 'var(--app-soft-accent)',
            borderColor: 'var(--app-border)',
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-5 h-5 rounded-full overflow-hidden border shrink-0 block"
              style={{ borderColor: 'var(--app-primary)' }}
              aria-hidden="true"
            >
              <img
                src={DEMO_EXPERIENCE_LIST[2].image}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </span>
            <span className="text-[10px] font-medium truncate tabular-nums" style={{ color: 'var(--app-soft-accent-fg)' }}>
              {v2.heroPreviews.sampleMonthLabel}
            </span>
          </div>
          <Baby className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} aria-hidden="true" />
        </div>

        <div>
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-semibold truncate" style={{ color: 'var(--app-text)' }}>
              {v2.heroPreviews.babyTitle}
            </p>
            <ArrowRight
              className="w-3 h-3 shrink-0 opacity-60 group-hover:translate-x-0.5 transition-transform"
              style={{ color: 'var(--app-primary)' }}
              aria-hidden="true"
            />
          </div>
          <p className="mt-0.5 text-[11px] leading-snug line-clamp-2" style={{ color: 'var(--app-muted)' }}>
            {v2.heroPreviews.babyDesc}
          </p>
        </div>
      </motion.button>
    </div>
  );

  return (
    <BrandBannerStage
      bannerConfig={activeBanner}
      logoConfig={activeLogo}
      viewportMode="responsive"
      eyebrowText={eyebrowText}
      headlineOverride={headlineOverride}
      supportingOverride={supportingOverride}
      studioCaptionText={t('hero.studioCaption')}
      handwrittenCaptionText={t('hero.caption')}
      trustItems={[t('hero.trust1'), t('hero.trust2'), t('hero.trust3')]}
      actionsSlot={actionsSlot}
      previewDeckSlot={previewDeckSlot}
      imageOverlayButton={imageOverlayButton}
      heroFrameRef={heroFrameRef}
    />
  );
}

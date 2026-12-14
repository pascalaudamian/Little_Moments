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
import { BRAND } from '../../lib/brand';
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
        className="min-h-[48px] px-6 py-3 rounded-xl text-sm font-medium text-white inline-flex items-center justify-center gap-2.5 transition-all duration-150 hover:opacity-95 active:scale-[0.98] whitespace-nowrap shrink-0 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        style={{ backgroundColor: BRAND.palette.burgundy }}
      >
        <Sparkles className="w-4 h-4 shrink-0" />
        <span>{v2.smartCta.openWorkspace}</span>
        <ArrowRight className="w-4 h-4 shrink-0" />
      </button>

      <button
        type="button"
        onClick={onExploreExperiences}
        className="min-h-[48px] px-6 py-3 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors duration-150 hover:bg-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2"
        style={{
          borderColor: 'rgba(185, 145, 98, 0.72)',
          backgroundColor: 'rgba(233, 213, 197, 0.84)',
          color: BRAND.palette.charcoal,
        }}
      >
        <Compass className="w-4 h-4 shrink-0" style={{ color: BRAND.palette.burgundy }} />
        <span>{v2.smartCta.exploreExperiences}</span>
      </button>

      <PWAInstallButton variant="hero" />
    </>
  ) : (
    <>
      <button
        type="button"
        onClick={onSignUp}
        className="min-h-[48px] px-6 py-3 rounded-xl text-sm font-medium text-white inline-flex items-center justify-center gap-2.5 transition-all duration-150 hover:opacity-95 active:scale-[0.98] whitespace-nowrap shrink-0 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        style={{ backgroundColor: BRAND.palette.burgundy }}
      >
        <UserPlus className="w-4 h-4 shrink-0" />
        <span>{v2.smartCta.createStory}</span>
        <ArrowRight className="w-4 h-4 shrink-0" />
      </button>

      <button
        type="button"
        onClick={onExploreExperiences}
        className="min-h-[48px] px-6 py-3 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors duration-150 hover:bg-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2"
        style={{
          borderColor: 'rgba(185, 145, 98, 0.72)',
          backgroundColor: 'rgba(233, 213, 197, 0.84)',
          color: BRAND.palette.charcoal,
        }}
      >
        <Play className="w-3.5 h-3.5 shrink-0" style={{ color: BRAND.palette.burgundy }} />
        <span>{v2.smartCta.exploreLiveDemo}</span>
      </button>

      <PWAInstallButton variant="hero" />
    </>
  );

  const imageOverlayButton = (
    <button
      type="button"
      onClick={() => onOpenExplorer('demo-advent')}
      className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-[#FBF5EE] border border-[#E9D5C5]/45 bg-[#40312F]/70 backdrop-blur-xs inline-flex items-center gap-1.5 hover:bg-[#7D243B] transition-colors self-start sm:self-auto whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2"
    >
      <Eye className="w-3.5 h-3.5" />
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
          backgroundColor: BRAND.palette.white,
          borderColor: 'rgba(185, 145, 98, 0.45)',
        }}
      >
        <div
          className="rounded-lg p-2 border flex items-center justify-between gap-1.5"
          style={{
            backgroundColor: '#184A32',
            borderColor: '#C99A3B',
          }}
        >
          <div className="grid grid-cols-3 gap-1 flex-1" aria-hidden="true">
            <span className="h-5 rounded bg-[#FAF5EB]/15 border border-[#C99A3B]/45 text-[9px] text-[#FBF5EE] flex items-center justify-center tabular-nums">
              10
            </span>
            <span className="h-5 rounded bg-[#FAF5EB]/15 border border-[#C99A3B]/45 text-[9px] text-[#FBF5EE] flex items-center justify-center tabular-nums">
              11
            </span>
            <span className="h-5 rounded bg-[#7D243B] border border-[#D4A53E] text-[9px] font-semibold text-white flex items-center justify-center tabular-nums">
              12
            </span>
          </div>
          <CalendarHeart className="w-4 h-4 shrink-0 text-[#E9C98E]" aria-hidden="true" />
        </div>

        <div>
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-semibold truncate" style={{ color: BRAND.palette.charcoal }}>
              {v2.heroPreviews.adventTitle}
            </p>
            <ArrowRight
              className="w-3 h-3 shrink-0 opacity-60 group-hover:translate-x-0.5 transition-transform"
              style={{ color: BRAND.palette.burgundy }}
              aria-hidden="true"
            />
          </div>
          <p className="mt-0.5 text-[11px] leading-snug line-clamp-2" style={{ color: BRAND.palette.muted }}>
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
          backgroundColor: BRAND.palette.white,
          borderColor: 'rgba(185, 145, 98, 0.45)',
        }}
      >
        <div
          className="rounded-lg p-1.5 border flex items-center justify-between gap-1.5"
          style={{
            backgroundColor: '#FBF5EE',
            borderColor: 'rgba(185, 145, 98, 0.42)',
          }}
        >
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="w-7 h-5 rounded-xs bg-white border border-[#DFCBB9] p-0.5 -rotate-3 overflow-hidden shadow-2xs block">
              <img
                src={DEMO_EXPERIENCE_LIST[1].image}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </span>
            <span className="w-7 h-5 rounded-xs bg-white border border-[#DFCBB9] p-0.5 rotate-2 overflow-hidden shadow-2xs block">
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
          <Images className="w-4 h-4 shrink-0" style={{ color: BRAND.palette.burgundy }} aria-hidden="true" />
        </div>

        <div>
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-semibold truncate" style={{ color: BRAND.palette.charcoal }}>
              {v2.heroPreviews.wallTitle}
            </p>
            <ArrowRight
              className="w-3 h-3 shrink-0 opacity-60 group-hover:translate-x-0.5 transition-transform"
              style={{ color: BRAND.palette.burgundy }}
              aria-hidden="true"
            />
          </div>
          <p className="mt-0.5 text-[11px] leading-snug line-clamp-2" style={{ color: BRAND.palette.muted }}>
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
          backgroundColor: BRAND.palette.white,
          borderColor: 'rgba(185, 145, 98, 0.45)',
        }}
      >
        <div
          className="rounded-lg p-1.5 border flex items-center justify-between gap-1.5"
          style={{
            backgroundColor: '#F6F2FA',
            borderColor: '#D6CCE6',
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-5 h-5 rounded-full overflow-hidden border border-[#8A79B8] shrink-0 block" aria-hidden="true">
              <img
                src={DEMO_EXPERIENCE_LIST[2].image}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </span>
            <span className="text-[10px] font-medium truncate tabular-nums" style={{ color: '#4B3E70' }}>
              {v2.heroPreviews.sampleMonthLabel}
            </span>
          </div>
          <Baby className="w-4 h-4 shrink-0" style={{ color: '#6E5AA3' }} aria-hidden="true" />
        </div>

        <div>
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-semibold truncate" style={{ color: BRAND.palette.charcoal }}>
              {v2.heroPreviews.babyTitle}
            </p>
            <ArrowRight
              className="w-3 h-3 shrink-0 opacity-60 group-hover:translate-x-0.5 transition-transform"
              style={{ color: BRAND.palette.burgundy }}
              aria-hidden="true"
            />
          </div>
          <p className="mt-0.5 text-[11px] leading-snug line-clamp-2" style={{ color: BRAND.palette.muted }}>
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

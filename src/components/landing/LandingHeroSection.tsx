import { useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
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
import {
  DEMO_EXPERIENCE_LIST,
  STORYNORA_HERO_IMAGE,
  type DemoRouteKey,
} from '../../data/demoExperiences';
import { BRAND } from '../../lib/brand';
import { useI18n } from '../../lib/i18n';
import { getLandingCopy } from '../../lib/landingI18n';
import { getLandingV2Copy } from '../../lib/landingV2I18n';
import { BrandMark } from '../BrandMark';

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
  const prefersReducedMotion = useReducedMotion();
  const [heroImgError, setHeroImgError] = useState(false);

  const heroFrameRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: heroFrameRef,
    offset: ['start start', 'end start'],
  });
  const imageParallaxY = useTransform(scrollYProgress, [0, 1], [0, prefersReducedMotion ? 0 : 18]);

  return (
    <section
      className="relative overflow-hidden border-b"
      style={{
        background:
          'radial-gradient(circle at 86% 14%, rgba(233, 213, 197, 0.56) 0%, rgba(251, 245, 238, 0) 58%)',
        borderColor: 'rgba(185, 145, 98, 0.24)',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-12 sm:pt-14 sm:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Editorial Headline & Smart Conversion CTAs */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-center"
          >
            <p
              className="text-xs sm:text-[13px] font-medium tracking-[0.14em] uppercase"
              style={{ color: BRAND.palette.burgundy }}
            >
              {t('hero.eyebrow')}
            </p>

            <h1
              className="mt-3.5 font-serif-display text-4xl sm:text-5xl lg:text-[3.7rem] font-medium leading-[1.05] tracking-tight"
              style={{ color: BRAND.palette.charcoal, textWrap: 'balance' }}
            >
              {t('hero.headline')}
            </h1>

            <p
              className="mt-5 text-base sm:text-lg leading-relaxed max-w-xl"
              style={{ color: BRAND.palette.muted }}
            >
              {t('hero.description')}
            </p>

            {/* Smart Authentication-Aware CTAs */}
            <div className="mt-7 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              {isAuthenticated ? (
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
                      backgroundColor: 'rgba(233, 213, 197, 0.44)',
                      color: BRAND.palette.charcoal,
                    }}
                  >
                    <Compass className="w-4 h-4 shrink-0" style={{ color: BRAND.palette.burgundy }} />
                    <span>{v2.smartCta.exploreExperiences}</span>
                  </button>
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
                      backgroundColor: 'rgba(233, 213, 197, 0.44)',
                      color: BRAND.palette.charcoal,
                    }}
                  >
                    <Play className="w-3.5 h-3.5 shrink-0" style={{ color: BRAND.palette.burgundy }} />
                    <span>{v2.smartCta.exploreLiveDemo}</span>
                  </button>
                </>
              )}
            </div>

            <div
              className="mt-7 pt-5 border-t flex flex-wrap items-center gap-x-4 gap-y-2 text-xs"
              style={{ borderColor: 'rgba(185, 145, 98, 0.34)', color: BRAND.palette.muted }}
            >
              <span>{t('hero.trust1')}</span>
              <span aria-hidden="true" style={{ color: BRAND.palette.gold }}>
                ·
              </span>
              <span>{t('hero.trust2')}</span>
              <span aria-hidden="true" style={{ color: BRAND.palette.gold }}>
                ·
              </span>
              <span>{t('hero.trust3')}</span>
            </div>
          </motion.div>

          {/* Right Column: Editorial Family Photo + 3 Recognizable Product Preview Cards */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 relative"
          >
            <div
              ref={heroFrameRef}
              className="relative w-full rounded-2xl border overflow-hidden aspect-[4/3] sm:aspect-[16/12] lg:aspect-[5/4.2]"
              style={{
                backgroundColor: BRAND.palette.white,
                borderColor: 'rgba(185, 145, 98, 0.45)',
                boxShadow: '0 26px 54px -28px rgba(64, 49, 47, 0.35)',
              }}
            >
              {!heroImgError ? (
                <motion.div
                  style={{ y: imageParallaxY }}
                  className="w-full h-full scale-[1.06] origin-center"
                >
                  <img
                    src={STORYNORA_HERO_IMAGE}
                    width={1200}
                    height={896}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    alt="Warm multi-generational family laughing together on a sunlit linen sofa"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover"
                  />
                </motion.div>
              ) : (
                <div
                  className="w-full h-full flex flex-col items-center justify-center p-8 text-center"
                  style={{ backgroundColor: BRAND.palette.blush }}
                >
                  <BrandMark variant="wordmark" tone="dark" size="lg" />
                  <p className="mt-2 text-xs tracking-[0.14em] uppercase" style={{ color: BRAND.palette.muted }}>
                    {BRAND.tagline}
                  </p>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1F1513]/92 via-[#1F1513]/58 to-transparent p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#E9D5C5]">
                    {t('hero.studioCaption')}
                  </p>
                  <p className="font-handwritten text-2xl sm:text-3xl text-[#FBF5EE]">
                    {t('hero.caption')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenExplorer('demo-advent')}
                  className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-[#FBF5EE] border border-[#E9D5C5]/45 bg-[#40312F]/70 backdrop-blur-xs inline-flex items-center gap-1.5 hover:bg-[#7D243B] transition-colors self-start sm:self-auto whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{copy.hero.previewDemo}</span>
                </button>
              </div>
            </div>

            {/* 3 Recognizable Interactive Product Preview Cards */}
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
                {/* Miniature Numbered Calendar Grid Visual */}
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
                {/* Miniature Polaroid Board Visual */}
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
                {/* Miniature Monthly Milestone Visual */}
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
          </motion.div>
        </div>
      </div>
    </section>
  );
}

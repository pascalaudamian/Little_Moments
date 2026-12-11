import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Baby,
  CalendarHeart,
  Eye,
  Images,
  Play,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { STORYNORA_HERO_IMAGE, type DemoRouteKey } from '../../data/demoExperiences';
import { BRAND } from '../../lib/brand';
import { useI18n } from '../../lib/i18n';
import { getLandingCopy } from '../../lib/landingI18n';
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
  const prefersReducedMotion = useReducedMotion();
  const [heroImgError, setHeroImgError] = useState(false);
  const [heroAdventPeek, setHeroAdventPeek] = useState(false);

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
          {/* Left Column: Editorial Headline & Primary Conversion */}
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

            <div className="mt-7 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="min-h-[48px] px-6 py-3 rounded-xl text-sm font-medium text-white inline-flex items-center justify-center gap-2.5 transition-all duration-150 hover:opacity-95 active:scale-[0.98] whitespace-nowrap shrink-0 shadow-sm"
                  style={{ backgroundColor: BRAND.palette.burgundy }}
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{t('cta.openWorkspace')}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSignUp}
                  className="min-h-[48px] px-6 py-3 rounded-xl text-sm font-medium text-white inline-flex items-center justify-center gap-2.5 transition-all duration-150 hover:opacity-95 active:scale-[0.98] whitespace-nowrap shrink-0 shadow-sm"
                  style={{ backgroundColor: BRAND.palette.burgundy }}
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>{copy.header.createStory}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              )}

              <button
                type="button"
                onClick={onExploreExperiences}
                className="min-h-[48px] px-6 py-3 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors duration-150 hover:bg-white whitespace-nowrap shrink-0"
                style={{
                  borderColor: 'rgba(185, 145, 98, 0.72)',
                  backgroundColor: 'rgba(233, 213, 197, 0.44)',
                  color: BRAND.palette.charcoal,
                }}
              >
                <Play className="w-3.5 h-3.5 shrink-0" style={{ color: BRAND.palette.burgundy }} />
                <span>{t('cta.exploreLiveDemo')}</span>
              </button>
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

          {/* Right Column: Warm Editorial Family Photo + Interactive Mini Preview Cards */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 relative"
          >
            <div
              className="relative w-full rounded-2xl border overflow-hidden aspect-[4/3] sm:aspect-[16/12] lg:aspect-[5/4.4]"
              style={{
                backgroundColor: BRAND.palette.white,
                borderColor: 'rgba(185, 145, 98, 0.45)',
                boxShadow: '0 26px 54px -28px rgba(64, 49, 47, 0.35)',
              }}
            >
              {!heroImgError ? (
                <img
                  src={STORYNORA_HERO_IMAGE}
                  alt="Warm multi-generational family laughing together on a sunlit linen sofa"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover"
                />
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

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1F1513]/92 via-[#1F1513]/55 to-transparent p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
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
                  className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-[#FBF5EE] border border-[#E9D5C5]/45 bg-[#40312F]/65 backdrop-blur-xs inline-flex items-center gap-1.5 hover:bg-[#7D243B] transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{copy.hero.previewDemo}</span>
                </button>
              </div>
            </div>

            {/* Interactive Preview Cards Strip (Floats crisply at edges on lg+, neat 3-card row below on smaller screens) */}
            <div className="mt-3.5 lg:mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* Mini Card 1: Interactive Advent Peek */}
              <button
                type="button"
                onClick={() => {
                  if (!heroAdventPeek) {
                    setHeroAdventPeek(true);
                  } else {
                    onOpenExplorer('demo-advent');
                  }
                }}
                className="rounded-xl border p-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2"
                style={{
                  backgroundColor: heroAdventPeek ? '#FDF8F1' : BRAND.palette.white,
                  borderColor: heroAdventPeek ? BRAND.palette.burgundy : 'rgba(185, 145, 98, 0.42)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-[0.1em]" style={{ color: BRAND.palette.burgundy }}>
                    {heroAdventPeek ? '12 · Opened' : '01 · Advent'}
                  </span>
                  <CalendarHeart className="w-3.5 h-3.5 shrink-0" style={{ color: BRAND.palette.burgundy }} />
                </div>
                <p className="mt-1 text-xs font-semibold truncate" style={{ color: BRAND.palette.charcoal }}>
                  {heroAdventPeek ? 'Cinnamon Tea & Lullaby' : copy.hero.floatingAdventTitle}
                </p>
                <p className="mt-0.5 text-[11px] truncate" style={{ color: BRAND.palette.muted }}>
                  {heroAdventPeek ? 'Tap again to open all 24 doors' : copy.hero.floatingAdventSub}
                </p>
              </button>

              {/* Mini Card 2: Memory Wall */}
              <button
                type="button"
                onClick={() => onOpenExplorer('demo-memory-wall')}
                className="rounded-xl border p-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2"
                style={{
                  backgroundColor: BRAND.palette.white,
                  borderColor: 'rgba(185, 145, 98, 0.42)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-[0.1em]" style={{ color: BRAND.palette.gold }}>
                    02 · Wall
                  </span>
                  <Images className="w-3.5 h-3.5 shrink-0" style={{ color: BRAND.palette.burgundy }} />
                </div>
                <p className="mt-1 text-xs font-semibold truncate" style={{ color: BRAND.palette.charcoal }}>
                  {copy.hero.floatingWallTitle}
                </p>
                <p className="mt-0.5 text-[11px] truncate" style={{ color: BRAND.palette.muted }}>
                  {copy.hero.floatingWallSub}
                </p>
              </button>

              {/* Mini Card 3: Baby's First Year */}
              <button
                type="button"
                onClick={() => onOpenExplorer('demo-baby')}
                className="rounded-xl border p-3 text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2"
                style={{
                  backgroundColor: BRAND.palette.white,
                  borderColor: 'rgba(185, 145, 98, 0.42)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-[0.1em]" style={{ color: BRAND.palette.burgundy }}>
                    03 · Baby
                  </span>
                  <Baby className="w-3.5 h-3.5 shrink-0" style={{ color: BRAND.palette.burgundy }} />
                </div>
                <p className="mt-1 text-xs font-semibold truncate" style={{ color: BRAND.palette.charcoal }}>
                  {copy.hero.floatingBabyTitle}
                </p>
                <p className="mt-0.5 text-[11px] truncate" style={{ color: BRAND.palette.muted }}>
                  {copy.hero.floatingBabySub}
                </p>
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Baby,
  BookOpen,
  CalendarHeart,
  Clock,
  Eye,
  Globe,
  Heart,
  Images,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  DEMO_EXPERIENCE_LIST,
  DEMO_STORY_IMAGE,
  STORYNORA_HERO_IMAGE,
  type DemoRouteKey,
} from '../data/demoExperiences';
import { LANGUAGE_OPTIONS, useI18n, type SupportedLanguage } from '../lib/i18n';
import { BRAND } from '../lib/brand';
import { BrandMark } from './BrandMark';

interface PlatformLandingPageProps {
  isAuthenticated: boolean;
  onSignIn: () => void;
  onSignUp: () => void;
  onOpenWorkspace: () => void;
  onOpenDemo: (route: DemoRouteKey) => void;
}

const EXPERIENCE_ICONS: Record<DemoRouteKey, typeof CalendarHeart> = {
  'demo-advent': CalendarHeart,
  'demo-memory-wall': Images,
  'demo-baby': Baby,
  'demo-time-capsule': Clock,
  'demo-weddings': Heart,
  'demo-birthdays': BookOpen,
};

const EXPERIENCE_TRANSLATION_KEYS: Record<DemoRouteKey, { titleKey: string; descKey: string }> = {
  'demo-advent': { titleKey: 'exp.advent.title', descKey: 'exp.advent.desc' },
  'demo-memory-wall': { titleKey: 'exp.wall.title', descKey: 'exp.wall.desc' },
  'demo-baby': { titleKey: 'exp.baby.title', descKey: 'exp.baby.desc' },
  'demo-time-capsule': { titleKey: 'exp.capsule.title', descKey: 'exp.capsule.desc' },
  'demo-weddings': { titleKey: 'exp.wedding.title', descKey: 'exp.wedding.desc' },
  'demo-birthdays': { titleKey: 'exp.birthday.title', descKey: 'exp.birthday.desc' },
};

const HOW_IT_WORKS_STEPS = [
  {
    number: '01',
    title: 'Choose Your Keepsake Experience',
    description:
      'Open an Advent Calendar, collaborative Memory Wall, Baby’s First Year journal, Wedding Guestbook, Celebration Book, or Sealed Time Capsule.',
  },
  {
    number: '02',
    title: 'Invite Family & Close Friends Privately',
    description:
      'Collaborate through private invitation links or wedding QR guestbook cards with Owner, Editor, and Viewer permissions per keepsake.',
  },
  {
    number: '03',
    title: 'Keep, Relive & Print Across Generations',
    description:
      'Preserve high-resolution photographs, voice wishes, handwritten notes, and export heirloom PDF keepsake books whenever you wish.',
  },
];

const PRIVACY_PILLARS = [
  {
    icon: Lock,
    title: 'Private by Default',
    description:
      'Zero public discovery feeds or ad-driven algorithms. Every family workspace starts completely private and stays isolated from other accounts.',
  },
  {
    icon: UserCheck,
    title: 'Per-Keepsake Permissions',
    description:
      'Fine-grained Owner, Editor, and Viewer roles ensure grandparents can enjoy, parents can curate, and weddings can moderate guest uploads.',
  },
  {
    icon: ShieldCheck,
    title: 'Signed Media & Locked Vaults',
    description:
      'Uploaded memories remain secured in private object storage accessed via short-lived signed URLs, while Time Capsules stay sealed until unlock date.',
  },
];

type FooterInfoModalType = 'privacy' | 'terms' | 'contact' | null;

export function PlatformLandingPage({
  isAuthenticated,
  onSignIn,
  onSignUp,
  onOpenWorkspace,
  onOpenDemo,
}: PlatformLandingPageProps) {
  const { language, setLanguage, t } = useI18n();
  const [heroImgError, setHeroImgError] = useState(false);
  const [storyImgError, setStoryImgError] = useState(false);
  const [expandedPreviewRoute, setExpandedPreviewRoute] = useState<DemoRouteKey | null>(null);
  const [infoModal, setInfoModal] = useState<FooterInfoModalType>(null);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      className="relative z-20"
      style={{
        backgroundColor: BRAND.palette.ivory,
        color: BRAND.palette.charcoal,
      }}
    >
      {/* A. Editorial Split Hero */}
      <section
        className="relative overflow-hidden border-b"
        style={{
          background:
            'radial-gradient(circle at 88% 12%, rgba(233, 213, 197, 0.52) 0%, rgba(251, 245, 238, 0) 56%)',
          borderColor: 'rgba(185, 145, 98, 0.22)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-9 pb-14 sm:pt-14 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-9 lg:gap-12 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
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
                className="mt-3.5 font-serif-display text-4xl sm:text-5xl lg:text-[3.65rem] font-medium leading-[1.06] tracking-tight"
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
                    className="min-h-[48px] px-6 py-3 rounded-xl text-sm font-medium text-white inline-flex items-center justify-center gap-2.5 transition-all duration-150 hover:opacity-95 active:scale-[0.98] whitespace-nowrap shrink-0"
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
                    className="min-h-[48px] px-6 py-3 rounded-xl text-sm font-medium text-white inline-flex items-center justify-center gap-2.5 transition-all duration-150 hover:opacity-95 active:scale-[0.98] whitespace-nowrap shrink-0"
                    style={{ backgroundColor: BRAND.palette.burgundy }}
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>{t('cta.createAccount')}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => scrollToSection('experiences')}
                  className="min-h-[48px] px-6 py-3 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors duration-150 hover:bg-white whitespace-nowrap shrink-0"
                  style={{
                    borderColor: 'rgba(185, 145, 98, 0.72)',
                    backgroundColor: 'rgba(233, 213, 197, 0.42)',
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

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex"
            >
              <div
                className="relative w-full rounded-2xl border overflow-hidden aspect-[16/11] sm:aspect-[4/3] lg:aspect-auto lg:min-h-[440px] lg:h-full"
                style={{
                  backgroundColor: BRAND.palette.white,
                  borderColor: 'rgba(185, 145, 98, 0.45)',
                  boxShadow: '0 24px 52px -28px rgba(64, 49, 47, 0.34)',
                }}
              >
                {!heroImgError ? (
                  <img
                    src={STORYNORA_HERO_IMAGE}
                    alt="Warm multi-generational family keepsake celebration captured in golden editorial light"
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
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#2A1D1B]/85 via-[#2A1D1B]/35 to-transparent p-6 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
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
                    onClick={() => onOpenDemo('demo-advent')}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-medium text-[#FBF5EE] border border-[#E9D5C5]/45 bg-[#40312F]/55 backdrop-blur-xs inline-flex items-center gap-1.5 hover:bg-[#7D243B] transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview Demo</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* B. Experience Discovery Showcase (6 Interactive Demos) */}
      <section id="experiences" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-18">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="max-w-2xl">
            <p
              className="text-xs font-medium uppercase tracking-[0.14em]"
              style={{ color: BRAND.palette.gold }}
            >
              {t('landing.expEyebrow')}
            </p>
            <h2
              className="mt-2 font-serif-display text-3xl sm:text-4xl font-medium"
              style={{ color: BRAND.palette.charcoal, textWrap: 'balance' }}
            >
              {t('landing.expHeading')}
            </h2>
            <p className="mt-2 text-sm sm:text-base leading-relaxed" style={{ color: BRAND.palette.muted }}>
              {t('landing.expSubheading')}
            </p>
          </div>
          <p className="text-xs" style={{ color: BRAND.palette.muted }}>
            Select any experience to try an isolated interactive demo
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
          {DEMO_EXPERIENCE_LIST.map((item, idx) => {
            const Icon = EXPERIENCE_ICONS[item.route];
            const keys = EXPERIENCE_TRANSLATION_KEYS[item.route];
            const localizedTitle = keys ? t(keys.titleKey) : item.title;
            const localizedDesc = keys ? t(keys.descKey) : item.description;
            const isPreviewExpanded = expandedPreviewRoute === item.route;
            const isBlushTint = idx % 2 === 1;

            return (
              <motion.article
                key={item.route}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.32, delay: idx * 0.04 }}
                className="group rounded-2xl border overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:shadow-lg"
                style={{
                  backgroundColor: isBlushTint ? 'rgba(233, 213, 197, 0.28)' : BRAND.palette.white,
                  borderColor: 'rgba(185, 145, 98, 0.36)',
                }}
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenDemo(item.route)}
                    className="relative w-full aspect-[4/3] overflow-hidden block text-left focus-visible:outline-none focus-visible:ring-2"
                    aria-label={`Explore ${localizedTitle} interactive demo`}
                  >
                    <img
                      src={item.image}
                      alt={item.imageAlt}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#2A1D1B]/78 via-[#2A1D1B]/20 to-transparent" />
                    <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-2 text-white">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[#E9D5C5]">
                          {item.indexLabel} · {item.category}
                        </p>
                        <h3 className="font-serif-display text-2xl font-medium leading-tight transition-transform duration-200 group-hover:translate-x-0.5">
                          {localizedTitle}
                        </h3>
                      </div>
                      <Icon className="w-4 h-4 shrink-0 text-[#E9D5C5]" />
                    </div>
                  </button>

                  <div className="p-5 space-y-3">
                    <p className="text-sm leading-relaxed" style={{ color: BRAND.palette.muted }}>
                      {localizedDesc}
                    </p>

                    <p
                      className="text-xs font-medium flex items-center gap-1.5"
                      style={{ color: BRAND.palette.gold }}
                    >
                      <Play className="w-3 h-3 shrink-0" />
                      <span>{item.interactiveCue}</span>
                    </p>

                    <AnimatePresence>
                      {isPreviewExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.18 }}
                          className="overflow-hidden"
                        >
                          <div
                            className="pt-2.5 mt-1 border-t space-y-1 text-xs"
                            style={{
                              borderColor: 'rgba(185, 145, 98, 0.28)',
                              color: BRAND.palette.charcoal,
                            }}
                          >
                            {item.previewHighlights.map((highlight) => (
                              <p key={highlight}>· {highlight}</p>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                <div
                  className="px-5 py-3.5 border-t flex items-center justify-between gap-2"
                  style={{ borderColor: 'rgba(185, 145, 98, 0.25)' }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedPreviewRoute((cur) => (cur === item.route ? null : item.route))
                    }
                    className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors hover:bg-[#E9D5C5]/35 whitespace-nowrap shrink-0"
                    style={{ color: BRAND.palette.muted }}
                  >
                    {isPreviewExpanded ? 'Hide Highlights' : 'Quick Preview'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenDemo(item.route)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium text-white inline-flex items-center gap-1.5 transition-opacity hover:opacity-95 whitespace-nowrap shrink-0"
                    style={{ backgroundColor: BRAND.palette.burgundy }}
                  >
                    <span>{t('cta.exploreDemo')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* C. How STORYNORA Works */}
      <section
        id="how-it-works"
        className="border-y"
        style={{
          backgroundColor: BRAND.palette.white,
          borderColor: 'rgba(185, 145, 98, 0.28)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-18 space-y-10">
          <div className="max-w-2xl">
            <p
              className="text-xs font-medium uppercase tracking-[0.14em]"
              style={{ color: BRAND.palette.burgundy }}
            >
              {t('landing.howEyebrow')}
            </p>
            <h2
              className="mt-2 font-serif-display text-3xl sm:text-4xl font-medium"
              style={{ color: BRAND.palette.charcoal, textWrap: 'balance' }}
            >
              {t('landing.howHeading')}
            </h2>
          </div>

          <div className="relative">
            <div
              aria-hidden="true"
              className="hidden md:block absolute top-6 left-10 right-10 h-px"
              style={{ backgroundColor: 'rgba(185, 145, 98, 0.45)' }}
            />
            <div
              aria-hidden="true"
              className="md:hidden absolute top-6 bottom-6 left-6 w-px"
              style={{ backgroundColor: 'rgba(185, 145, 98, 0.45)' }}
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative z-10">
              {HOW_IT_WORKS_STEPS.map((step, idx) => (
                <motion.div
                  key={step.number}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.3, delay: idx * 0.08 }}
                  className="pl-16 md:pl-0 relative"
                >
                  <div
                    className="w-12 h-12 rounded-full border flex items-center justify-center font-serif-display text-xl font-medium tabular-nums absolute left-0 top-0 md:static md:mb-4"
                    style={{
                      backgroundColor: BRAND.palette.ivory,
                      borderColor: BRAND.palette.gold,
                      color: BRAND.palette.burgundy,
                    }}
                  >
                    {step.number}
                  </div>
                  <h3
                    className="font-serif-display text-2xl font-medium"
                    style={{ color: BRAND.palette.charcoal }}
                  >
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: BRAND.palette.muted }}>
                    {step.description}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* D. Emotional Family Storytelling Section */}
      <section
        id="story"
        style={{ backgroundColor: 'rgba(233, 213, 197, 0.42)' }}
        className="border-b border-[rgba(185,145,98,0.28)]"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-18">
          <div
            className="rounded-2xl border overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
            style={{
              backgroundColor: BRAND.palette.white,
              borderColor: 'rgba(185, 145, 98, 0.4)',
            }}
          >
            <div className="lg:col-span-5 relative min-h-[260px]">
              {!storyImgError ? (
                <img
                  src={DEMO_STORY_IMAGE}
                  alt="Heirloom brass keepsake resting beside an ivory silk ribbon"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setStoryImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center p-10"
                  style={{ backgroundColor: BRAND.palette.ivory }}
                >
                  <Heart className="w-10 h-10" style={{ color: BRAND.palette.burgundy }} />
                </div>
              )}
            </div>

            <div className="lg:col-span-7 p-7 sm:p-10 lg:p-12 flex flex-col justify-center">
              <p
                className="text-xs font-medium uppercase tracking-[0.14em]"
                style={{ color: BRAND.palette.gold }}
              >
                {t('landing.storyEyebrow')}
              </p>
              <h2
                className="mt-2 font-serif-display text-3xl sm:text-4xl font-medium"
                style={{ color: BRAND.palette.charcoal, textWrap: 'balance' }}
              >
                {t('landing.storyHeading')}
              </h2>
              <p className="mt-3 text-sm sm:text-base leading-relaxed" style={{ color: BRAND.palette.muted }}>
                {t('landing.storyBody')}
              </p>

              <p
                className="mt-4 font-serif-italic text-lg"
                style={{ color: BRAND.palette.burgundy }}
              >
                “{BRAND.tagline}”
              </p>

              <div
                className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs"
                style={{ color: BRAND.palette.muted }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" style={{ color: BRAND.palette.burgundy }} />
                  Owner, Editor &amp; Viewer roles
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" style={{ color: BRAND.palette.burgundy }} />
                  Printable PDF keepsake books
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" style={{ color: BRAND.palette.burgundy }} />
                  Server-locked Time Capsules
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* E. Privacy & Trust Section */}
      <section
        id="privacy"
        className="border-b"
        style={{
          backgroundColor: BRAND.palette.white,
          borderColor: 'rgba(185, 145, 98, 0.28)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16 space-y-8">
          <div className="max-w-2xl">
            <p
              className="text-xs font-medium uppercase tracking-[0.14em]"
              style={{ color: BRAND.palette.burgundy }}
            >
              {t('landing.trustEyebrow')}
            </p>
            <h2
              className="mt-2 font-serif-display text-3xl sm:text-4xl font-medium"
              style={{ color: BRAND.palette.charcoal, textWrap: 'balance' }}
            >
              {t('landing.trustHeading')}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PRIVACY_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-2xl border p-6 space-y-3"
                  style={{
                    backgroundColor: BRAND.palette.ivory,
                    borderColor: 'rgba(185, 145, 98, 0.34)',
                  }}
                >
                  <div
                    className="w-10 h-10 rounded-xl border flex items-center justify-center"
                    style={{
                      backgroundColor: BRAND.palette.white,
                      borderColor: 'rgba(185, 145, 98, 0.45)',
                    }}
                  >
                    <Icon className="w-4 h-4" style={{ color: BRAND.palette.burgundy }} />
                  </div>
                  <h3
                    className="font-serif-display text-2xl font-medium"
                    style={{ color: BRAND.palette.charcoal }}
                  >
                    {pillar.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: BRAND.palette.muted }}>
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* F. Final Account Creation CTA */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-18 text-center">
        <div className="max-w-2xl mx-auto space-y-5">
          <p
            className="text-xs font-medium uppercase tracking-[0.14em]"
            style={{ color: BRAND.palette.burgundy }}
          >
            {t('landing.finalEyebrow')}
          </p>
          <h2
            className="font-serif-display text-4xl sm:text-5xl font-medium leading-tight"
            style={{ color: BRAND.palette.charcoal, textWrap: 'balance' }}
          >
            {t('landing.finalHeading')}
          </h2>
          <p className="text-sm sm:text-base leading-relaxed" style={{ color: BRAND.palette.muted }}>
            {t('landing.finalBody')}
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={onOpenWorkspace}
                className="min-h-[48px] px-7 py-3 rounded-xl text-sm font-medium text-white inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                style={{ backgroundColor: BRAND.palette.burgundy }}
              >
                <span>{t('cta.openWorkspace')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignUp}
                className="min-h-[48px] px-7 py-3 rounded-xl text-sm font-medium text-white inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                style={{ backgroundColor: BRAND.palette.burgundy }}
              >
                <span>{t('cta.createAccount')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => scrollToSection('experiences')}
              className="min-h-[48px] px-6 py-3 rounded-xl border text-sm font-medium whitespace-nowrap shrink-0"
              style={{
                borderColor: 'rgba(185, 145, 98, 0.72)',
                backgroundColor: BRAND.palette.white,
                color: BRAND.palette.charcoal,
              }}
            >
              {t('cta.exploreExperiences')}
            </button>
          </div>
        </div>
      </section>

      {/* G. Refined Editorial Footer */}
      <footer
        className="border-t"
        style={{
          backgroundColor: 'rgba(233, 213, 197, 0.45)',
          borderColor: 'rgba(185, 145, 98, 0.35)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <BrandMark variant="wordmark" tone="dark" size="md" />
              <p
                className="mt-1.5 text-[11px] uppercase tracking-[0.14em]"
                style={{ color: BRAND.palette.muted }}
              >
                {t('brand.tagline')}
              </p>
            </div>

            <nav
              aria-label="Footer links"
              className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium"
              style={{ color: BRAND.palette.charcoal }}
            >
              <button
                type="button"
                onClick={() => scrollToSection('story')}
                className="hover:underline whitespace-nowrap shrink-0"
              >
                {t('footer.about')}
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('experiences')}
                className="hover:underline whitespace-nowrap shrink-0"
              >
                {t('cta.exploreExperiences')}
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('privacy')}
                className="hover:underline whitespace-nowrap shrink-0"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('terms')}
                className="hover:underline whitespace-nowrap shrink-0"
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('contact')}
                className="hover:underline whitespace-nowrap shrink-0"
              >
                Contact
              </button>
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="hover:underline whitespace-nowrap shrink-0"
                  style={{ color: BRAND.palette.burgundy }}
                >
                  {t('nav.signIn')}
                </button>
              )}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <Globe className="w-4 h-4" style={{ color: BRAND.palette.burgundy }} />
              <label htmlFor="landing-language-select" className="sr-only">
                Language
              </label>
              <select
                id="landing-language-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="min-h-[36px] px-3 py-1 rounded-lg border text-xs font-medium"
                style={{
                  backgroundColor: BRAND.palette.white,
                  borderColor: 'rgba(185, 145, 98, 0.55)',
                  color: BRAND.palette.charcoal,
                }}
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            className="pt-5 border-t flex flex-col sm:flex-row items-center justify-between gap-2 text-xs"
            style={{
              borderColor: 'rgba(185, 145, 98, 0.28)',
              color: BRAND.palette.muted,
            }}
          >
            <p>
              © {new Date().getFullYear()} {BRAND.name} · {t('footer.copyright')}
            </p>
            <p>{t('footer.demoNote')}</p>
          </div>
        </div>
      </footer>

      {/* Footer Info Modal (Privacy / Terms / Contact) */}
      <AnimatePresence>
        {infoModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setInfoModal(null)}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border p-6 space-y-4 shadow-2xl"
              style={{
                backgroundColor: BRAND.palette.ivory,
                borderColor: 'rgba(185, 145, 98, 0.55)',
                color: BRAND.palette.charcoal,
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-serif-display text-2xl font-medium">
                  {infoModal === 'privacy'
                    ? 'STORYNORA Privacy & Isolation'
                    : infoModal === 'terms'
                    ? 'STORYNORA Platform Terms'
                    : 'Contact STORYNORA'}
                </h3>
                <button
                  type="button"
                  onClick={() => setInfoModal(null)}
                  aria-label="Close modal"
                  className="min-h-[36px] min-w-[36px] rounded-lg border flex items-center justify-center"
                  style={{
                    borderColor: 'rgba(185, 145, 98, 0.55)',
                    backgroundColor: BRAND.palette.white,
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {infoModal === 'privacy' && (
                <p className="text-sm leading-relaxed" style={{ color: BRAND.palette.muted }}>
                  Every calendar, memory wall, milestone journal, wedding guestbook, and time capsule
                  in STORYNORA is private by default and scoped strictly to its owner and invited
                  collaborators via per-resource authorization and signed media URLs. Public demo
                  routes display isolated fictional sample content only.
                </p>
              )}
              {infoModal === 'terms' && (
                <p className="text-sm leading-relaxed" style={{ color: BRAND.palette.muted }}>
                  You retain full ownership of every photograph, audio wish, and written memory you
                  store in your STORYNORA workspace. Collaboration links and wedding QR guest shares
                  can be revoked or moderated at any time by the resource owner.
                </p>
              )}
              {infoModal === 'contact' && (
                <div className="space-y-3 text-sm" style={{ color: BRAND.palette.muted }}>
                  <p className="leading-relaxed">
                    Sign in to your STORYNORA workspace to manage family invitations, keepsake exports,
                    and security settings, or reach out through your configured workspace support channel.
                  </p>
                  <div className="flex items-center gap-2 text-xs font-medium" style={{ color: BRAND.palette.burgundy }}>
                    <BrandMark variant="compact" tone="burgundy" size="sm" />
                    <span>· {BRAND.tagline}</span>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

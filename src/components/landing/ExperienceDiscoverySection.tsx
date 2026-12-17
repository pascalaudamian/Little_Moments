import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Baby,
  BookOpen,
  CalendarHeart,
  Clock,
  Heart,
  Images,
  Lock,
  Play,
  Unlock,
} from 'lucide-react';
import {
  DEMO_BABY_MONTHS,
  DEMO_EXPERIENCE_LIST,
  type DemoRouteKey,
} from '../../data/demoExperiences';
import { useAccessibility } from '../../lib/accessibility';
import { useI18n } from '../../lib/i18n';
import { getLandingCopy } from '../../lib/landingI18n';
import { getLandingV2Copy } from '../../lib/landingV2I18n';
import { ExperienceStagePreview } from './ExperienceStagePreview';

interface ExperienceDiscoverySectionProps {
  isAuthenticated: boolean;
  onOpenExplorer: (route: DemoRouteKey) => void;
  onCreateYours: () => void;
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

const LOCALIZED_INTERACTIVE_CUES: Record<'en' | 'ro' | 'es' | 'fr', Record<DemoRouteKey, string>> = {
  en: {
    'demo-advent': 'Open 24 animated doors & quizzes',
    'demo-memory-wall': 'Switch Gallery, Timeline & Scrapbook',
    'demo-baby': 'Explore all 12 monthly chapters',
    'demo-time-capsule': 'Inspect locked vaults & reveal demo',
    'demo-weddings': 'Toggle Pregnancy & Wedding stories',
    'demo-birthdays': 'Live countdowns & PDF book preview',
  },
  ro: {
    'demo-advent': 'Deschide 24 de ferestre animate și quiz-uri',
    'demo-memory-wall': 'Comută Galerie, Cronologie și Scrapbook',
    'demo-baby': 'Explorează toate cele 12 capitole lunare',
    'demo-time-capsule': 'Descoperă seiful sigilat și mesajul demo',
    'demo-weddings': 'Comută poveștile de Nuntă și Sarcină',
    'demo-birthdays': 'Numărătoare inversă și carte PDF demo',
  },
  es: {
    'demo-advent': 'Abre 24 puertas animadas y trivias',
    'demo-memory-wall': 'Cambia entre Galería, Cronología y Álbum',
    'demo-baby': 'Explora los 12 capítulos mensuales',
    'demo-time-capsule': 'Inspecciona bóvedas selladas y revela notas',
    'demo-weddings': 'Alterna historias de Boda y Embarazo',
    'demo-birthdays': 'Cuenta regresiva y vista previa en PDF',
  },
  fr: {
    'demo-advent': 'Ouvrez 24 fenêtres animées et quiz',
    'demo-memory-wall': 'Alternez Galerie, Chronologie et Polaroïd',
    'demo-baby': 'Explorez les 12 chapitres mensuels',
    'demo-time-capsule': 'Découvrez le coffre scellé et le mot démo',
    'demo-weddings': 'Alternez récits de Mariage et Grossesse',
    'demo-birthdays': 'Compte à rebours et aperçu du livre PDF',
  },
};

interface CategoryVisualTheme {
  cardBg: string;
  hoverCardBg: string;
  borderColor: string;
  hoverBorderColor: string;
  accentColor: string;
  accentFgColor: string;
  microBg: string;
  scrimClass: string;
  restShadow: string;
  hoverShadow: string;
}

const CATEGORY_VISUAL_THEMES: Record<DemoRouteKey, CategoryVisualTheme> = {
  'demo-advent': {
    cardBg: 'var(--app-surface)',
    hoverCardBg: 'color-mix(in srgb, var(--app-surface) 92%, var(--app-soft-accent))',
    borderColor: 'var(--app-border)',
    hoverBorderColor: 'var(--app-primary)',
    accentColor: 'var(--app-primary)',
    accentFgColor: 'var(--app-primary-fg)',
    microBg: 'var(--app-background)',
    scrimClass: 'from-[#143322]/90 via-[#143322]/25 to-transparent',
    restShadow: '0 10px 28px -18px rgba(31, 24, 22, 0.14)',
    hoverShadow: '0 24px 48px -22px color-mix(in srgb, var(--app-primary) 28%, transparent)',
  },
  'demo-memory-wall': {
    cardBg: 'color-mix(in srgb, var(--app-surface) 92%, var(--app-background))',
    hoverCardBg: 'var(--app-surface)',
    borderColor: 'var(--app-border)',
    hoverBorderColor: 'var(--app-primary)',
    accentColor: 'var(--app-primary)',
    accentFgColor: 'var(--app-primary-fg)',
    microBg: 'var(--app-surface)',
    scrimClass: 'from-[#2A1D1B]/85 via-[#2A1D1B]/22 to-transparent',
    restShadow: '0 10px 28px -18px rgba(31, 24, 22, 0.14)',
    hoverShadow: '0 24px 48px -22px color-mix(in srgb, var(--app-accent) 30%, transparent)',
  },
  'demo-baby': {
    cardBg: 'color-mix(in srgb, var(--app-surface) 90%, var(--app-soft-accent))',
    hoverCardBg: 'var(--app-surface)',
    borderColor: 'var(--app-border)',
    hoverBorderColor: 'var(--app-primary)',
    accentColor: 'var(--app-primary)',
    accentFgColor: 'var(--app-primary-fg)',
    microBg: 'var(--app-surface)',
    scrimClass: 'from-[#292442]/85 via-[#292442]/20 to-transparent',
    restShadow: '0 10px 28px -18px rgba(31, 24, 22, 0.14)',
    hoverShadow: '0 24px 48px -22px color-mix(in srgb, var(--app-primary) 26%, transparent)',
  },
  'demo-time-capsule': {
    cardBg: 'color-mix(in srgb, var(--app-background) 85%, var(--app-soft-accent))',
    hoverCardBg: 'var(--app-surface)',
    borderColor: 'var(--app-border)',
    hoverBorderColor: 'var(--app-primary)',
    accentColor: 'var(--app-primary)',
    accentFgColor: 'var(--app-primary-fg)',
    microBg: 'var(--app-surface)',
    scrimClass: 'from-[#281E17]/88 via-[#281E17]/24 to-transparent',
    restShadow: '0 10px 28px -18px rgba(31, 24, 22, 0.14)',
    hoverShadow: '0 24px 48px -22px color-mix(in srgb, var(--app-accent) 28%, transparent)',
  },
  'demo-weddings': {
    cardBg: 'color-mix(in srgb, var(--app-surface) 90%, var(--app-primary-soft))',
    hoverCardBg: 'var(--app-surface)',
    borderColor: 'var(--app-border)',
    hoverBorderColor: 'var(--app-primary)',
    accentColor: 'var(--app-primary)',
    accentFgColor: 'var(--app-primary-fg)',
    microBg: 'var(--app-surface)',
    scrimClass: 'from-[#36232B]/84 via-[#36232B]/20 to-transparent',
    restShadow: '0 10px 28px -18px rgba(31, 24, 22, 0.14)',
    hoverShadow: '0 24px 48px -22px color-mix(in srgb, var(--app-primary) 26%, transparent)',
  },
  'demo-birthdays': {
    cardBg: 'var(--app-surface)',
    hoverCardBg: 'color-mix(in srgb, var(--app-surface) 92%, var(--app-soft-accent))',
    borderColor: 'var(--app-border)',
    hoverBorderColor: 'var(--app-primary)',
    accentColor: 'var(--app-primary)',
    accentFgColor: 'var(--app-primary-fg)',
    microBg: 'var(--app-background)',
    scrimClass: 'from-[#2E2018]/86 via-[#2E2018]/24 to-transparent',
    restShadow: '0 10px 28px -18px rgba(31, 24, 22, 0.14)',
    hoverShadow: '0 24px 48px -22px color-mix(in srgb, var(--app-accent) 30%, transparent)',
  },
};

export function ExperienceDiscoverySection({
  isAuthenticated,
  onOpenExplorer,
  onCreateYours,
}: ExperienceDiscoverySectionProps) {
  const { language, t } = useI18n();
  const copy = getLandingCopy(language);
  const v2 = getLandingV2Copy(language);
  const prefersReducedMotion = useReducedMotion();
  const { effectiveReducedMotion } = useAccessibility();
  const skipMotion = Boolean(prefersReducedMotion || effectiveReducedMotion);

  // Independent inline micro-demo state for each of the 6 cards
  const [adventDoorOpen, setAdventDoorOpen] = useState(false);
  const [wallViewMode, setWallViewMode] = useState<'Gallery' | 'Timeline' | 'Polaroid'>('Polaroid');
  const [babyMonthIdx, setBabyMonthIdx] = useState(3); // Month 4 default
  const [capsuleUnlocked, setCapsuleUnlocked] = useState(false);
  const [weddingTab, setWeddingTab] = useState<'wedding' | 'pregnancy'>('wedding');
  const [celebrationTab, setCelebrationTab] = useState<'countdown' | 'pdf'>('countdown');
  const [tappedPreviewRoutes, setTappedPreviewRoutes] = useState<Partial<Record<DemoRouteKey, boolean>>>({});
  const [failedImages, setFailedImages] = useState<Partial<Record<DemoRouteKey, boolean>>>({});

  const activeBaby = DEMO_BABY_MONTHS[babyMonthIdx] || DEMO_BABY_MONTHS[3];

  const markRouteTapped = (route: DemoRouteKey) => {
    setTappedPreviewRoutes((prev) => (prev[route] ? prev : { ...prev, [route]: true }));
  };

  const isRoutePreviewActive = (route: DemoRouteKey): boolean => {
    switch (route) {
      case 'demo-advent':
        return adventDoorOpen;
      case 'demo-time-capsule':
        return capsuleUnlocked;
      case 'demo-memory-wall':
        return Boolean(tappedPreviewRoutes[route]) || wallViewMode !== 'Polaroid';
      case 'demo-baby':
        return Boolean(tappedPreviewRoutes[route]) || babyMonthIdx !== 3;
      case 'demo-weddings':
        return Boolean(tappedPreviewRoutes[route]) || weddingTab !== 'wedding';
      case 'demo-birthdays':
        return Boolean(tappedPreviewRoutes[route]) || celebrationTab !== 'countdown';
      default:
        return false;
    }
  };

  const renderInlineMicroDemo = (route: DemoRouteKey, themeStyle: CategoryVisualTheme) => {
    switch (route) {
      case 'demo-advent':
        return (
          <div
            className="rounded-xl border p-3 space-y-2 transition-colors duration-300"
            style={{
              backgroundColor: themeStyle.microBg,
              borderColor: themeStyle.borderColor,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-medium" style={{ color: themeStyle.accentColor }}>
                {adventDoorOpen
                  ? copy.experiences.inlineLabels.adventDoorOpen
                  : copy.experiences.inlineLabels.adventDoorClosed}
              </span>
              <button
                type="button"
                onClick={() => setAdventDoorOpen((v) => !v)}
                aria-pressed={adventDoorOpen}
                className="min-h-[44px] sm:min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors sm:whitespace-nowrap focus-visible:outline-none focus-visible:ring-2"
                style={{
                  backgroundColor: adventDoorOpen ? themeStyle.accentColor : 'var(--app-surface)',
                  borderColor: adventDoorOpen ? themeStyle.accentColor : 'var(--app-border)',
                  color: adventDoorOpen ? themeStyle.accentFgColor : 'var(--app-text)',
                }}
              >
                {adventDoorOpen ? v2.experienceCards.closeDoor24 : v2.experienceCards.openDoor24}
              </button>
            </div>
            <p className="text-xs leading-snug min-h-[34px]" style={{ color: 'var(--app-muted)' }}>
              {adventDoorOpen
                ? '“Everyone gathered by the hearth as Grandma Elena read the final winter note.”'
                : 'Sample preview: 24 dated doors with voice wishes, quizzes & gentle music.'}
            </p>
          </div>
        );

      case 'demo-memory-wall':
        return (
          <div
            className="rounded-xl border p-3 space-y-2 transition-colors duration-300"
            style={{
              backgroundColor: themeStyle.microBg,
              borderColor: themeStyle.borderColor,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              {(['Gallery', 'Timeline', 'Polaroid'] as const).map((mode) => {
                const active = wallViewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setWallViewMode(mode);
                      markRouteTapped('demo-memory-wall');
                    }}
                    className="flex-1 min-w-0 min-h-[44px] sm:min-h-[34px] px-2 py-1 rounded-lg border text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--app-primary)',
                            borderColor: 'var(--app-primary)',
                            color: 'var(--app-primary-fg)',
                          }
                        : {
                            backgroundColor: 'var(--app-background)',
                            borderColor: 'var(--app-border)',
                            color: 'var(--app-text)',
                          }
                    }
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
            <p className="text-xs leading-snug min-h-[34px]" style={{ color: 'var(--app-muted)' }}>
              {wallViewMode === 'Gallery'
                ? 'Clean editorial grid across trips, home mornings & celebrations.'
                : wallViewMode === 'Timeline'
                ? 'Chronological family chapters sorted neatly by season and year.'
                : 'Handwritten captions below tactile Polaroid prints.'}
            </p>
          </div>
        );

      case 'demo-baby':
        return (
          <div
            className="rounded-xl border p-3 space-y-2 transition-colors duration-300"
            style={{
              backgroundColor: themeStyle.microBg,
              borderColor: themeStyle.borderColor,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium tabular-nums" style={{ color: themeStyle.accentColor }}>
                {copy.experiences.inlineLabels.babyMonthLabel} {activeBaby.month} · {activeBaby.weightKg} kg ·{' '}
                {activeBaby.heightCm} cm
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label="Previous baby month"
                  onClick={() => {
                    setBabyMonthIdx((i) => (i > 0 ? i - 1 : 11));
                    markRouteTapped('demo-baby');
                  }}
                  className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-md border text-xs font-medium focus-visible:outline-none focus-visible:ring-2"
                  style={{
                    borderColor: themeStyle.borderColor,
                    backgroundColor: 'var(--app-surface)',
                    color: 'var(--app-text)',
                  }}
                >
                  −
                </button>
                <button
                  type="button"
                  aria-label="Next baby month"
                  onClick={() => {
                    setBabyMonthIdx((i) => (i < 11 ? i + 1 : 0));
                    markRouteTapped('demo-baby');
                  }}
                  className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-md border text-xs font-medium focus-visible:outline-none focus-visible:ring-2"
                  style={{
                    borderColor: themeStyle.borderColor,
                    backgroundColor: 'var(--app-surface)',
                    color: 'var(--app-text)',
                  }}
                >
                  +
                </button>
              </div>
            </div>
            <p className="text-xs leading-snug min-h-[34px] line-clamp-2" style={{ color: 'var(--app-text)' }}>
              {activeBaby.milestoneTitle}
            </p>
          </div>
        );

      case 'demo-time-capsule':
        return (
          <div
            className="rounded-xl border p-3 space-y-2 transition-colors duration-300"
            style={{
              backgroundColor: themeStyle.microBg,
              borderColor: themeStyle.borderColor,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-medium inline-flex items-center gap-1"
                style={{ color: themeStyle.accentColor }}
              >
                {capsuleUnlocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                <span>{capsuleUnlocked ? copy.experiences.inlineLabels.capsuleOpened : '2044 Vault'}</span>
              </span>
              <button
                type="button"
                aria-pressed={capsuleUnlocked}
                onClick={() => setCapsuleUnlocked((v) => !v)}
                className="min-h-[44px] sm:min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2"
                style={{
                  backgroundColor: capsuleUnlocked ? themeStyle.accentColor : 'var(--app-background)',
                  borderColor: 'var(--app-border)',
                  color: capsuleUnlocked ? themeStyle.accentFgColor : 'var(--app-text)',
                }}
              >
                {capsuleUnlocked ? 'Seal Preview' : 'Sample Reveal'}
              </button>
            </div>
            <p className="text-xs leading-snug min-h-[34px]" style={{ color: 'var(--app-muted)' }}>
              {capsuleUnlocked
                ? '“To the two of you next winter: remember how warm the hearth felt tonight.” — Grandma Elena'
                : 'Real capsules enforce reveal dates on the server until unlock day.'}
            </p>
          </div>
        );

      case 'demo-weddings':
        return (
          <div
            className="rounded-xl border p-3 space-y-2 transition-colors duration-300"
            style={{
              backgroundColor: themeStyle.microBg,
              borderColor: themeStyle.borderColor,
            }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={weddingTab === 'wedding'}
                onClick={() => {
                  setWeddingTab('wedding');
                  markRouteTapped('demo-weddings');
                }}
                className="flex-1 min-w-0 min-h-[44px] sm:min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2"
                style={
                  weddingTab === 'wedding'
                    ? {
                        backgroundColor: themeStyle.accentColor,
                        borderColor: themeStyle.accentColor,
                        color: themeStyle.accentFgColor,
                      }
                    : {
                        backgroundColor: 'var(--app-background)',
                        borderColor: themeStyle.borderColor,
                        color: 'var(--app-text)',
                      }
                }
              >
                {copy.experiences.inlineLabels.weddingLabel}
              </button>
              <button
                type="button"
                aria-pressed={weddingTab === 'pregnancy'}
                onClick={() => {
                  setWeddingTab('pregnancy');
                  markRouteTapped('demo-weddings');
                }}
                className="flex-1 min-w-0 min-h-[44px] sm:min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2"
                style={
                  weddingTab === 'pregnancy'
                    ? {
                        backgroundColor: themeStyle.accentColor,
                        borderColor: themeStyle.accentColor,
                        color: themeStyle.accentFgColor,
                      }
                    : {
                        backgroundColor: 'var(--app-background)',
                        borderColor: themeStyle.borderColor,
                        color: 'var(--app-text)',
                      }
                }
              >
                {copy.experiences.inlineLabels.pregnancyLabel}
              </button>
            </div>
            <p className="text-xs leading-snug min-h-[34px]" style={{ color: 'var(--app-muted)' }}>
              {weddingTab === 'wedding'
                ? 'Clara & Lucas · Vows, ceremony timeline & moderated QR guest photos.'
                : 'Trimester 1–3 journal · Quiet ultrasound envelopes & nursery letters.'}
            </p>
          </div>
        );

      case 'demo-birthdays':
        return (
          <div
            className="rounded-xl border p-3 space-y-2 transition-colors duration-300"
            style={{
              backgroundColor: themeStyle.microBg,
              borderColor: themeStyle.borderColor,
            }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={celebrationTab === 'countdown'}
                onClick={() => {
                  setCelebrationTab('countdown');
                  markRouteTapped('demo-birthdays');
                }}
                className="flex-1 min-w-0 min-h-[44px] sm:min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2"
                style={
                  celebrationTab === 'countdown'
                    ? {
                        backgroundColor: themeStyle.accentColor,
                        borderColor: themeStyle.accentColor,
                        color: themeStyle.accentFgColor,
                      }
                    : {
                        backgroundColor: 'var(--app-surface)',
                        borderColor: themeStyle.borderColor,
                        color: 'var(--app-text)',
                      }
                }
              >
                {v2.experienceCards.countdownTab}
              </button>
              <button
                type="button"
                aria-pressed={celebrationTab === 'pdf'}
                onClick={() => {
                  setCelebrationTab('pdf');
                  markRouteTapped('demo-birthdays');
                }}
                className="flex-1 min-w-0 min-h-[44px] sm:min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2"
                style={
                  celebrationTab === 'pdf'
                    ? {
                        backgroundColor: themeStyle.accentColor,
                        borderColor: themeStyle.accentColor,
                        color: themeStyle.accentFgColor,
                      }
                    : {
                        backgroundColor: 'var(--app-surface)',
                        borderColor: themeStyle.borderColor,
                        color: 'var(--app-text)',
                      }
                }
              >
                {v2.experienceCards.pdfBookTab}
              </button>
            </div>
            <p className="text-xs leading-snug min-h-[34px]" style={{ color: 'var(--app-muted)' }}>
              {celebrationTab === 'countdown'
                ? copy.experiences.inlineLabels.celebrationCountdown
                : copy.experiences.inlineLabels.celebrationSpread}
            </p>
          </div>
        );
    }
  };

  return (
    <section id="experiences" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
        <div className="max-w-2xl">
          <p
            className="text-xs font-medium uppercase tracking-[0.14em]"
            style={{ color: 'var(--app-primary)' }}
          >
            {t('landing.expEyebrow')}
          </p>
          <h2
            className="mt-2 font-serif-display text-3xl sm:text-4xl lg:text-[2.65rem] font-medium leading-tight"
            style={{ color: 'var(--app-text)', textWrap: 'balance' }}
          >
            {t('landing.expHeading')}
          </h2>
          <p className="mt-2.5 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--app-muted)' }}>
            {t('landing.expSubheading')}
          </p>
        </div>
        <p className="text-xs max-w-xs" style={{ color: 'var(--app-muted)' }}>
          {copy.experiences.hint}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
        {DEMO_EXPERIENCE_LIST.map((item, idx) => {
          const Icon = EXPERIENCE_ICONS[item.route];
          const keys = EXPERIENCE_TRANSLATION_KEYS[item.route];
          const localizedTitle = keys ? t(keys.titleKey) : item.title;
          const localizedDesc = keys ? t(keys.descKey) : item.description;
          const themeStyle = CATEGORY_VISUAL_THEMES[item.route];
          const previewActive = isRoutePreviewActive(item.route);

          return (
            <motion.article
              key={item.route}
              initial={skipMotion ? false : { opacity: 0, y: 14 }}
              animate={skipMotion ? { opacity: 1, y: 0 } : undefined}
              whileInView={skipMotion ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.14 }}
              transition={{ duration: skipMotion ? 0 : 0.34, delay: skipMotion ? 0 : idx * 0.04 }}
              data-reduced-motion={skipMotion ? 'true' : 'false'}
              data-preview-active={previewActive ? 'true' : 'false'}
              className="exp-card group rounded-2xl border overflow-hidden flex flex-col justify-between"
              style={{
                backgroundColor: themeStyle.cardBg,
                borderColor: themeStyle.borderColor,
                ['--exp-shadow-rest' as string]: themeStyle.restShadow,
                ['--exp-shadow-hover' as string]: themeStyle.hoverShadow,
                ['--exp-border-hover' as string]: themeStyle.hoverBorderColor,
                ['--exp-bg-hover' as string]: themeStyle.hoverCardBg,
              }}
            >
              <div>
                <button
                  type="button"
                  onClick={() => onOpenExplorer(item.route)}
                  className="group/stage relative w-full aspect-[4/3] overflow-hidden block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset"
                  style={{ ['--tw-ring-color' as string]: 'var(--app-accent)' }}
                  aria-label={`${copy.experiences.exploreExperience}: ${localizedTitle}`}
                >
                  {!failedImages[item.route] ? (
                    <img
                      src={item.image}
                      alt={item.imageAlt}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages((prev) => ({ ...prev, [item.route]: true }))}
                      className="exp-card-media-img w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center p-6"
                      style={{
                        background: 'linear-gradient(135deg, var(--app-background), var(--app-soft-accent))',
                      }}
                    >
                      <Icon className="w-8 h-8 opacity-60" style={{ color: themeStyle.accentColor }} />
                    </div>
                  )}

                  {/* Measured editorial contrast scrim */}
                  <div className={`absolute inset-0 bg-gradient-to-t ${themeStyle.scrimClass}`} />

                  {/* Subtle champagne-gold diagonal light sweep */}
                  <span
                    aria-hidden="true"
                    className="exp-card-sheen pointer-events-none absolute inset-y-0 left-0 w-2/3"
                    style={{
                      background:
                        'linear-gradient(112deg, transparent 15%, rgba(255,255,255,0.22) 44%, rgba(233,213,197,0.34) 52%, transparent 78%)',
                    }}
                  />

                  {/* Per-experience bespoke animated stage preview */}
                  <ExperienceStagePreview
                    route={item.route}
                    v2Cards={v2.experienceCards}
                    wallViewMode={wallViewMode}
                    babyMonthIdx={babyMonthIdx}
                    weddingTab={weddingTab}
                    celebrationTab={celebrationTab}
                  />

                  {/* Bottom Editorial Identity */}
                  <div className="absolute bottom-3.5 left-4 right-4 z-10 pointer-events-none flex items-end justify-between gap-2 text-white">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.12em] text-[#E9D5C5]">
                        {item.indexLabel} · {item.category}
                      </p>
                      <h3 className="font-serif-display text-2xl font-medium leading-tight">
                        {localizedTitle}
                      </h3>
                    </div>
                    <Icon className="w-4 h-4 shrink-0 text-[#E9D5C5]" aria-hidden="true" />
                  </div>
                </button>

                <div className="p-5 space-y-3">
                  <div className="space-y-1.5">
                    <p className="exp-card-cue text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                      {localizedDesc}
                    </p>
                    <p
                      className="exp-card-cue text-[11px] font-medium truncate"
                      style={{ color: themeStyle.accentColor }}
                    >
                      {LOCALIZED_INTERACTIVE_CUES[language]?.[item.route] || item.interactiveCue}
                    </p>
                  </div>

                  {renderInlineMicroDemo(item.route, themeStyle)}
                </div>
              </div>

              <div
                className="px-4 sm:px-5 py-3.5 border-t app-btn-row app-mobile-stack justify-between gap-2"
                style={{ borderColor: themeStyle.borderColor }}
              >
                <button
                  type="button"
                  onClick={onCreateYours}
                  className="min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium inline-flex items-center justify-center transition-colors hover:bg-black/5 sm:whitespace-nowrap focus-visible:outline-none focus-visible:ring-2"
                  style={{ color: 'var(--app-text)' }}
                >
                  {isAuthenticated ? v2.smartCta.openWorkspace : copy.experiences.createYours}
                </button>

                <button
                  type="button"
                  onClick={() => onOpenExplorer(item.route)}
                  className="exp-card-cta min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-[opacity,transform,box-shadow] duration-200 hover:opacity-95 hover:-translate-y-0.5 hover:shadow-md sm:whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                  style={{
                    backgroundColor: themeStyle.accentColor,
                    color: themeStyle.accentFgColor,
                    ['--tw-ring-color' as string]: themeStyle.accentColor,
                  }}
                >
                  <Play className="exp-card-cta-icon w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{copy.experiences.exploreExperience}</span>
                  <ArrowRight className="exp-card-cta-arrow w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}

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
import { BRAND } from '../../lib/brand';
import { useI18n } from '../../lib/i18n';
import { getLandingCopy } from '../../lib/landingI18n';
import { getLandingV2Copy } from '../../lib/landingV2I18n';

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

interface CategoryVisualTheme {
  cardBg: string;
  borderColor: string;
  accentColor: string;
  microBg: string;
  scrimClass: string;
}

const CATEGORY_VISUAL_THEMES: Record<DemoRouteKey, CategoryVisualTheme> = {
  'demo-advent': {
    cardBg: '#FFFFFF',
    borderColor: 'rgba(125, 36, 59, 0.34)',
    accentColor: '#7D243B',
    microBg: '#FAF5EB',
    scrimClass: 'from-[#143322]/90 via-[#143322]/25 to-transparent',
  },
  'demo-memory-wall': {
    cardBg: '#FDF9F3',
    borderColor: 'rgba(185, 145, 98, 0.48)',
    accentColor: '#9E784B',
    microBg: '#FFFFFF',
    scrimClass: 'from-[#2A1D1B]/85 via-[#2A1D1B]/22 to-transparent',
  },
  'demo-baby': {
    cardBg: '#FAF8FD',
    borderColor: 'rgba(138, 121, 184, 0.38)',
    accentColor: '#7564B0',
    microBg: '#FFFFFF',
    scrimClass: 'from-[#292442]/85 via-[#292442]/20 to-transparent',
  },
  'demo-time-capsule': {
    cardBg: '#F9F3EA',
    borderColor: 'rgba(161, 114, 59, 0.44)',
    accentColor: '#8B5A2B',
    microBg: '#FFFFFF',
    scrimClass: 'from-[#281E17]/88 via-[#281E17]/24 to-transparent',
  },
  'demo-weddings': {
    cardBg: '#FDF8F9',
    borderColor: 'rgba(196, 128, 144, 0.42)',
    accentColor: '#B55B73',
    microBg: '#FFFFFF',
    scrimClass: 'from-[#36232B]/84 via-[#36232B]/20 to-transparent',
  },
  'demo-birthdays': {
    cardBg: '#FFFFFF',
    borderColor: 'rgba(199, 141, 56, 0.44)',
    accentColor: '#B3681B',
    microBg: '#FFFBF2',
    scrimClass: 'from-[#2E2018]/86 via-[#2E2018]/24 to-transparent',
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

  // Independent inline micro-demo state for each of the 6 cards
  const [adventDoorOpen, setAdventDoorOpen] = useState(false);
  const [wallViewMode, setWallViewMode] = useState<'Gallery' | 'Timeline' | 'Polaroid'>('Polaroid');
  const [babyMonthIdx, setBabyMonthIdx] = useState(3); // Month 4 default
  const [capsuleUnlocked, setCapsuleUnlocked] = useState(false);
  const [weddingTab, setWeddingTab] = useState<'wedding' | 'pregnancy'>('wedding');
  const [celebrationTab, setCelebrationTab] = useState<'countdown' | 'pdf'>('countdown');

  const activeBaby = DEMO_BABY_MONTHS[babyMonthIdx] || DEMO_BABY_MONTHS[3];

  const renderCategoryMockupOverlay = (route: DemoRouteKey) => {
    switch (route) {
      case 'demo-advent':
        return (
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
            <div className="flex items-center gap-1" aria-hidden="true">
              {[22, 23, 24].map((d) => (
                <span
                  key={d}
                  className="w-6 h-6 rounded-md border text-[10px] font-semibold tabular-nums flex items-center justify-center"
                  style={{
                    backgroundColor: d === 24 ? '#7D243B' : 'rgba(24, 74, 50, 0.86)',
                    borderColor: '#D4A53E',
                    color: '#FAF5EB',
                  }}
                >
                  {d}
                </span>
              ))}
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#184A32]/85 text-[#FAF5EB] border border-[#D4A53E]/60">
              {v2.experienceCards.adventBadge}
            </span>
          </div>
        );

      case 'demo-memory-wall':
        return (
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
            <div className="flex items-center gap-1" aria-hidden="true">
              <span className="w-5 h-6 rounded-xs bg-white/95 border border-[#DFCBB9] shadow-xs -rotate-3" />
              <span className="w-5 h-6 rounded-xs bg-white/95 border border-[#DFCBB9] shadow-xs rotate-2" />
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-white/90 text-[#40312F] border border-[#DFCBB9]">
              {v2.experienceCards.wallBadge}
            </span>
          </div>
        );

      case 'demo-baby':
        return (
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
            <div className="flex items-center gap-1" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" className="text-[#FAF5EB]">
                <path
                  d="M15 4a7 7 0 1 0 5 11.9A8 8 0 0 1 15 4Z"
                  fill="currentColor"
                  opacity="0.9"
                />
              </svg>
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#FAF8FF]/92 text-[#4B3E70] border border-[#C6BBE6]">
              {v2.experienceCards.babyBadge}
            </span>
          </div>
        );

      case 'demo-time-capsule':
        return (
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-full bg-[#7D243B] border border-[#D4A53E] text-[9px] font-semibold text-[#FAF5EB] flex items-center justify-center tabular-nums shadow-xs"
            >
              2044
            </span>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#281E17]/82 text-[#FBF5EE] border border-[#C99A3B]/60">
              {v2.experienceCards.capsuleBadge}
            </span>
          </div>
        );

      case 'demo-weddings':
        return (
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className="text-white/90">
              <circle cx="9" cy="12" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <circle cx="15" cy="12" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#FDF8F9]/92 text-[#5D2E3B] border border-[#E7B2C0]">
              {v2.experienceCards.weddingBadge}
            </span>
          </div>
        );

      case 'demo-birthdays':
        return (
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
            <svg width="28" height="14" viewBox="0 0 36 16" aria-hidden="true">
              <polygon points="2,2 10,2 6,11" fill="#E25A4E" />
              <polygon points="14,2 22,2 18,11" fill="#F4B938" />
              <polygon points="26,2 34,2 30,11" fill="#33A27D" />
            </svg>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#FFFBF2]/94 text-[#6B3E10] border border-[#E0B15C]">
              {v2.experienceCards.birthdayBadge}
            </span>
          </div>
        );
    }
  };

  const renderInlineMicroDemo = (route: DemoRouteKey, themeStyle: CategoryVisualTheme) => {
    switch (route) {
      case 'demo-advent':
        return (
          <div
            className="rounded-xl border p-3 space-y-2"
            style={{
              backgroundColor: themeStyle.microBg,
              borderColor: themeStyle.borderColor,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium" style={{ color: themeStyle.accentColor }}>
                {adventDoorOpen ? copy.experiences.inlineLabels.adventDoorOpen : copy.experiences.inlineLabels.adventDoorClosed}
              </span>
              <button
                type="button"
                onClick={() => setAdventDoorOpen((v) => !v)}
                className="min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: adventDoorOpen ? themeStyle.accentColor : BRAND.palette.white,
                  borderColor: adventDoorOpen ? themeStyle.accentColor : 'rgba(185, 145, 98, 0.5)',
                  color: adventDoorOpen ? '#FFFFFF' : BRAND.palette.charcoal,
                }}
              >
                {adventDoorOpen ? v2.experienceCards.closeDoor24 : v2.experienceCards.openDoor24}
              </button>
            </div>
            <p className="text-xs leading-snug" style={{ color: BRAND.palette.muted }}>
              {adventDoorOpen
                ? '“Everyone gathered by the hearth as Grandma Elena read the final winter note.”'
                : 'Sample preview: 24 dated doors with voice wishes, quizzes & gentle music.'}
            </p>
          </div>
        );

      case 'demo-memory-wall':
        return (
          <div
            className="rounded-xl border p-3 space-y-2"
            style={{
              backgroundColor: themeStyle.microBg,
              borderColor: themeStyle.borderColor,
            }}
          >
            <div className="flex items-center justify-between gap-1.5">
              {(['Gallery', 'Timeline', 'Polaroid'] as const).map((mode) => {
                const active = wallViewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setWallViewMode(mode)}
                    className="flex-1 min-h-[30px] px-2 py-1 rounded-lg border text-[11px] font-medium transition-colors"
                    style={
                      active
                        ? { backgroundColor: BRAND.palette.burgundy, borderColor: BRAND.palette.burgundy, color: '#FFFFFF' }
                        : { backgroundColor: '#FBF5EE', borderColor: 'rgba(185, 145, 98, 0.35)', color: BRAND.palette.charcoal }
                    }
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
            <p className="text-xs leading-snug" style={{ color: BRAND.palette.muted }}>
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
            className="rounded-xl border p-3 space-y-2"
            style={{
              backgroundColor: themeStyle.microBg,
              borderColor: themeStyle.borderColor,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium tabular-nums" style={{ color: themeStyle.accentColor }}>
                {copy.experiences.inlineLabels.babyMonthLabel} {activeBaby.month} · {activeBaby.weightKg} kg · {activeBaby.heightCm} cm
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Previous baby month"
                  onClick={() => setBabyMonthIdx((i) => (i > 0 ? i - 1 : 11))}
                  className="min-h-[28px] min-w-[28px] rounded-md border text-xs font-medium bg-white"
                  style={{ borderColor: themeStyle.borderColor }}
                >
                  −
                </button>
                <button
                  type="button"
                  aria-label="Next baby month"
                  onClick={() => setBabyMonthIdx((i) => (i < 11 ? i + 1 : 0))}
                  className="min-h-[28px] min-w-[28px] rounded-md border text-xs font-medium bg-white"
                  style={{ borderColor: themeStyle.borderColor }}
                >
                  +
                </button>
              </div>
            </div>
            <p className="text-xs truncate" style={{ color: BRAND.palette.charcoal }}>
              {activeBaby.milestoneTitle}
            </p>
          </div>
        );

      case 'demo-time-capsule':
        return (
          <div
            className="rounded-xl border p-3 space-y-2"
            style={{
              backgroundColor: themeStyle.microBg,
              borderColor: themeStyle.borderColor,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium inline-flex items-center gap-1" style={{ color: themeStyle.accentColor }}>
                {capsuleUnlocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                <span>{capsuleUnlocked ? copy.experiences.inlineLabels.capsuleOpened : '2044 Vault'}</span>
              </span>
              <button
                type="button"
                onClick={() => setCapsuleUnlocked((v) => !v)}
                className="min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors"
                style={{
                  backgroundColor: capsuleUnlocked ? themeStyle.accentColor : '#FBF5EE',
                  borderColor: 'rgba(185, 145, 98, 0.5)',
                  color: capsuleUnlocked ? '#FFFFFF' : BRAND.palette.charcoal,
                }}
              >
                {capsuleUnlocked ? 'Seal Preview' : 'Sample Reveal'}
              </button>
            </div>
            <p className="text-xs leading-snug" style={{ color: BRAND.palette.muted }}>
              {capsuleUnlocked
                ? '“To the two of you next winter: remember how warm the hearth felt tonight.” — Grandma Elena'
                : 'Real capsules enforce reveal dates on the server until unlock day.'}
            </p>
          </div>
        );

      case 'demo-weddings':
        return (
          <div
            className="rounded-xl border p-3 space-y-2"
            style={{
              backgroundColor: themeStyle.microBg,
              borderColor: themeStyle.borderColor,
            }}
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWeddingTab('wedding')}
                className="flex-1 min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors"
                style={
                  weddingTab === 'wedding'
                    ? { backgroundColor: themeStyle.accentColor, borderColor: themeStyle.accentColor, color: '#FFFFFF' }
                    : { backgroundColor: '#FDF8F9', borderColor: themeStyle.borderColor, color: BRAND.palette.charcoal }
                }
              >
                {copy.experiences.inlineLabels.weddingLabel}
              </button>
              <button
                type="button"
                onClick={() => setWeddingTab('pregnancy')}
                className="flex-1 min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors"
                style={
                  weddingTab === 'pregnancy'
                    ? { backgroundColor: themeStyle.accentColor, borderColor: themeStyle.accentColor, color: '#FFFFFF' }
                    : { backgroundColor: '#FDF8F9', borderColor: themeStyle.borderColor, color: BRAND.palette.charcoal }
                }
              >
                {copy.experiences.inlineLabels.pregnancyLabel}
              </button>
            </div>
            <p className="text-xs leading-snug" style={{ color: BRAND.palette.muted }}>
              {weddingTab === 'wedding'
                ? 'Clara & Lucas · Vows, ceremony timeline & moderated QR guest photos.'
                : 'Trimester 1–3 journal · Quiet ultrasound envelopes & nursery letters.'}
            </p>
          </div>
        );

      case 'demo-birthdays':
        return (
          <div
            className="rounded-xl border p-3 space-y-2"
            style={{
              backgroundColor: themeStyle.microBg,
              borderColor: themeStyle.borderColor,
            }}
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCelebrationTab('countdown')}
                className="flex-1 min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors"
                style={
                  celebrationTab === 'countdown'
                    ? { backgroundColor: themeStyle.accentColor, borderColor: themeStyle.accentColor, color: '#FFFFFF' }
                    : { backgroundColor: '#FFFFFF', borderColor: themeStyle.borderColor, color: BRAND.palette.charcoal }
                }
              >
                {v2.experienceCards.countdownTab}
              </button>
              <button
                type="button"
                onClick={() => setCelebrationTab('pdf')}
                className="flex-1 min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors"
                style={
                  celebrationTab === 'pdf'
                    ? { backgroundColor: themeStyle.accentColor, borderColor: themeStyle.accentColor, color: '#FFFFFF' }
                    : { backgroundColor: '#FFFFFF', borderColor: themeStyle.borderColor, color: BRAND.palette.charcoal }
                }
              >
                {v2.experienceCards.pdfBookTab}
              </button>
            </div>
            <p className="text-xs leading-snug" style={{ color: BRAND.palette.muted }}>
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
            style={{ color: BRAND.palette.gold }}
          >
            {t('landing.expEyebrow')}
          </p>
          <h2
            className="mt-2 font-serif-display text-3xl sm:text-4xl lg:text-[2.65rem] font-medium leading-tight"
            style={{ color: BRAND.palette.charcoal, textWrap: 'balance' }}
          >
            {t('landing.expHeading')}
          </h2>
          <p className="mt-2.5 text-sm sm:text-base leading-relaxed" style={{ color: BRAND.palette.muted }}>
            {t('landing.expSubheading')}
          </p>
        </div>
        <p className="text-xs max-w-xs" style={{ color: BRAND.palette.muted }}>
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

          return (
            <motion.article
              key={item.route}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.14 }}
              transition={{ duration: 0.32, delay: idx * 0.04 }}
              className="group rounded-2xl border overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:shadow-lg"
              style={{
                backgroundColor: themeStyle.cardBg,
                borderColor: themeStyle.borderColor,
              }}
            >
              <div>
                <button
                  type="button"
                  onClick={() => onOpenExplorer(item.route)}
                  className="relative w-full aspect-[4/3] overflow-hidden block text-left focus-visible:outline-none focus-visible:ring-2"
                  aria-label={`${copy.experiences.exploreExperience}: ${localizedTitle}`}
                >
                  <img
                    src={item.image}
                    alt={item.imageAlt}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                  />
                  <div className={`absolute inset-0 bg-gradient-to-t ${themeStyle.scrimClass}`} />
                  {renderCategoryMockupOverlay(item.route)}
                  <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-2 text-white">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.12em] text-[#E9D5C5]">
                        {item.indexLabel} · {item.category}
                      </p>
                      <h3 className="font-serif-display text-2xl font-medium leading-tight">
                        {localizedTitle}
                      </h3>
                    </div>
                    <Icon className="w-4 h-4 shrink-0 text-[#E9D5C5]" />
                  </div>
                </button>

                <div className="p-5 space-y-3.5">
                  <p className="text-sm leading-relaxed" style={{ color: BRAND.palette.muted }}>
                    {localizedDesc}
                  </p>

                  {renderInlineMicroDemo(item.route, themeStyle)}
                </div>
              </div>

              <div
                className="px-5 py-3.5 border-t flex items-center justify-between gap-2"
                style={{ borderColor: themeStyle.borderColor }}
              >
                <button
                  type="button"
                  onClick={onCreateYours}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors hover:bg-[#E9D5C5]/40 whitespace-nowrap shrink-0"
                  style={{ color: BRAND.palette.charcoal }}
                >
                  {isAuthenticated ? v2.smartCta.openWorkspace : copy.experiences.createYours}
                </button>

                <button
                  type="button"
                  onClick={() => onOpenExplorer(item.route)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium text-white inline-flex items-center gap-1.5 transition-opacity hover:opacity-95 whitespace-nowrap shrink-0"
                  style={{ backgroundColor: themeStyle.accentColor }}
                >
                  <Play className="w-3 h-3" />
                  <span>{copy.experiences.exploreExperience}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}

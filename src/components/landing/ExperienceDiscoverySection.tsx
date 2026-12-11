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

export function ExperienceDiscoverySection({
  isAuthenticated,
  onOpenExplorer,
  onCreateYours,
}: ExperienceDiscoverySectionProps) {
  const { language, t } = useI18n();
  const copy = getLandingCopy(language);
  const prefersReducedMotion = useReducedMotion();

  // Independent inline micro-demo state for each of the 6 cards
  const [adventDoorOpen, setAdventDoorOpen] = useState(false);
  const [wallViewMode, setWallViewMode] = useState<'Gallery' | 'Timeline' | 'Polaroid'>('Polaroid');
  const [babyMonthIdx, setBabyMonthIdx] = useState(3); // Month 4 default
  const [capsuleUnlocked, setCapsuleUnlocked] = useState(false);
  const [weddingTab, setWeddingTab] = useState<'wedding' | 'pregnancy'>('wedding');
  const [celebrationTab, setCelebrationTab] = useState<'countdown' | 'pdf'>('countdown');

  const activeBaby = DEMO_BABY_MONTHS[babyMonthIdx] || DEMO_BABY_MONTHS[3];

  const renderInlineMicroDemo = (route: DemoRouteKey) => {
    switch (route) {
      case 'demo-advent':
        return (
          <div
            className="rounded-xl border p-3 space-y-2"
            style={{
              backgroundColor: '#FBF5EE',
              borderColor: 'rgba(185, 145, 98, 0.35)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium" style={{ color: BRAND.palette.burgundy }}>
                {adventDoorOpen ? copy.experiences.inlineLabels.adventDoorOpen : copy.experiences.inlineLabels.adventDoorClosed}
              </span>
              <button
                type="button"
                onClick={() => setAdventDoorOpen((v) => !v)}
                className="min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: adventDoorOpen ? BRAND.palette.burgundy : BRAND.palette.white,
                  borderColor: adventDoorOpen ? BRAND.palette.burgundy : 'rgba(185, 145, 98, 0.5)',
                  color: adventDoorOpen ? '#FFFFFF' : BRAND.palette.charcoal,
                }}
              >
                {adventDoorOpen ? 'Close 24' : 'Open Door 24'}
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
              backgroundColor: '#FBF5EE',
              borderColor: 'rgba(185, 145, 98, 0.35)',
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
                    className="flex-1 min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-medium transition-colors"
                    style={
                      active
                        ? { backgroundColor: BRAND.palette.burgundy, color: '#FFFFFF' }
                        : { backgroundColor: BRAND.palette.white, color: BRAND.palette.charcoal }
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
              backgroundColor: '#FBF5EE',
              borderColor: 'rgba(185, 145, 98, 0.35)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium tabular-nums" style={{ color: BRAND.palette.burgundy }}>
                {copy.experiences.inlineLabels.babyMonthLabel} {activeBaby.month} · {activeBaby.weightKg} kg · {activeBaby.heightCm} cm
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Previous baby month"
                  onClick={() => setBabyMonthIdx((i) => (i > 0 ? i - 1 : 11))}
                  className="min-h-[28px] min-w-[28px] rounded-md border text-xs font-medium bg-white"
                  style={{ borderColor: 'rgba(185, 145, 98, 0.45)' }}
                >
                  −
                </button>
                <button
                  type="button"
                  aria-label="Next baby month"
                  onClick={() => setBabyMonthIdx((i) => (i < 11 ? i + 1 : 0))}
                  className="min-h-[28px] min-w-[28px] rounded-md border text-xs font-medium bg-white"
                  style={{ borderColor: 'rgba(185, 145, 98, 0.45)' }}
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
              backgroundColor: '#FBF5EE',
              borderColor: 'rgba(185, 145, 98, 0.35)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium inline-flex items-center gap-1" style={{ color: BRAND.palette.burgundy }}>
                {capsuleUnlocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                <span>{capsuleUnlocked ? copy.experiences.inlineLabels.capsuleOpened : '2044 Vault'}</span>
              </span>
              <button
                type="button"
                onClick={() => setCapsuleUnlocked((v) => !v)}
                className="min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors"
                style={{
                  backgroundColor: capsuleUnlocked ? BRAND.palette.burgundy : BRAND.palette.white,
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
              backgroundColor: '#FBF5EE',
              borderColor: 'rgba(185, 145, 98, 0.35)',
            }}
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWeddingTab('wedding')}
                className="flex-1 min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors"
                style={
                  weddingTab === 'wedding'
                    ? { backgroundColor: BRAND.palette.burgundy, color: '#FFFFFF' }
                    : { backgroundColor: BRAND.palette.white, color: BRAND.palette.charcoal }
                }
              >
                {copy.experiences.inlineLabels.weddingLabel}
              </button>
              <button
                type="button"
                onClick={() => setWeddingTab('pregnancy')}
                className="flex-1 min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors"
                style={
                  weddingTab === 'pregnancy'
                    ? { backgroundColor: BRAND.palette.burgundy, color: '#FFFFFF' }
                    : { backgroundColor: BRAND.palette.white, color: BRAND.palette.charcoal }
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
              backgroundColor: '#FBF5EE',
              borderColor: 'rgba(185, 145, 98, 0.35)',
            }}
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCelebrationTab('countdown')}
                className="flex-1 min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors"
                style={
                  celebrationTab === 'countdown'
                    ? { backgroundColor: BRAND.palette.burgundy, color: '#FFFFFF' }
                    : { backgroundColor: BRAND.palette.white, color: BRAND.palette.charcoal }
                }
              >
                Countdown
              </button>
              <button
                type="button"
                onClick={() => setCelebrationTab('pdf')}
                className="flex-1 min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors"
                style={
                  celebrationTab === 'pdf'
                    ? { backgroundColor: BRAND.palette.burgundy, color: '#FFFFFF' }
                    : { backgroundColor: BRAND.palette.white, color: BRAND.palette.charcoal }
                }
              >
                PDF Book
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
          const isBlushTint = idx % 2 === 1;

          return (
            <motion.article
              key={item.route}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.14 }}
              transition={{ duration: 0.32, delay: idx * 0.04 }}
              className="group rounded-2xl border overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:shadow-lg"
              style={{
                backgroundColor: isBlushTint ? 'rgba(233, 213, 197, 0.25)' : BRAND.palette.white,
                borderColor: 'rgba(185, 145, 98, 0.38)',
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
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#2A1D1B]/80 via-[#2A1D1B]/22 to-transparent" />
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

                  {renderInlineMicroDemo(item.route)}
                </div>
              </div>

              <div
                className="px-5 py-3.5 border-t flex items-center justify-between gap-2"
                style={{ borderColor: 'rgba(185, 145, 98, 0.25)' }}
              >
                <button
                  type="button"
                  onClick={onCreateYours}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors hover:bg-[#E9D5C5]/40 whitespace-nowrap shrink-0"
                  style={{ color: BRAND.palette.charcoal }}
                >
                  {isAuthenticated ? t('nav.myWorkspace') : copy.experiences.createYours}
                </button>

                <button
                  type="button"
                  onClick={() => onOpenExplorer(item.route)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium text-white inline-flex items-center gap-1.5 transition-opacity hover:opacity-95 whitespace-nowrap shrink-0"
                  style={{ backgroundColor: BRAND.palette.burgundy }}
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

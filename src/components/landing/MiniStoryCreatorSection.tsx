import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  DEMO_EXPERIENCE_LIST,
  DEMO_STORY_IMAGE,
  STORYNORA_HERO_IMAGE,
  type DemoRouteKey,
} from '../../data/demoExperiences';
import { ALL_PDF_TEMPLATES } from '../../lib/pdfTemplates';
import { FONT_FAMILY_MAP } from '../../lib/themes';
import { useI18n } from '../../lib/i18n';
import { DEMO_ROUTE_LABELS, getLandingCopy } from '../../lib/landingI18n';
import { getLandingV2Copy } from '../../lib/landingV2I18n';

interface MiniStoryCreatorSectionProps {
  isAuthenticated: boolean;
  onCreateOwnStory: () => void;
  onOpenExplorer: (route: DemoRouteKey) => void;
}

const PRESET_PHOTOS = [
  { id: 'family-hero', label: 'Living Room Portrait', src: STORYNORA_HERO_IMAGE },
  { id: 'memory-wall', label: 'Polaroid Board', src: DEMO_EXPERIENCE_LIST[1].image },
  { id: 'baby-booties', label: 'Nursery Keepsake', src: DEMO_EXPERIENCE_LIST[2].image },
  { id: 'wedding-book', label: 'Linen & Blossoms', src: DEMO_EXPERIENCE_LIST[4].image },
  { id: 'celebration', label: 'Candlelit Table', src: DEMO_EXPERIENCE_LIST[5].image },
  { id: 'heirloom-star', label: 'Brass Heirloom', src: DEMO_STORY_IMAGE },
];

const ACCENT_OPTIONS = [
  { id: 'burgundy', label: 'Burgundy', color: '#7D243B', soft: '#F8ECF0' },
  { id: 'champagne', label: 'Champagne Gold', color: '#B99162', soft: '#FAF4EA' },
  { id: 'forest', label: 'Pine Forest', color: '#24583D', soft: '#EEF5F0' },
  { id: 'ocean', label: 'Nordic Slate', color: '#25678A', soft: '#EEF6FA' },
];

const CURATED_STYLE_IDS = [
  'classic-heirloom',
  'little-explorer',
  'blooming-memories',
  'christmas-memories',
  'rainbow-baby',
  'nordic-christmas',
];

export function MiniStoryCreatorSection({
  isAuthenticated,
  onCreateOwnStory,
  onOpenExplorer,
}: MiniStoryCreatorSectionProps) {
  const { language } = useI18n();
  const copy = getLandingCopy(language);
  const v2 = getLandingV2Copy(language);
  const routeLabels = DEMO_ROUTE_LABELS[language] || DEMO_ROUTE_LABELS.en;
  const prefersReducedMotion = useReducedMotion();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedExp, setSelectedExp] = useState<DemoRouteKey>('demo-memory-wall');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('classic-heirloom');
  const [familyName, setFamilyName] = useState<string>(copy.creator.defaultFamilyName);
  const [storyTitle, setStoryTitle] = useState<string>(copy.creator.defaultStoryTitle);
  const [accentId, setAccentId] = useState<string>('burgundy');
  const [photoId, setPhotoId] = useState<string>('family-hero');
  const [previewSpreadOpen, setPreviewSpreadOpen] = useState<boolean>(false);

  const curatedTemplates = useMemo(
    () => ALL_PDF_TEMPLATES.filter((tpl) => CURATED_STYLE_IDS.includes(tpl.id)),
    []
  );

  const activeTemplate = useMemo(
    () =>
      curatedTemplates.find((tpl) => tpl.id === selectedTemplateId) ||
      curatedTemplates[0] ||
      ALL_PDF_TEMPLATES[0],
    [curatedTemplates, selectedTemplateId]
  );

  const activeAccent =
    ACCENT_OPTIONS.find((a) => a.id === accentId) || ACCENT_OPTIONS[0];
  const activePhoto =
    PRESET_PHOTOS.find((p) => p.id === photoId) || PRESET_PHOTOS[0];

  const handleReset = () => {
    setStep(1);
    setSelectedExp('demo-memory-wall');
    setSelectedTemplateId('classic-heirloom');
    setFamilyName(copy.creator.defaultFamilyName);
    setStoryTitle(copy.creator.defaultStoryTitle);
    setAccentId('burgundy');
    setPhotoId('family-hero');
    setPreviewSpreadOpen(false);
  };

  const stepButtons: Array<{ id: 1 | 2 | 3 | 4; label: string }> = [
    { id: 1, label: copy.creator.step1Title },
    { id: 2, label: copy.creator.step2Title },
    { id: 3, label: copy.creator.step3Title },
    { id: 4, label: copy.creator.step4Title },
  ];

  const resolvedTitle = storyTitle.trim() || copy.creator.defaultStoryTitle;
  const resolvedFamily = familyName.trim() || copy.creator.defaultFamilyName;

  return (
    <section
      id="mini-creator"
      className="border-y"
      style={{
        backgroundColor: 'var(--app-surface)',
        borderColor: 'var(--app-border)',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-8">
        {/* Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p
              className="text-xs font-medium uppercase tracking-[0.14em]"
              style={{ color: 'var(--app-primary)' }}
            >
              {copy.creator.eyebrow}
            </p>
            <h2
              className="mt-2 font-serif-display text-3xl sm:text-4xl lg:text-[2.6rem] font-medium"
              style={{ color: 'var(--app-text)', textWrap: 'balance' }}
            >
              {copy.creator.heading}
            </h2>
            <p className="mt-2 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              {copy.creator.subheading}
            </p>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 self-start md:self-auto hover:opacity-90 transition-colors sm:whitespace-nowrap"
            style={{
              backgroundColor: 'var(--app-background)',
              borderColor: 'var(--app-border)',
              color: 'var(--app-text)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>{copy.creator.resetCta}</span>
          </button>
        </div>

        {/* Step Navigation Bar */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-2"
          role="tablist"
          aria-label="Interactive keepsake creator steps"
        >
          {stepButtons.map((item) => {
            const active = step === item.id;
            const completed = step > item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStep(item.id)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 transition-all text-left"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--app-primary)',
                        borderColor: 'var(--app-primary)',
                        color: 'var(--app-primary-fg)',
                      }
                    : completed
                    ? {
                        backgroundColor: 'var(--app-soft-accent)',
                        borderColor: 'var(--app-border)',
                        color: 'var(--app-soft-accent-fg)',
                      }
                    : {
                        backgroundColor: 'var(--app-background)',
                        borderColor: 'var(--app-border)',
                        color: 'var(--app-muted)',
                      }
                }
              >
                <span className="truncate">{item.label}</span>
                {completed && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* Builder Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-start">
          {/* Left: Interactive Controls */}
          <div
            className="lg:col-span-6 rounded-2xl border p-5 sm:p-6 space-y-5"
            style={{
              backgroundColor: 'var(--app-background)',
              borderColor: 'var(--app-border)',
            }}
          >
            {step === 1 && (
              <div className="space-y-4">
                <p className="text-xs font-medium uppercase tracking-[0.12em]" style={{ color: 'var(--app-primary)' }}>
                  {copy.creator.experienceLabel}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {DEMO_EXPERIENCE_LIST.map((exp) => {
                    const active = selectedExp === exp.route;
                    return (
                      <button
                        key={exp.route}
                        type="button"
                        onClick={() => setSelectedExp(exp.route)}
                        className="min-h-[54px] p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: active
                            ? 'var(--app-surface)'
                            : 'color-mix(in srgb, var(--app-surface) 68%, transparent)',
                          borderColor: active ? 'var(--app-primary)' : 'var(--app-border)',
                          boxShadow: active
                            ? '0 8px 20px -14px color-mix(in srgb, var(--app-primary) 42%, transparent)'
                            : 'none',
                        }}
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] uppercase tracking-[0.1em]" style={{ color: 'var(--app-accent)' }}>
                            {exp.indexLabel}
                          </p>
                          <p className="text-xs font-semibold truncate" style={{ color: 'var(--app-text)' }}>
                            {routeLabels[exp.route]}
                          </p>
                        </div>
                        {active && (
                          <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <p className="text-xs font-medium uppercase tracking-[0.12em]" style={{ color: 'var(--app-primary)' }}>
                  {copy.creator.templateLabel}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {curatedTemplates.map((tpl) => {
                    const active = selectedTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setSelectedTemplateId(tpl.id)}
                        className="p-3.5 rounded-xl border text-left transition-all space-y-1.5"
                        style={{
                          backgroundColor: active
                            ? 'var(--app-surface)'
                            : 'color-mix(in srgb, var(--app-surface) 68%, transparent)',
                          borderColor: active ? 'var(--app-primary)' : 'var(--app-border)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold truncate" style={{ color: 'var(--app-text)' }}>
                            {tpl.name}
                          </span>
                          <span className="flex items-center gap-1 shrink-0" aria-hidden="true">
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: tpl.palette.primaryAccent }} />
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: tpl.palette.secondaryAccent }} />
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: tpl.palette.highlightAccent }} />
                          </span>
                        </div>
                        <p className="text-[11px] line-clamp-2" style={{ color: 'var(--app-muted)' }}>
                          {tpl.tagline}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="mini-creator-family"
                    className="block text-xs font-medium mb-1.5"
                    style={{ color: 'var(--app-text)' }}
                  >
                    {copy.creator.familyNameLabel}
                  </label>
                  <input
                    id="mini-creator-family"
                    type="text"
                    maxLength={48}
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-base sm:text-sm focus:outline-none focus:ring-2"
                    style={{
                      backgroundColor: 'var(--app-surface)',
                      borderColor: 'var(--app-border)',
                      color: 'var(--app-text)',
                    }}
                  />
                </div>

                <div>
                  <label
                    htmlFor="mini-creator-title"
                    className="block text-xs font-medium mb-1.5"
                    style={{ color: 'var(--app-text)' }}
                  >
                    {copy.creator.storyTitleLabel}
                  </label>
                  <input
                    id="mini-creator-title"
                    type="text"
                    maxLength={58}
                    value={storyTitle}
                    onChange={(e) => setStoryTitle(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-base sm:text-sm focus:outline-none focus:ring-2"
                    style={{
                      backgroundColor: 'var(--app-surface)',
                      borderColor: 'var(--app-border)',
                      color: 'var(--app-text)',
                    }}
                  />
                </div>

                <div>
                  <p className="text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                    {copy.creator.accentLabel}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {ACCENT_OPTIONS.map((opt) => {
                      const active = accentId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAccentId(opt.id)}
                          className="min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition-all"
                          style={{
                            backgroundColor: active
                              ? 'var(--app-surface)'
                              : 'color-mix(in srgb, var(--app-surface) 68%, transparent)',
                            borderColor: active ? opt.color : 'var(--app-border)',
                            color: 'var(--app-text)',
                          }}
                        >
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: opt.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                    {copy.creator.photoLabel}
                  </p>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {PRESET_PHOTOS.map((photo) => {
                      const active = photoId === photo.id;
                      return (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => setPhotoId(photo.id)}
                          aria-label={photo.label}
                          className="relative aspect-square rounded-xl overflow-hidden border-2 transition-all"
                          style={{
                            borderColor: active ? 'var(--app-primary)' : 'var(--app-border)',
                          }}
                        >
                          <img
                            src={photo.src}
                            alt={photo.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <p className="text-xs font-medium uppercase tracking-[0.12em]" style={{ color: 'var(--app-primary)' }}>
                  {copy.creator.step4Title}
                </p>

                <div
                  className="rounded-xl border p-4 sm:p-5 space-y-2.5"
                  style={{
                    backgroundColor: 'var(--app-surface)',
                    borderColor: 'var(--app-primary)',
                    boxShadow: '0 12px 26px -18px color-mix(in srgb, var(--app-primary) 35%, transparent)',
                  }}
                >
                  <h3
                    className="font-serif-display text-2xl font-medium leading-tight"
                    style={{ color: 'var(--app-text)' }}
                  >
                    {v2.creatorConversion.heading}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    {v2.creatorConversion.subheading}
                  </p>
                </div>

                <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                  {copy.creator.previewFootnote}
                </p>

                <div className="app-btn-row app-mobile-stack gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={onCreateOwnStory}
                    className="app-btn-primary min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity sm:whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>{isAuthenticated ? v2.smartCta.openWorkspace : v2.creatorConversion.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenExplorer(selectedExp)}
                    className="app-btn-secondary min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-medium transition-colors sm:whitespace-nowrap"
                  >
                    {copy.experiences.exploreExperience}
                  </button>
                </div>
              </div>
            )}

            {/* Step Footer Controls */}
            <div
              className="pt-4 border-t app-btn-row justify-between gap-2.5 sm:gap-3"
              style={{ borderColor: 'var(--app-border)' }}
            >
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : 1))}
                className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span>{copy.creator.prevStep}</span>
              </button>

              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : 4))}
                  className="app-btn-primary min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <span>{copy.creator.nextStep}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setPreviewSpreadOpen((v) => !v)}
                  className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--app-surface)',
                    borderColor: activeAccent.color,
                    color: activeAccent.color,
                  }}
                >
                  {previewSpreadOpen ? 'View Cover' : 'Open Spread'}
                </button>
              )}
            </div>
          </div>

          {/* Right: Live Interactive Preview Stage */}
          <motion.div
            key={`${selectedExp}-${selectedTemplateId}-${accentId}-${photoId}-${previewSpreadOpen}`}
            initial={prefersReducedMotion ? false : { opacity: 0.7, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.22 }}
            className="lg:col-span-6 rounded-2xl border p-5 sm:p-6 space-y-4"
            style={{
              backgroundColor: activeTemplate.palette.paper,
              borderColor: activeAccent.color,
              boxShadow: '0 20px 44px -26px rgba(64, 49, 47, 0.28)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ color: activeTemplate.palette.mutedInk }}>
              <span className="uppercase tracking-[0.12em] font-medium" style={{ color: activeAccent.color }}>
                {routeLabels[selectedExp]} · {activeTemplate.name}
              </span>
              <span>{copy.creator.liveBadge}</span>
            </div>

            {!previewSpreadOpen ? (
              <div
                className="rounded-xl border p-4 sm:p-5 space-y-4"
                style={{
                  backgroundColor: activeTemplate.palette.frameBg,
                  borderColor: activeTemplate.palette.frameBorder,
                }}
              >
                <div className="aspect-[16/10] rounded-lg overflow-hidden relative">
                  <img
                    src={activePhoto.src}
                    alt={activePhoto.label}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                  <p className="absolute bottom-3 left-3.5 right-3.5 text-xs text-white/95 font-medium">
                    {resolvedFamily}
                  </p>
                </div>

                <div className="text-center space-y-1.5 px-2">
                  <p
                    className="text-[11px] uppercase tracking-[0.16em]"
                    style={{ color: activeAccent.color }}
                  >
                    STORYNORA · {activeTemplate.categoryLabel}
                  </p>
                  <h3
                    className="text-2xl sm:text-3xl font-medium leading-tight"
                    style={{
                      color: activeTemplate.palette.ink,
                      fontFamily: FONT_FAMILY_MAP[activeTemplate.defaultFont],
                    }}
                  >
                    {resolvedTitle}
                  </h3>
                  <p className="font-handwritten text-xl" style={{ color: activeAccent.color }}>
                    {resolvedFamily}
                  </p>
                </div>
              </div>
            ) : (
              <div
                className="rounded-xl border grid grid-cols-1 sm:grid-cols-2 overflow-hidden"
                style={{
                  backgroundColor: activeTemplate.palette.frameBg,
                  borderColor: activeTemplate.palette.frameBorder,
                }}
              >
                <div
                  className="p-5 flex flex-col justify-between border-b sm:border-b-0 sm:border-r"
                  style={{ borderColor: activeTemplate.palette.frameBorder }}
                >
                  <div className="space-y-2">
                    <p className="text-[10px] uppercase tracking-[0.14em]" style={{ color: activeAccent.color }}>
                      Page 01 · Dedication
                    </p>
                    <h4
                      className="text-xl font-medium"
                      style={{
                        color: activeTemplate.palette.ink,
                        fontFamily: FONT_FAMILY_MAP[activeTemplate.defaultFont],
                      }}
                    >
                      {resolvedTitle}
                    </h4>
                    <p className="text-xs leading-relaxed" style={{ color: activeTemplate.palette.mutedInk }}>
                      Curated for {resolvedFamily} using the {activeTemplate.name} keepsake layout.
                    </p>
                  </div>
                  <p className="font-handwritten text-lg mt-4" style={{ color: activeAccent.color }}>
                    “Moments worth keeping forever.”
                  </p>
                </div>
                <div className="p-4 flex flex-col gap-2">
                  <div className="aspect-[4/3] rounded-lg overflow-hidden">
                    <img
                      src={activePhoto.src}
                      alt={activePhoto.label}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-[11px] text-center" style={{ color: activeTemplate.palette.mutedInk }}>
                    {activePhoto.label} · Printable PDF Layout
                  </p>
                </div>
              </div>
            )}

            <div className="app-btn-row app-mobile-stack justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPreviewSpreadOpen((v) => !v)}
                className="min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center text-xs font-medium underline underline-offset-4"
                style={{ color: activeAccent.color }}
              >
                {previewSpreadOpen ? 'Show Cover Preview' : 'Peek Open Book Spread'}
              </button>

              <button
                type="button"
                onClick={onCreateOwnStory}
                className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-white inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition-opacity sm:whitespace-nowrap"
                style={{ backgroundColor: activeAccent.color }}
              >
                <span>{isAuthenticated ? v2.smartCta.openWorkspace : v2.smartCta.createStory}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

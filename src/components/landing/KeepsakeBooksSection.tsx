import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Columns2,
  FileDown,
  MoveHorizontal,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import {
  DEMO_EXPERIENCE_LIST,
  STORYNORA_HERO_IMAGE,
  type DemoRouteKey,
} from '../../data/demoExperiences';
import { getPdfTemplate } from '../../lib/pdfTemplates';
import { FONT_FAMILY_MAP } from '../../lib/themes';
import { BRAND } from '../../lib/brand';
import { useI18n } from '../../lib/i18n';
import { getLandingCopy } from '../../lib/landingI18n';
import { getLandingV2Copy, type DigitalToKeepsakeId } from '../../lib/landingV2I18n';
import { PdfTemplateCoverCard } from '../workspace/PdfTemplateCoverCard';

interface KeepsakeBooksSectionProps {
  onOpenKeepsakesDemo: (route: DemoRouteKey) => void;
  onJumpToCreator: () => void;
}

const BOOK_IMAGES = [
  DEMO_EXPERIENCE_LIST[0].image,
  DEMO_EXPERIENCE_LIST[1].image,
  DEMO_EXPERIENCE_LIST[2].image,
  DEMO_EXPERIENCE_LIST[3].image,
  DEMO_EXPERIENCE_LIST[4].image,
  DEMO_EXPERIENCE_LIST[5].image,
  STORYNORA_HERO_IMAGE,
];

export function KeepsakeBooksSection({
  onOpenKeepsakesDemo,
  onJumpToCreator,
}: KeepsakeBooksSectionProps) {
  const { language } = useI18n();
  const copy = getLandingCopy(language);
  const v2 = getLandingV2Copy(language);
  const dtk = v2.digitalToKeepsake;
  const prefersReducedMotion = useReducedMotion();

  const [selectedCaseId, setSelectedCaseId] = useState<DigitalToKeepsakeId>('wall-book');
  const [selectedStyleByCase, setSelectedStyleByCase] = useState<Record<string, string>>({});
  const [activePageIdx, setActivePageIdx] = useState<0 | 1 | 2>(1);
  const [compareMode, setCompareMode] = useState<'panels' | 'slider'>('panels');
  const [sliderPos, setSliderPos] = useState<number>(52);

  const activeCase = useMemo(
    () => dtk.cases.find((c) => c.id === selectedCaseId) || dtk.cases[0],
    [dtk.cases, selectedCaseId]
  );

  const activeTemplateId =
    selectedStyleByCase[activeCase.id] || activeCase.defaultTemplateId;
  const template = getPdfTemplate(activeTemplateId);
  const availableBookStyles = activeCase.bookStyleIds.map((id) => getPdfTemplate(id));
  const spreadImage = BOOK_IMAGES[activeCase.imageIndex] || STORYNORA_HERO_IMAGE;

  const handleSelectCase = (id: DigitalToKeepsakeId) => {
    setSelectedCaseId(id);
    setActivePageIdx(1);
  };

  const renderDigitalPanel = () => (
    <div
      className="h-full rounded-2xl border p-5 sm:p-6 flex flex-col justify-between gap-4"
      style={{
        backgroundColor: BRAND.palette.ivory,
        borderColor: 'rgba(185, 145, 98, 0.42)',
      }}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[11px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: BRAND.palette.burgundy }}
          >
            {dtk.digitalSideLabel}
          </span>
          <span className="text-[11px] font-medium" style={{ color: BRAND.palette.gold }}>
            {activeCase.digitalLabel}
          </span>
        </div>

        <h3 className="font-serif-display text-2xl font-medium" style={{ color: BRAND.palette.charcoal }}>
          {activeCase.digitalSubtitle}
        </h3>

        <div className="aspect-[16/9] rounded-xl overflow-hidden border relative" style={{ borderColor: 'rgba(185, 145, 98, 0.35)' }}>
          <img
            src={spreadImage}
            alt={activeCase.digitalLabel}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1F1513]/75 via-transparent to-transparent" />
          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white text-xs">
            <span className="font-medium">{activeCase.digitalLabel}</span>
            <span className="text-[11px] text-[#E9D5C5]">Interactive View</span>
          </div>
        </div>

        <ul className="space-y-2 pt-1">
          {activeCase.digitalItems.map((bullet) => (
            <li key={bullet} className="flex items-start gap-2 text-xs leading-relaxed" style={{ color: BRAND.palette.muted }}>
              <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: BRAND.palette.burgundy }} />
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
      </div>

      <button
        type="button"
        onClick={() => onOpenKeepsakesDemo(activeCase.demoRoute)}
        className="min-h-[40px] px-4 py-2 rounded-xl border text-xs font-medium bg-white hover:bg-[#FBF5EE] inline-flex items-center justify-center gap-1.5 transition-colors self-start"
        style={{
          borderColor: 'rgba(185, 145, 98, 0.55)',
          color: BRAND.palette.charcoal,
        }}
      >
        <Play className="w-3.5 h-3.5" style={{ color: BRAND.palette.burgundy }} />
        <span>{dtk.openSampleCta}</span>
      </button>
    </div>
  );

  const renderPdfKeepsakePanel = () => (
    <div
      className="h-full rounded-2xl border p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-md"
      style={{
        backgroundColor: template.palette.paper,
        borderColor: template.palette.frameBorder,
      }}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className="text-[11px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: template.palette.primaryAccent }}
          >
            {dtk.keepsakeSideLabel}
          </span>
          <span className="text-[11px] font-medium tabular-nums" style={{ color: template.palette.mutedInk }}>
            {template.name} · {activeCase.pagesLabel}
          </span>
        </div>

        {/* Interactive Interior Page Switcher */}
        <div className="flex flex-wrap sm:grid sm:grid-cols-3 gap-1.5" role="tablist" aria-label={dtk.browsePagesLabel}>
          {[
            { idx: 0 as const, label: dtk.pageDedication },
            { idx: 1 as const, label: dtk.pagePhotoSpread },
            { idx: 2 as const, label: dtk.pageChapterNotes },
          ].map((tab) => {
            const active = activePageIdx === tab.idx;
            return (
              <button
                key={tab.idx}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActivePageIdx(tab.idx)}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: template.palette.primaryAccent,
                        borderColor: template.palette.primaryAccent,
                        color: '#FFFFFF',
                      }
                    : {
                        backgroundColor: template.palette.frameBg,
                        borderColor: template.palette.frameBorder,
                        color: template.palette.ink,
                      }
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Open Two-Page Spread Content */}
        <motion.div
          key={`${activeCase.id}-${template.id}-${activePageIdx}`}
          initial={prefersReducedMotion ? false : { opacity: 0.88, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-xl border overflow-hidden grid grid-cols-1 sm:grid-cols-12"
          style={{
            backgroundColor: template.palette.frameBg,
            borderColor: template.palette.frameBorder,
          }}
        >
          {activePageIdx === 0 && (
            <>
              <div className="sm:col-span-5 p-3 flex items-center justify-center border-b sm:border-b-0 sm:border-r" style={{ borderColor: template.palette.frameBorder, backgroundColor: template.palette.secondaryTint }}>
                <div className="w-full max-w-[175px]">
                  <PdfTemplateCoverCard
                    template={template}
                    selected
                    compact
                    sampleTitle={activeCase.bookTitle}
                    onSelect={() => {}}
                  />
                </div>
              </div>
              <div className="sm:col-span-7 p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.14em]" style={{ color: template.palette.primaryAccent }}>
                    {activeCase.keepsakeLabel}
                  </p>
                  <h4
                    className="text-2xl font-medium leading-tight"
                    style={{
                      color: template.palette.ink,
                      fontFamily: FONT_FAMILY_MAP[template.defaultFont],
                    }}
                  >
                    {activeCase.bookTitle}
                  </h4>
                  <p className="text-xs leading-relaxed" style={{ color: template.palette.mutedInk }}>
                    {activeCase.summary}
                  </p>
                </div>
                <p className="font-handwritten text-xl" style={{ color: template.palette.primaryAccent }}>
                  {activeCase.dedicationQuote}
                </p>
              </div>
            </>
          )}

          {activePageIdx === 1 && (
            <>
              <div
                className="sm:col-span-6 p-5 flex flex-col justify-between gap-3 border-b sm:border-b-0 sm:border-r"
                style={{ borderColor: template.palette.frameBorder }}
              >
                <div className="space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.14em]" style={{ color: template.palette.primaryAccent }}>
                    Pages 14–15 · {template.name}
                  </p>
                  <h4
                    className="text-xl sm:text-2xl font-medium leading-tight"
                    style={{
                      color: template.palette.ink,
                      fontFamily: FONT_FAMILY_MAP[template.defaultFont],
                    }}
                  >
                    {activeCase.spreadHeading}
                  </h4>
                  <p className="text-xs leading-relaxed" style={{ color: template.palette.mutedInk }}>
                    {activeCase.spreadCaption}
                  </p>
                </div>
                <p className="font-handwritten text-lg" style={{ color: template.palette.primaryAccent }}>
                  {activeCase.dedicationQuote}
                </p>
              </div>
              <div className="sm:col-span-6 p-4 flex flex-col justify-between gap-2" style={{ backgroundColor: template.palette.secondaryTint }}>
                <div className="aspect-[4/3] rounded-lg overflow-hidden border bg-white p-1" style={{ borderColor: template.palette.frameBorder }}>
                  <img
                    src={spreadImage}
                    alt={activeCase.spreadHeading}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-xs"
                  />
                </div>
                <p className="text-[11px] text-center tabular-nums" style={{ color: template.palette.mutedInk }}>
                  {activeCase.pagesLabel}
                </p>
              </div>
            </>
          )}

          {activePageIdx === 2 && (
            <>
              <div
                className="sm:col-span-7 p-5 flex flex-col justify-between gap-3 border-b sm:border-b-0 sm:border-r"
                style={{ borderColor: template.palette.frameBorder }}
              >
                <div className="space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.14em]" style={{ color: template.palette.primaryAccent }}>
                    Archival Notes & Tributes
                  </p>
                  <h4
                    className="text-xl font-medium leading-tight"
                    style={{
                      color: template.palette.ink,
                      fontFamily: FONT_FAMILY_MAP[template.defaultFont],
                    }}
                  >
                    {activeCase.chapterHeading}
                  </h4>
                  <p className="text-xs leading-relaxed" style={{ color: template.palette.mutedInk }}>
                    {activeCase.chapterNote}
                  </p>
                </div>
                <p className="text-[11px]" style={{ color: template.palette.mutedInk }}>
                  {template.tagline}
                </p>
              </div>
              <div className="sm:col-span-5 p-4 flex flex-col justify-between gap-2" style={{ backgroundColor: template.palette.secondaryTint }}>
                <div className="aspect-square rounded-lg overflow-hidden border bg-white p-1.5" style={{ borderColor: template.palette.frameBorder }}>
                  <img
                    src={spreadImage}
                    alt={activeCase.chapterHeading}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-xs"
                  />
                </div>
              </div>
            </>
          )}
        </motion.div>
      </div>

      {/* Book Style Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium mr-1" style={{ color: template.palette.mutedInk }}>
            {dtk.bookDesignLabel}:
          </span>
          {availableBookStyles.map((tpl) => {
            const active = tpl.id === template.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() =>
                  setSelectedStyleByCase((prev) => ({ ...prev, [activeCase.id]: tpl.id }))
                }
                className="min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors"
                style={{
                  backgroundColor: active ? tpl.palette.primaryAccent : tpl.palette.frameBg,
                  borderColor: active ? tpl.palette.primaryAccent : tpl.palette.frameBorder,
                  color: active ? '#FFFFFF' : tpl.palette.ink,
                }}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: active ? '#FFFFFF' : tpl.palette.primaryAccent }}
                  aria-hidden="true"
                />
                <span>{tpl.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <section
      id="keepsakes"
      className="border-b"
      style={{
        backgroundColor: BRAND.palette.white,
        borderColor: 'rgba(185, 145, 98, 0.28)',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-8">
        {/* Heading + Digital PDF Clarification */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p
              className="text-xs font-medium uppercase tracking-[0.14em]"
              style={{ color: BRAND.palette.burgundy }}
            >
              {dtk.eyebrow} · {dtk.flowPill}
            </p>
            <h2
              className="mt-2 font-serif-display text-3xl sm:text-4xl lg:text-[2.6rem] font-medium leading-tight"
              style={{ color: BRAND.palette.charcoal, textWrap: 'balance' }}
            >
              {dtk.heading}
            </h2>
            <p className="mt-2 text-sm sm:text-base leading-relaxed" style={{ color: BRAND.palette.muted }}>
              {dtk.subheading}
            </p>
          </div>

          <p className="text-xs inline-flex items-start gap-1.5 max-w-xs" style={{ color: BRAND.palette.muted }}>
            <FileDown className="w-4 h-4 shrink-0 mt-0.5" style={{ color: BRAND.palette.burgundy }} />
            <span>{dtk.digitalNote}</span>
          </p>
        </div>

        {/* Transformation Presets + View Mode Toggle */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 flex-1">
            {dtk.cases.map((item) => {
              const active = item.id === activeCase.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectCase(item.id)}
                  aria-pressed={active}
                  className="min-h-[58px] px-3.5 py-2.5 rounded-xl border text-left transition-all flex flex-col justify-between"
                  style={{
                    backgroundColor: active ? BRAND.palette.burgundy : BRAND.palette.ivory,
                    borderColor: active ? BRAND.palette.burgundy : 'rgba(185, 145, 98, 0.4)',
                    color: active ? '#FFFFFF' : BRAND.palette.charcoal,
                  }}
                >
                  <span className="text-[11px] opacity-85 truncate">
                    {item.digitalLabel} →
                  </span>
                  <span className="text-xs font-semibold truncate">{item.keepsakeLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Two-Panel vs. Comparison Slider Toggle */}
          <div
            className="inline-flex items-center p-1 rounded-xl border self-start lg:self-auto shrink-0"
            style={{
              backgroundColor: BRAND.palette.ivory,
              borderColor: 'rgba(185, 145, 98, 0.42)',
            }}
          >
            <button
              type="button"
              onClick={() => setCompareMode('panels')}
              className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              style={
                compareMode === 'panels'
                  ? { backgroundColor: BRAND.palette.burgundy, color: '#FFFFFF' }
                  : { color: BRAND.palette.charcoal }
              }
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>{dtk.sideBySideMode}</span>
            </button>
            <button
              type="button"
              onClick={() => setCompareMode('slider')}
              className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              style={
                compareMode === 'slider'
                  ? { backgroundColor: BRAND.palette.burgundy, color: '#FFFFFF' }
                  : { color: BRAND.palette.charcoal }
              }
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{dtk.sliderMode}</span>
            </button>
          </div>
        </div>

        {/* Comparison Viewport */}
        {compareMode === 'panels' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5">{renderDigitalPanel()}</div>
            <div className="lg:col-span-7">{renderPdfKeepsakePanel()}</div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Interactive Comparison Slider: Identical Bounding Stage Left (Digital) vs Right (PDF Book) */}
            <div
              className="relative rounded-2xl border overflow-hidden select-none h-[400px] sm:h-[430px]"
              style={{
                borderColor: 'rgba(185, 145, 98, 0.45)',
                backgroundColor: template.palette.paper,
              }}
            >
              {/* Underlay: Finished Digital PDF Keepsake Spread (Right / Full Base) */}
              <div
                className="absolute inset-0 p-5 sm:p-8 flex flex-col justify-between"
                style={{
                  backgroundColor: template.palette.paper,
                  color: template.palette.ink,
                }}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className="uppercase tracking-[0.14em] font-semibold"
                    style={{ color: template.palette.primaryAccent }}
                  >
                    {dtk.keepsakeSideLabel}
                  </span>
                  <span className="tabular-nums" style={{ color: template.palette.mutedInk }}>
                    {template.name} · {activeCase.pagesLabel}
                  </span>
                </div>

                <div
                  className="rounded-xl border grid grid-cols-1 sm:grid-cols-12 overflow-hidden flex-1 my-3 shadow-sm"
                  style={{
                    backgroundColor: template.palette.frameBg,
                    borderColor: template.palette.frameBorder,
                  }}
                >
                  <div
                    className="sm:col-span-6 p-4 sm:p-5 flex flex-col justify-between border-b sm:border-b-0 sm:border-r"
                    style={{ borderColor: template.palette.frameBorder }}
                  >
                    <div className="space-y-2">
                      <p className="text-[10px] uppercase tracking-[0.14em]" style={{ color: template.palette.primaryAccent }}>
                        {activeCase.keepsakeLabel} · {template.name}
                      </p>
                      <h4
                        className="text-xl sm:text-2xl font-medium leading-tight"
                        style={{
                          color: template.palette.ink,
                          fontFamily: FONT_FAMILY_MAP[template.defaultFont],
                        }}
                      >
                        {activePageIdx === 0
                          ? activeCase.bookTitle
                          : activePageIdx === 1
                          ? activeCase.spreadHeading
                          : activeCase.chapterHeading}
                      </h4>
                      <p className="text-xs leading-relaxed line-clamp-3" style={{ color: template.palette.mutedInk }}>
                        {activePageIdx === 0
                          ? activeCase.summary
                          : activePageIdx === 1
                          ? activeCase.spreadCaption
                          : activeCase.chapterNote}
                      </p>
                    </div>
                    <p className="font-handwritten text-lg" style={{ color: template.palette.primaryAccent }}>
                      {activeCase.dedicationQuote}
                    </p>
                  </div>

                  <div
                    className="sm:col-span-6 p-4 flex items-center justify-center"
                    style={{ backgroundColor: template.palette.secondaryTint }}
                  >
                    <div
                      className="w-full h-full max-h-[220px] rounded-lg overflow-hidden border bg-white p-1.5"
                      style={{ borderColor: template.palette.frameBorder }}
                    >
                      <img
                        src={spreadImage}
                        alt={activeCase.bookTitle}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover rounded-xs"
                      />
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-right tabular-nums" style={{ color: template.palette.mutedInk }}>
                  {activeCase.bookTitle} · Print-Ready Digital PDF
                </p>
              </div>

              {/* Overlay Clipped Layer: Interactive Digital Experience (Left) */}
              <div
                className="absolute inset-0 p-5 sm:p-8 flex flex-col justify-between pointer-events-none"
                style={{
                  backgroundColor: BRAND.palette.ivory,
                  clipPath: `inset(0 ${100 - sliderPos}% 0 0)`,
                }}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span
                    className="uppercase tracking-[0.14em] font-semibold"
                    style={{ color: BRAND.palette.burgundy }}
                  >
                    {dtk.digitalSideLabel}
                  </span>
                  <span className="font-medium" style={{ color: BRAND.palette.gold }}>
                    {activeCase.digitalLabel}
                  </span>
                </div>

                <div className="flex-1 my-3 rounded-xl overflow-hidden border relative" style={{ borderColor: 'rgba(185, 145, 98, 0.35)' }}>
                  <img
                    src={spreadImage}
                    alt={activeCase.digitalLabel}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1F1513]/80 via-black/15 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 text-white space-y-1">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#E9D5C5]">
                      {activeCase.digitalLabel}
                    </p>
                    <p className="font-serif-display text-2xl sm:text-3xl font-medium leading-tight">
                      {activeCase.digitalSubtitle}
                    </p>
                  </div>
                </div>

                <p className="text-[11px]" style={{ color: BRAND.palette.muted }}>
                  {activeCase.digitalItems[0]}
                </p>
              </div>

              {/* Divider Line & Handle */}
              <div
                aria-hidden="true"
                className="absolute top-0 bottom-0 w-0.5 pointer-events-none"
                style={{
                  left: `${sliderPos}%`,
                  backgroundColor: BRAND.palette.burgundy,
                }}
              >
                <div
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full border-2 flex items-center justify-center shadow-md"
                  style={{
                    backgroundColor: BRAND.palette.white,
                    borderColor: BRAND.palette.burgundy,
                    color: BRAND.palette.burgundy,
                  }}
                >
                  <MoveHorizontal className="w-4 h-4" />
                </div>
              </div>
            </div>

            {/* External Controls: Range Scrubber + Page & Style Switcher */}
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium whitespace-nowrap" style={{ color: BRAND.palette.charcoal }}>
                {activeCase.digitalLabel}
              </span>
              <input
                type="range"
                min={10}
                max={90}
                value={sliderPos}
                onChange={(e) => setSliderPos(Number(e.target.value))}
                aria-label={dtk.sliderAriaLabel}
                className="w-full accent-[#7D243B] cursor-ew-resize"
              />
              <span className="text-xs font-medium whitespace-nowrap" style={{ color: BRAND.palette.burgundy }}>
                {activeCase.keepsakeLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label={dtk.browsePagesLabel}>
                {[
                  { idx: 0 as const, label: dtk.pageDedication },
                  { idx: 1 as const, label: dtk.pagePhotoSpread },
                  { idx: 2 as const, label: dtk.pageChapterNotes },
                ].map((tab) => {
                  const active = activePageIdx === tab.idx;
                  return (
                    <button
                      key={tab.idx}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActivePageIdx(tab.idx)}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap transition-colors"
                      style={
                        active
                          ? {
                              backgroundColor: template.palette.primaryAccent,
                              borderColor: template.palette.primaryAccent,
                              color: '#FFFFFF',
                            }
                          : {
                              backgroundColor: BRAND.palette.ivory,
                              borderColor: 'rgba(185, 145, 98, 0.42)',
                              color: BRAND.palette.charcoal,
                            }
                      }
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {availableBookStyles.map((tpl) => {
                  const active = tpl.id === template.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() =>
                        setSelectedStyleByCase((prev) => ({ ...prev, [activeCase.id]: tpl.id }))
                      }
                      className="min-h-[30px] px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors"
                      style={{
                        backgroundColor: active ? tpl.palette.primaryAccent : tpl.palette.frameBg,
                        borderColor: active ? tpl.palette.primaryAccent : tpl.palette.frameBorder,
                        color: active ? '#FFFFFF' : tpl.palette.ink,
                      }}
                    >
                      <span>{tpl.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Section Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onJumpToCreator}
            className="min-h-[42px] px-4 py-2 rounded-xl border text-xs font-medium bg-white hover:bg-[#FBF5EE] transition-colors"
            style={{
              borderColor: 'rgba(185, 145, 98, 0.55)',
              color: BRAND.palette.charcoal,
            }}
          >
            {dtk.tryCreatorCta}
          </button>

          <button
            type="button"
            onClick={() => onOpenKeepsakesDemo(activeCase.demoRoute)}
            className="min-h-[42px] px-5 py-2 rounded-xl text-xs font-medium text-white inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity"
            style={{ backgroundColor: BRAND.palette.burgundy }}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{copy.keepsakes.exploreCta}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}

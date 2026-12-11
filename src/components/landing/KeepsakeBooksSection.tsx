import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Printer,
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
import { PdfTemplateCoverCard } from '../workspace/PdfTemplateCoverCard';

interface KeepsakeBooksSectionProps {
  onOpenKeepsakesDemo: (route: DemoRouteKey) => void;
  onJumpToCreator: () => void;
}

const BOOK_IMAGES = [
  STORYNORA_HERO_IMAGE,
  DEMO_EXPERIENCE_LIST[0].image,
  DEMO_EXPERIENCE_LIST[1].image,
  DEMO_EXPERIENCE_LIST[2].image,
  DEMO_EXPERIENCE_LIST[3].image,
  DEMO_EXPERIENCE_LIST[4].image,
  DEMO_EXPERIENCE_LIST[5].image,
];

export function KeepsakeBooksSection({
  onOpenKeepsakesDemo,
  onJumpToCreator,
}: KeepsakeBooksSectionProps) {
  const { language } = useI18n();
  const copy = getLandingCopy(language);
  const prefersReducedMotion = useReducedMotion();
  const genres = copy.keepsakes.genres;

  const [selectedIdx, setSelectedIdx] = useState(0);
  const activeGenre = genres[selectedIdx] || genres[0];
  const template = getPdfTemplate(activeGenre.templateId);
  const spreadImage = BOOK_IMAGES[activeGenre.imageIndex] || STORYNORA_HERO_IMAGE;

  return (
    <section
      id="keepsakes"
      className="border-b"
      style={{
        backgroundColor: BRAND.palette.white,
        borderColor: 'rgba(185, 145, 98, 0.28)',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p
              className="text-xs font-medium uppercase tracking-[0.14em]"
              style={{ color: BRAND.palette.burgundy }}
            >
              {copy.keepsakes.eyebrow}
            </p>
            <h2
              className="mt-2 font-serif-display text-3xl sm:text-4xl font-medium"
              style={{ color: BRAND.palette.charcoal, textWrap: 'balance' }}
            >
              {copy.keepsakes.heading}
            </h2>
            <p className="mt-2 text-sm sm:text-base leading-relaxed" style={{ color: BRAND.palette.muted }}>
              {copy.keepsakes.subheading}
            </p>
          </div>

          <p className="text-xs inline-flex items-center gap-1.5 max-w-xs" style={{ color: BRAND.palette.muted }}>
            <Printer className="w-3.5 h-3.5 shrink-0" style={{ color: BRAND.palette.burgundy }} />
            <span>{copy.keepsakes.note}</span>
          </p>
        </div>

        {/* Genre Selector Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {genres.map((genre, idx) => {
            const active = idx === selectedIdx;
            return (
              <button
                key={genre.id}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className="min-h-[64px] p-3 rounded-xl border text-left transition-all flex flex-col justify-between"
                style={{
                  backgroundColor: active ? BRAND.palette.burgundy : BRAND.palette.ivory,
                  borderColor: active ? BRAND.palette.burgundy : 'rgba(185, 145, 98, 0.36)',
                  color: active ? '#FFFFFF' : BRAND.palette.charcoal,
                }}
              >
                <span className="text-xs font-semibold leading-snug">{genre.title}</span>
                <span
                  className="text-[10px] mt-1 tabular-nums"
                  style={{ color: active ? 'rgba(255,255,255,0.82)' : BRAND.palette.muted }}
                >
                  {genre.pagesLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Interactive Cover + Open Book Spread Showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          {/* Left: Real PDF Cover Card from Template Library */}
          <div className="lg:col-span-4 max-w-[280px] mx-auto w-full">
            <PdfTemplateCoverCard
              template={template}
              selected
              sampleTitle={activeGenre.sampleTitle}
              onSelect={() => setSelectedIdx(selectedIdx)}
            />
          </div>

          {/* Right: Open Two-Page Spread Preview */}
          <div className="lg:col-span-8 space-y-4">
            <motion.div
              key={activeGenre.id}
              initial={prefersReducedMotion ? false : { opacity: 0.9, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-2xl border overflow-hidden grid grid-cols-1 sm:grid-cols-2 shadow-lg"
              style={{
                backgroundColor: template.palette.paper,
                borderColor: template.palette.frameBorder,
              }}
            >
                {/* Left Book Page */}
                <div
                  className="p-6 sm:p-7 flex flex-col justify-between border-b sm:border-b-0 sm:border-r min-h-[260px]"
                  style={{ borderColor: template.palette.frameBorder }}
                >
                  <div className="space-y-2.5">
                    <p
                      className="text-[11px] uppercase tracking-[0.14em] font-semibold"
                      style={{ color: template.palette.primaryAccent }}
                    >
                      {activeGenre.coverTag} · {copy.keepsakes.spreadLabel}
                    </p>
                    <h3
                      className="text-2xl sm:text-3xl font-medium leading-tight"
                      style={{
                        color: template.palette.ink,
                        fontFamily: FONT_FAMILY_MAP[template.defaultFont],
                      }}
                    >
                      {activeGenre.sampleTitle}
                    </h3>
                    <p className="text-xs sm:text-sm leading-relaxed" style={{ color: template.palette.mutedInk }}>
                      {activeGenre.subtitle}
                    </p>
                  </div>

                  <div className="pt-5 space-y-2">
                    <p
                      className="font-handwritten text-xl leading-snug"
                      style={{ color: template.palette.primaryAccent }}
                    >
                      {activeGenre.leftPageQuote}
                    </p>
                    <p className="text-[11px]" style={{ color: template.palette.mutedInk }}>
                      {activeGenre.rightPageNote}
                    </p>
                  </div>
                </div>

                {/* Right Book Page */}
                <div
                  className="p-5 sm:p-6 flex flex-col justify-between gap-3"
                  style={{ backgroundColor: template.palette.frameBg }}
                >
                  <div className="aspect-[4/3] rounded-xl overflow-hidden border" style={{ borderColor: template.palette.frameBorder }}>
                    <img
                      src={spreadImage}
                      alt={activeGenre.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px]" style={{ color: template.palette.mutedInk }}>
                    <span>{template.name}</span>
                    <span className="tabular-nums">{activeGenre.pagesLabel}</span>
                  </div>
                </div>
              </motion.div>

            {/* Spread Navigation + CTAs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={copy.keepsakes.prevPage}
                  onClick={() => setSelectedIdx((i) => (i > 0 ? i - 1 : genres.length - 1))}
                  className="min-h-[40px] min-w-[40px] rounded-xl border flex items-center justify-center bg-white hover:bg-[#FBF5EE] transition-colors"
                  style={{ borderColor: 'rgba(185, 145, 98, 0.45)', color: BRAND.palette.charcoal }}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label={copy.keepsakes.nextPage}
                  onClick={() => setSelectedIdx((i) => (i + 1) % genres.length)}
                  className="min-h-[40px] min-w-[40px] rounded-xl border flex items-center justify-center bg-white hover:bg-[#FBF5EE] transition-colors"
                  style={{ borderColor: 'rgba(185, 145, 98, 0.45)', color: BRAND.palette.charcoal }}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <span className="text-xs tabular-nums ml-1" style={{ color: BRAND.palette.muted }}>
                  {selectedIdx + 1} / {genres.length}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onJumpToCreator}
                  className="min-h-[42px] px-4 py-2 rounded-xl border text-xs font-medium bg-white hover:bg-[#FBF5EE] transition-colors"
                  style={{
                    borderColor: 'rgba(185, 145, 98, 0.55)',
                    color: BRAND.palette.charcoal,
                  }}
                >
                  {copy.keepsakes.customizeCta}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenKeepsakesDemo('demo-birthdays')}
                  className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-medium text-white inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity"
                  style={{ backgroundColor: BRAND.palette.burgundy }}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{copy.keepsakes.exploreCta}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

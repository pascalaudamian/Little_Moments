import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Calendar } from 'lucide-react';
import {
  DEMO_EXPERIENCE_LIST,
  STORYNORA_HERO_IMAGE,
} from '../../data/demoExperiences';
import { BRAND } from '../../lib/brand';
import { useI18n } from '../../lib/i18n';
import { getLandingCopy } from '../../lib/landingI18n';

const TIMELINE_IMAGES = [
  STORYNORA_HERO_IMAGE,
  DEMO_EXPERIENCE_LIST[0].image,
  DEMO_EXPERIENCE_LIST[1].image,
  DEMO_EXPERIENCE_LIST[2].image,
  DEMO_EXPERIENCE_LIST[3].image,
  DEMO_EXPERIENCE_LIST[4].image,
  DEMO_EXPERIENCE_LIST[5].image,
];

export function FamilyTimelineSection() {
  const { language } = useI18n();
  const copy = getLandingCopy(language);
  const prefersReducedMotion = useReducedMotion();
  const items = copy.timeline.items;
  const [selectedId, setSelectedId] = useState(items[0]?.id || 'begin');

  const activeIdx = Math.max(
    0,
    items.findIndex((item) => item.id === selectedId)
  );
  const activeItem = items[activeIdx] || items[0];
  const activeImg = TIMELINE_IMAGES[activeItem.imageIndex] || STORYNORA_HERO_IMAGE;
  const railProgressPct = items.length > 1 ? (activeIdx / (items.length - 1)) * 100 : 0;

  return (
    <section
      id="timeline"
      className="border-b"
      style={{
        backgroundColor: BRAND.palette.ivory,
        borderColor: 'rgba(185, 145, 98, 0.25)',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-10">
        <div className="max-w-2xl">
          <p
            className="text-xs font-medium uppercase tracking-[0.14em]"
            style={{ color: BRAND.palette.gold }}
          >
            {copy.timeline.eyebrow}
          </p>
          <h2
            className="mt-2 font-serif-display text-3xl sm:text-4xl font-medium"
            style={{ color: BRAND.palette.charcoal, textWrap: 'balance' }}
          >
            {copy.timeline.heading}
          </h2>
          <p className="mt-2 text-sm sm:text-base leading-relaxed" style={{ color: BRAND.palette.muted }}>
            {copy.timeline.subheading}
          </p>
        </div>

        {/* Desktop Horizontal Timeline Rail */}
        <div className="hidden lg:block relative">
          <div
            aria-hidden="true"
            className="absolute top-5 left-6 right-6 h-px"
            style={{ backgroundColor: 'rgba(185, 145, 98, 0.35)' }}
          />
          <div
            aria-hidden="true"
            className="absolute top-5 left-6 h-0.5 transition-all duration-300"
            style={{
              width: `calc((100% - 3rem) * ${railProgressPct / 100})`,
              backgroundColor: BRAND.palette.burgundy,
            }}
          />
          <div className="grid grid-cols-7 gap-3 relative z-10">
            {items.map((item) => {
              const active = item.id === activeItem.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  aria-pressed={active}
                  className="text-left group focus-visible:outline-none"
                >
                  <div
                    className="w-10 h-10 rounded-full border flex items-center justify-center font-serif-display text-base font-medium tabular-nums transition-all mb-3"
                    style={{
                      backgroundColor: active ? BRAND.palette.burgundy : BRAND.palette.white,
                      borderColor: active ? BRAND.palette.burgundy : BRAND.palette.gold,
                      color: active ? '#FFFFFF' : BRAND.palette.charcoal,
                    }}
                  >
                    {item.stage}
                  </div>
                  <p
                    className="text-xs font-semibold leading-snug transition-colors"
                    style={{ color: active ? BRAND.palette.burgundy : BRAND.palette.charcoal }}
                  >
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11px] truncate" style={{ color: BRAND.palette.muted }}>
                    {item.dateLabel}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tablet & Mobile Vertical Stepped Timeline Buttons */}
        <div className="lg:hidden relative pl-6 space-y-2.5">
          <div
            aria-hidden="true"
            className="absolute top-3 bottom-3 left-2.5 w-px"
            style={{ backgroundColor: 'rgba(185, 145, 98, 0.45)' }}
          />
          {items.map((item) => {
            const active = item.id === activeItem.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className="relative w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors"
                style={{
                  backgroundColor: active ? BRAND.palette.white : 'rgba(255,255,255,0.55)',
                  borderColor: active ? BRAND.palette.burgundy : 'rgba(185, 145, 98, 0.34)',
                }}
              >
                <span
                  aria-hidden="true"
                  className="w-3 h-3 rounded-full border-2 absolute -left-[20px]"
                  style={{
                    backgroundColor: active ? BRAND.palette.burgundy : BRAND.palette.ivory,
                    borderColor: BRAND.palette.burgundy,
                  }}
                />
                <span className="text-xs font-semibold" style={{ color: BRAND.palette.charcoal }}>
                  {item.stage} · {item.title}
                </span>
                <span className="text-[11px]" style={{ color: BRAND.palette.muted }}>
                  {item.dateLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Milestone Story Stage */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeItem.id}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.24 }}
            className="rounded-2xl border overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch"
            style={{
              backgroundColor: BRAND.palette.white,
              borderColor: 'rgba(185, 145, 98, 0.4)',
            }}
          >
            <div className="md:col-span-5 aspect-[4/3] md:aspect-auto md:min-h-[260px] overflow-hidden">
              <img
                src={activeImg}
                alt={activeItem.title}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium" style={{ color: BRAND.palette.burgundy }}>
                <Calendar className="w-3.5 h-3.5" />
                <span>{activeItem.dateLabel}</span>
              </div>
              <h3 className="font-serif-display text-2xl sm:text-3xl font-medium" style={{ color: BRAND.palette.charcoal }}>
                {activeItem.title}
              </h3>
              <p className="font-handwritten text-xl" style={{ color: BRAND.palette.burgundy }}>
                “{activeItem.caption}”
              </p>
              <p className="text-sm leading-relaxed" style={{ color: BRAND.palette.muted }}>
                {activeItem.detail}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}

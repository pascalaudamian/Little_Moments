import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import {
  DEMO_EXPERIENCE_LIST,
  STORYNORA_HERO_IMAGE,
} from '../../data/demoExperiences';
import { BRAND } from '../../lib/brand';
import { useI18n } from '../../lib/i18n';
import { getLandingCopy } from '../../lib/landingI18n';
import { getLandingV2Copy } from '../../lib/landingV2I18n';

const SEQUENCE_IMAGES = [
  STORYNORA_HERO_IMAGE,
  DEMO_EXPERIENCE_LIST[0].image,
  DEMO_EXPERIENCE_LIST[1].image,
  DEMO_EXPERIENCE_LIST[2].image,
  DEMO_EXPERIENCE_LIST[3].image,
  DEMO_EXPERIENCE_LIST[4].image,
  DEMO_EXPERIENCE_LIST[5].image,
];

export function StorySequenceSection() {
  const { language } = useI18n();
  const copy = getLandingCopy(language);
  const v2 = getLandingV2Copy(language);
  const prefersReducedMotion = useReducedMotion();
  const steps = copy.sequence.steps;

  const [activeIdx, setActiveIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(() => !prefersReducedMotion);

  useEffect(() => {
    if (prefersReducedMotion) {
      setIsPlaying(false);
    }
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % steps.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [isPlaying, steps.length]);

  const current = steps[activeIdx] || steps[0];
  const currentImg = SEQUENCE_IMAGES[current.imageIndex] || STORYNORA_HERO_IMAGE;
  const progressPercent = ((activeIdx + 1) / steps.length) * 100;

  return (
    <section
      id="story"
      className="border-b"
      style={{
        backgroundColor: 'rgba(233, 213, 197, 0.36)',
        borderColor: 'rgba(185, 145, 98, 0.28)',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p
              className="text-xs font-medium uppercase tracking-[0.14em]"
              style={{ color: BRAND.palette.burgundy }}
            >
              {copy.sequence.eyebrow}
            </p>
            <h2
              className="mt-2 font-serif-display text-3xl sm:text-4xl font-medium"
              style={{ color: BRAND.palette.charcoal, textWrap: 'balance' }}
            >
              {copy.sequence.heading}
            </h2>
            <p className="mt-2 text-sm sm:text-base leading-relaxed" style={{ color: BRAND.palette.muted }}>
              {copy.sequence.subheading}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsPlaying((v) => !v)}
              className="min-h-[40px] px-4 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 bg-white hover:bg-[#FBF5EE] transition-colors"
              style={{
                borderColor: 'rgba(185, 145, 98, 0.55)',
                color: BRAND.palette.charcoal,
              }}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? copy.sequence.pause : copy.sequence.play}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveIdx(0);
                setIsPlaying(!prefersReducedMotion);
              }}
              aria-label={copy.sequence.replay}
              className="min-h-[40px] px-3 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 bg-white hover:bg-[#FBF5EE] transition-colors"
              style={{
                borderColor: 'rgba(185, 145, 98, 0.55)',
                color: BRAND.palette.charcoal,
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{copy.sequence.replay}</span>
            </button>
          </div>
        </div>

        {/* Main Visual Sequence Card */}
        <div
          className="rounded-2xl border overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
          style={{
            backgroundColor: BRAND.palette.white,
            borderColor: 'rgba(185, 145, 98, 0.42)',
            boxShadow: '0 22px 48px -30px rgba(64, 49, 47, 0.28)',
          }}
        >
          <div className="lg:col-span-7 relative aspect-[16/10] lg:aspect-auto lg:min-h-[380px] overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.img
                key={current.step}
                src={currentImg}
                alt={current.title}
                referrerPolicy="no-referrer"
                initial={prefersReducedMotion ? false : { opacity: 0.25, scale: 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0.25 }}
                transition={{ duration: 0.42 }}
                className="w-full h-full object-cover"
              />
            </AnimatePresence>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1F1513]/92 via-[#1F1513]/58 to-transparent p-5 sm:p-6 text-white">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#F5E6D8] tabular-nums">
                0{current.step} / 0{steps.length} · {current.label}
              </p>
              <h3 className="mt-1 font-serif-display text-2xl sm:text-3xl font-medium">
                {current.title}
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-[#FBF5EE]/90">
                {current.caption}
              </p>
            </div>
            {/* Progress Track */}
            <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20" aria-hidden="true">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${progressPercent}%`,
                  backgroundColor: BRAND.palette.gold,
                }}
              />
            </div>
          </div>

          {/* 7-Step Chapter Selector */}
          <div className="lg:col-span-5 p-4 sm:p-6 flex flex-col justify-between gap-2">
            <div className="space-y-1.5">
              {steps.map((beat, idx) => {
                const active = idx === activeIdx;
                return (
                  <button
                    key={beat.step}
                    type="button"
                    onClick={() => {
                      setActiveIdx(idx);
                      setIsPlaying(false);
                    }}
                    className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors"
                    style={{
                      backgroundColor: active ? '#FBF5EE' : 'transparent',
                      borderColor: active ? BRAND.palette.burgundy : 'rgba(185, 145, 98, 0.24)',
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-6 h-6 rounded-full border text-[11px] font-semibold tabular-nums flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: active ? BRAND.palette.burgundy : BRAND.palette.white,
                          borderColor: active ? BRAND.palette.burgundy : 'rgba(185, 145, 98, 0.5)',
                          color: active ? '#FFFFFF' : BRAND.palette.charcoal,
                        }}
                      >
                        {beat.step}
                      </span>
                      <span
                        className="text-xs sm:text-sm font-medium truncate"
                        style={{ color: active ? BRAND.palette.charcoal : BRAND.palette.muted }}
                      >
                        {beat.label}
                      </span>
                    </div>
                    <span
                      className="text-[11px] truncate max-w-[130px] hidden sm:inline"
                      style={{ color: active ? BRAND.palette.burgundy : BRAND.palette.muted }}
                    >
                      {active ? v2.sequenceLabels.viewing : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

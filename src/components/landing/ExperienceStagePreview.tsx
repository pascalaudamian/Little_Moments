import {
  DEMO_BABY_MONTHS,
  DEMO_EXPERIENCE_LIST,
  DEMO_HERO_IMAGE,
  DEMO_STORY_IMAGE,
  type DemoRouteKey,
} from '../../data/demoExperiences';
import type { LandingV2CopyBundle } from '../../lib/landingV2I18n';

interface ExperienceStagePreviewProps {
  route: DemoRouteKey;
  v2Cards: LandingV2CopyBundle['experienceCards'];
  wallViewMode: 'Gallery' | 'Timeline' | 'Polaroid';
  babyMonthIdx: number;
  weddingTab: 'wedding' | 'pregnancy';
  celebrationTab: 'countdown' | 'pdf';
}

const WALL_PHOTO_LEFT = DEMO_EXPERIENCE_LIST[1]?.image || DEMO_HERO_IMAGE;
const WALL_PHOTO_CENTER = DEMO_HERO_IMAGE;
const WALL_PHOTO_RIGHT = DEMO_EXPERIENCE_LIST[5]?.image || DEMO_STORY_IMAGE;

export function ExperienceStagePreview({
  route,
  v2Cards,
  wallViewMode,
  babyMonthIdx,
  weddingTab,
  celebrationTab,
}: ExperienceStagePreviewProps) {
  const activeBaby = DEMO_BABY_MONTHS[babyMonthIdx] || DEMO_BABY_MONTHS[3];
  const babyProgressRatio = Math.max(0.12, Math.min(1, (babyMonthIdx + 1) / 12));

  switch (route) {
    case 'demo-advent':
      return (
        <div className="absolute inset-0 pointer-events-none select-none flex flex-col justify-between p-3.5">
          {/* Top bar: Category badge + miniature 3-door teaser */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {[22, 23].map((d) => (
                <span
                  key={d}
                  className="w-7 h-9 rounded-lg border text-[11px] font-serif-display font-medium tabular-nums flex items-center justify-center shadow-xs transition-transform duration-500 group-hover/stage:-translate-y-0.5"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--app-christmas-green) 88%, transparent)',
                    borderColor: 'var(--app-accent)',
                    color: '#FAF5EB',
                  }}
                >
                  {d}
                </span>
              ))}

              {/* Hinged 3D Door 24 revealing a synthetic holiday keepsake photo */}
              <div className="relative w-12 h-14 [perspective:700px]">
                {/* Interior revealed photograph */}
                <div
                  className="absolute inset-0 rounded-lg border overflow-hidden shadow-md bg-[#FAF5EB]"
                  style={{ borderColor: 'var(--app-accent)' }}
                >
                  <img
                    src={DEMO_STORY_IMAGE}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-1 py-0.5">
                    <span className="block text-[8px] font-medium text-[#FAF5EB] truncate">
                      Dec 24
                    </span>
                  </div>
                </div>

                {/* Front hinged door leaf */}
                <div
                  className="exp-advent-door-leaf absolute inset-0 rounded-lg border flex flex-col items-center justify-center shadow-md"
                  style={{
                    backgroundColor: 'var(--app-primary)',
                    borderColor: 'var(--app-accent)',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                  }}
                >
                  <span
                    className="font-serif-display text-sm font-semibold tabular-nums leading-none"
                    style={{ color: 'var(--app-primary-fg)' }}
                  >
                    24
                  </span>
                  <span className="mt-0.5 w-3 h-[1px]" style={{ backgroundColor: 'var(--app-accent)' }} />
                </div>

                {/* Restrained champagne-gold sparkle trio */}
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="exp-advent-sparkle absolute -top-2 -right-2 text-[#F3D9A4]"
                  style={{ transitionDelay: '60ms' }}
                >
                  <path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2z" fill="currentColor" />
                </svg>
                <svg
                  width="9"
                  height="9"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="exp-advent-sparkle absolute -bottom-1.5 -right-2.5 text-[#E9D5C5]"
                  style={{ transitionDelay: '150ms' }}
                >
                  <path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2z" fill="currentColor" />
                </svg>
                <svg
                  width="8"
                  height="8"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="exp-advent-sparkle absolute -top-1.5 -left-2 text-[#F3D9A4]"
                  style={{ transitionDelay: '210ms' }}
                >
                  <path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2z" fill="currentColor" />
                </svg>
              </div>
            </div>

            <span
              className="text-[10px] font-medium px-2 py-0.5 rounded-md border shadow-xs"
              style={{
                backgroundColor: 'var(--app-primary)',
                color: 'var(--app-primary-fg)',
                borderColor: 'var(--app-accent)',
              }}
            >
              {v2Cards.adventBadge}
            </span>
          </div>
        </div>
      );

    case 'demo-memory-wall':
      return (
        <div className="absolute inset-0 pointer-events-none select-none flex flex-col justify-between p-3.5">
          <div className="flex items-start justify-between gap-2">
            {/* Layered Polaroid / Gallery / Timeline miniature composition */}
            <div
              className="relative h-16 w-28"
              aria-hidden="true"
            >
              {wallViewMode === 'Gallery' ? (
                <div className="flex items-center gap-1 pt-1">
                  {[WALL_PHOTO_LEFT, WALL_PHOTO_CENTER, WALL_PHOTO_RIGHT].map((src, i) => (
                    <div
                      key={i}
                      className={`w-8 h-10 rounded-xs bg-white p-0.5 border border-[#DFCBB9] shadow-sm transition-transform duration-500 ${
                        i === 1 ? 'exp-wall-card-center border-[#C6A36B]' : ''
                      }`}
                    >
                      <img
                        src={src}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-7 object-cover rounded-[1px]"
                      />
                    </div>
                  ))}
                </div>
              ) : wallViewMode === 'Timeline' ? (
                <div className="flex items-end gap-1.5 pt-1">
                  <div className="w-8 h-9 rounded-xs bg-white p-0.5 border border-[#DFCBB9] shadow-xs -translate-y-1">
                    <img src={WALL_PHOTO_LEFT} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full h-6 object-cover" />
                  </div>
                  <div className="exp-wall-card-center w-9 h-11 rounded-xs bg-white p-0.5 border border-[#B99162] shadow-md">
                    <img src={WALL_PHOTO_CENTER} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full h-7 object-cover" />
                  </div>
                  <div className="w-8 h-9 rounded-xs bg-white p-0.5 border border-[#DFCBB9] shadow-xs -translate-y-0.5">
                    <img src={WALL_PHOTO_RIGHT} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full h-6 object-cover" />
                  </div>
                </div>
              ) : (
                <>
                  {/* Left backing Polaroid */}
                  <div className="exp-wall-card-left absolute left-0 top-1 w-11 h-14 rounded-xs bg-[#FBF5EE] p-1 border border-[#DFCBB9] shadow-sm">
                    <img
                      src={WALL_PHOTO_LEFT}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-9 object-cover"
                    />
                  </div>
                  {/* Right backing Polaroid */}
                  <div className="exp-wall-card-right absolute left-11 top-1.5 w-11 h-14 rounded-xs bg-[#FBF5EE] p-1 border border-[#DFCBB9] shadow-sm">
                    <img
                      src={WALL_PHOTO_RIGHT}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-9 object-cover"
                    />
                  </div>
                  {/* Focal foreground Polaroid */}
                  <div className="exp-wall-card-center absolute left-5 top-0.5 w-12 h-[60px] rounded-xs bg-white p-1 border border-[#C6A36B]/80 shadow-md">
                    <img
                      src={WALL_PHOTO_CENTER}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-9 object-cover"
                    />
                    <span className="block mt-0.5 font-handwritten text-[8px] leading-none text-[#40312F] text-center truncate">
                      Summer &apos;24
                    </span>
                  </div>
                </>
              )}
            </div>

            <span
              className="text-[10px] font-medium px-2 py-0.5 rounded-md border shadow-xs"
              style={{
                backgroundColor: 'var(--app-surface)',
                color: 'var(--app-text)',
                borderColor: 'var(--app-border)',
              }}
            >
              {v2Cards.wallBadge}
            </span>
          </div>
        </div>
      );

    case 'demo-baby':
      return (
        <div className="absolute inset-0 pointer-events-none select-none flex flex-col justify-start gap-2 p-3.5">
          <div className="flex items-start justify-between gap-2">
            {/* Gentle crescent moon, soft cloud & tiny star motif */}
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <div className="exp-baby-cloud flex items-center gap-1 rounded-full bg-[#FAF8FD]/92 border border-[#C6BBE6]/80 px-2.5 py-1 shadow-xs">
                <svg width="14" height="14" viewBox="0 0 24 24" className="text-[#7564B0]">
                  <path
                    d="M15 4a7 7 0 1 0 5 11.9A8 8 0 0 1 15 4Z"
                    fill="currentColor"
                    opacity="0.9"
                  />
                </svg>
                <svg width="13" height="10" viewBox="0 0 24 16" className="text-[#B5A9D8]">
                  <path
                    d="M6.5 13.5h10.8a3.2 3.2 0 0 0 .4-6.38A4.6 4.6 0 0 0 8.9 5.5a3.7 3.7 0 0 0-2.4 8Z"
                    fill="currentColor"
                  />
                </svg>
                <svg width="10" height="10" viewBox="0 0 24 24" className="exp-baby-star text-[#B99162]">
                  <path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9L12 2z" fill="currentColor" />
                </svg>
                <span className="text-[10px] font-medium text-[#4B3E70] tabular-nums">
                  M{activeBaby.month}
                </span>
              </div>
            </div>

            <span
              className="text-[10px] font-medium px-2 py-0.5 rounded-md border shadow-xs"
              style={{
                backgroundColor: 'var(--app-soft-accent)',
                color: 'var(--app-soft-accent-fg)',
                borderColor: 'var(--app-border)',
              }}
            >
              {v2Cards.babyBadge}
            </span>
          </div>

          {/* 12-Month Milestone Timeline Strip */}
          <div
            className="exp-baby-timeline max-w-[235px] rounded-lg border px-2.5 py-1.5 backdrop-blur-[2px] shadow-xs"
            style={{
              backgroundColor: 'var(--app-surface)',
              borderColor: 'var(--app-border)',
            }}
            aria-hidden="true"
          >
            <div className="flex items-center justify-between gap-1.5 mb-1">
              <span className="text-[9px] font-semibold truncate" style={{ color: 'var(--app-text)' }}>
                M{activeBaby.month} · {activeBaby.milestoneTitle}
              </span>
              <span className="text-[9px] tabular-nums shrink-0" style={{ color: 'var(--app-primary)' }}>
                {activeBaby.weightKg} kg
              </span>
            </div>
            <div
              className="relative h-1.5 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--app-soft-accent)' }}
            >
              <div
                className="exp-baby-progress h-full rounded-full"
                style={{
                  background: 'linear-gradient(90deg, var(--app-primary), var(--app-accent))',
                  transform: `scaleX(${babyProgressRatio})`,
                }}
              />
            </div>
            <div className="mt-1 flex items-center justify-between">
              {Array.from({ length: 12 }, (_, mIdx) => {
                const reached = mIdx <= babyMonthIdx;
                return (
                  <span
                    key={mIdx}
                    data-reached={reached ? 'true' : 'false'}
                    className="exp-baby-marker w-1.5 h-1.5 rounded-full"
                    style={{
                      backgroundColor: reached
                        ? 'var(--app-primary)'
                        : 'color-mix(in srgb, var(--app-primary) 26%, transparent)',
                      transitionDelay: `${mIdx * 28}ms`,
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      );

    case 'demo-time-capsule':
      return (
        <div className="absolute inset-0 pointer-events-none select-none flex flex-col justify-between p-3.5">
          <div className="flex items-start justify-between gap-2">
            {/* Tactile Sealed Envelope with 3D opening flap & emerging letter */}
            <div className="relative w-24 h-16 pt-2 [perspective:650px]" aria-hidden="true">
              <div className="exp-capsule-envelope relative w-24 h-14">
                {/* Emerging sample note */}
                <div
                  className="exp-capsule-letter absolute inset-x-1.5 top-0 h-10 rounded-t-md border bg-[#FFFDF8] px-1.5 py-1 shadow-xs"
                  style={{ borderColor: '#D6B88D' }}
                >
                  <p className="font-handwritten text-[9px] leading-tight text-[#40312F] truncate">
                    For Elena · 2044
                  </p>
                  <div className="mt-0.5 h-[1px] w-10 bg-[#B99162]/45" />
                </div>

                {/* Envelope pocket body */}
                <div
                  className="absolute inset-x-0 bottom-0 h-11 rounded-md border shadow-md overflow-hidden"
                  style={{
                    backgroundColor: '#F6ECDC',
                    borderColor: '#C6A36B',
                  }}
                />

                {/* Top hinged triangular flap */}
                <div
                  className="exp-capsule-flap absolute inset-x-0 top-3 h-7 [transform-style:preserve-3d]"
                >
                  <svg viewBox="0 0 96 28" className="w-full h-full drop-shadow-xs">
                    <path
                      d="M1 1 L48 25 L95 1 Z"
                      fill="#EFE0C9"
                      stroke="#C6A36B"
                      strokeWidth="1.2"
                    />
                  </svg>
                </div>

                {/* Burgundy wax seal */}
                <span
                  className="exp-capsule-seal absolute left-1/2 top-[22px] -translate-x-1/2 w-6 h-6 rounded-full border text-[8px] font-semibold flex items-center justify-center tabular-nums shadow-sm"
                  style={{
                    backgroundColor: 'var(--app-primary)',
                    borderColor: 'var(--app-accent)',
                    color: 'var(--app-primary-fg)',
                  }}
                >
                  2044
                </span>
              </div>
            </div>

            <span
              className="text-[10px] font-medium px-2 py-0.5 rounded-md border shadow-xs"
              style={{
                backgroundColor: 'var(--app-surface)',
                color: 'var(--app-text)',
                borderColor: 'var(--app-border)',
              }}
            >
              {v2Cards.capsuleBadge}
            </span>
          </div>
        </div>
      );

    case 'demo-weddings':
      return (
        <div className="absolute inset-0 pointer-events-none select-none flex flex-col justify-between p-3.5">
          <div className="flex items-start justify-between gap-2">
            {/* Editorial open heirloom album spread with turning page */}
            <div className="exp-wedding-book relative flex items-center [perspective:700px]" aria-hidden="true">
              {/* Left linen page */}
              <div
                className="relative w-12 h-14 rounded-l-md border bg-[#FDF8F9] p-1.5 shadow-sm flex flex-col justify-between"
                style={{ borderColor: '#DFB8C2' }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" className="exp-wedding-floral text-[#B55B73]">
                  <path
                    d="M12 19c0-5 3-8 7-10-4-1-7 1-8 4-1-3-4-5-8-4 4 2 7 5 7 10z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.35"
                    strokeLinejoin="round"
                  />
                </svg>
                <div>
                  <span className="block w-6 h-[1px] bg-[#B99162]/65 mb-1" />
                  <span className="block text-[7px] uppercase tracking-wider text-[#5D2E3B]">
                    {weddingTab === 'wedding' ? 'Vows' : 'Notes'}
                  </span>
                </div>
              </div>

              {/* Underlying revealed right page */}
              <div className="relative w-12 h-14">
                <div
                  className="absolute inset-0 rounded-r-md border border-l-0 bg-[#FFFDFB] p-1.5 shadow-sm flex flex-col justify-between"
                  style={{ borderColor: '#DFB8C2' }}
                >
                  <span className="font-serif-display text-[9px] font-semibold leading-tight text-[#5D2E3B]">
                    {weddingTab === 'wedding' ? 'Clara & Lucas' : 'Trimester I–III'}
                  </span>
                  <span className="font-handwritten text-[8px] text-[#B55B73]">
                    {weddingTab === 'wedding' ? 'Sept 21' : 'Week 24'}
                  </span>
                </div>

                {/* Turning cover page */}
                <div
                  className="exp-wedding-page-right absolute inset-0 rounded-r-md border border-l-0 bg-[#F9EEF1] p-1.5 shadow-xs flex flex-col justify-center items-center"
                  style={{
                    borderColor: '#DFB8C2',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" className="text-[#B99162]">
                    <circle cx="9.5" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.4" />
                    <circle cx="14.5" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.4" />
                  </svg>
                </div>
              </div>
            </div>

            <span
              className="text-[10px] font-medium px-2 py-0.5 rounded-md border shadow-xs"
              style={{
                backgroundColor: 'var(--app-soft-accent)',
                color: 'var(--app-soft-accent-fg)',
                borderColor: 'var(--app-border)',
              }}
            >
              {v2Cards.weddingBadge}
            </span>
          </div>
        </div>
      );

    case 'demo-birthdays':
      return (
        <div className="absolute inset-0 pointer-events-none select-none flex flex-col justify-between p-3.5">
          <div className="flex items-start justify-between gap-2">
            {/* Celebration greeting card & restrained 6-piece confetti burst */}
            <div className="relative pt-1" aria-hidden="true">
              {/* Strictly 6 minimal confetti accents */}
              <span
                className="exp-confetti-piece absolute left-1 top-1 w-1.5 h-2.5 rounded-[1px] bg-[#7D243B]"
                style={{ ['--cx' as string]: '-8px', ['--cy' as string]: '-10px', ['--cr' as string]: '-28deg', transitionDelay: '40ms' }}
              />
              <span
                className="exp-confetti-piece absolute left-6 top-0 w-1.5 h-1.5 rounded-full bg-[#B99162]"
                style={{ ['--cx' as string]: '-2px', ['--cy' as string]: '-13px', ['--cr' as string]: '12deg', transitionDelay: '90ms' }}
              />
              <span
                className="exp-confetti-piece absolute left-12 top-0 w-1.5 h-2 rounded-[1px] bg-[#2E5A44]"
                style={{ ['--cx' as string]: '6px', ['--cy' as string]: '-12px', ['--cr' as string]: '24deg', transitionDelay: '120ms' }}
              />
              <span
                className="exp-confetti-piece absolute left-16 top-2 w-1.5 h-1.5 rounded-full bg-[#D4A53E]"
                style={{ ['--cx' as string]: '11px', ['--cy' as string]: '-6px', ['--cr' as string]: '40deg', transitionDelay: '160ms' }}
              />
              <span
                className="exp-confetti-piece absolute left-2 bottom-2 w-1.5 h-1.5 rounded-full bg-[#B55B73]"
                style={{ ['--cx' as string]: '-10px', ['--cy' as string]: '4px', ['--cr' as string]: '-18deg', transitionDelay: '130ms' }}
              />
              <span
                className="exp-confetti-piece absolute right-0 bottom-1 w-2 h-1 rounded-[1px] bg-[#B99162]"
                style={{ ['--cx' as string]: '10px', ['--cy' as string]: '3px', ['--cr' as string]: '30deg', transitionDelay: '180ms' }}
              />

              {/* Greeting Card / Book Spread */}
              <div
                className="exp-celebration-card relative rounded-lg border px-2.5 py-2 shadow-md"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  borderColor: 'var(--app-accent)',
                }}
              >
                <p className="text-[8px] uppercase tracking-[0.14em] font-semibold" style={{ color: 'var(--app-primary)' }}>
                  {celebrationTab === 'countdown' ? 'Countdown' : 'Keepsake'}
                </p>
                <p className="font-serif-display text-sm font-semibold tabular-nums leading-tight" style={{ color: 'var(--app-text)' }}>
                  {celebrationTab === 'countdown' ? '18 Days · 70th' : '48-Page PDF'}
                </p>
              </div>
            </div>

            <span
              className="text-[10px] font-medium px-2 py-0.5 rounded-md border shadow-xs"
              style={{
                backgroundColor: 'var(--app-soft-accent)',
                color: 'var(--app-soft-accent-fg)',
                borderColor: 'var(--app-border)',
              }}
            >
              {v2Cards.birthdayBadge}
            </span>
          </div>
        </div>
      );
  }
}

import type { ThemePresetDefinition } from '../../lib/themes';
import { FONT_FAMILY_MAP, getPatternDataUri, isHexLight } from '../../lib/themes';

interface ThemePreviewArtworkProps {
  preset: ThemePresetDefinition;
}

/**
 * Renders a bespoke miniature visual illustration & editorial layout preview
 * tailored specifically to each theme's occasion, typography, frame, and palette.
 */
export function ThemePreviewArtwork({ preset }: ThemePreviewArtworkProps) {
  const d = preset.defaults;
  const accent = d.typography_settings.accentColor;
  const titleColor = d.typography_settings.titleColor;
  const cardBg = d.tile_settings.cardBg;
  const borderColor = d.tile_settings.borderColor;
  const titleFont = FONT_FAMILY_MAP[d.typography_settings.titleFont];
  const patternUri = getPatternDataUri(
    d.background_effects.pattern,
    preset.isDark ? '#E7C988' : accent
  );

  const bgStyle = {
    backgroundColor: d.background_color,
    backgroundImage:
      d.gradient_settings.colors.length >= 2
        ? `linear-gradient(${d.gradient_settings.angle}deg, ${d.gradient_settings.colors.join(', ')})`
        : undefined,
  };

  return (
    <div className="relative h-36 w-full overflow-hidden select-none" style={bgStyle}>
      {patternUri && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: patternUri,
            backgroundRepeat: 'repeat',
            opacity: Math.max(0.12, d.background_effects.patternOpacity / 100),
          }}
        />
      )}

      {/* Bespoke Occasion Scene Layer */}
      <div className="relative z-10 h-full w-full p-3 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[10px] font-medium tracking-wide uppercase opacity-80 truncate"
            style={{ color: titleColor }}
          >
            {preset.category}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {preset.swatches.map((hex, i) => (
              <span
                key={i}
                className="w-2.5 h-2.5 rounded-full border"
                style={{
                  backgroundColor: hex,
                  borderColor: preset.isDark ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.12)',
                }}
              />
            ))}
          </div>
        </div>

        {/* Scene Composition per Theme */}
        <div className="flex-1 flex items-center justify-center py-1 transition-transform duration-500 ease-out group-hover:scale-[1.035]">
          {renderThemeScene(preset, { accent, titleColor, cardBg, borderColor, titleFont })}
        </div>

        {/* Bottom Typography Specimen Strip */}
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-sm font-medium leading-none truncate"
            style={{ fontFamily: titleFont, color: titleColor }}
          >
            {preset.name}
          </span>
          <span
            className="text-[10px] font-medium px-1.5 py-0.5 rounded"
            style={{
              backgroundColor: cardBg,
              border: `1px solid ${borderColor}`,
              color: isHexLight(cardBg) ? titleColor : '#F5EFE2',
            }}
          >
            {d.tile_settings.photoFrameStyle.replace(/-/g, ' ')}
          </span>
        </div>
      </div>
    </div>
  );
}

interface ScenePalette {
  accent: string;
  titleColor: string;
  cardBg: string;
  borderColor: string;
  titleFont: string;
}

function renderThemeScene(preset: ThemePresetDefinition, p: ScenePalette) {
  switch (preset.id) {
    case 'little-dreamer':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <circle cx="42" cy="24" r="13" fill="#F2D79B" opacity="0.85" />
          <path d="M47 13a11 11 0 100 22 9 9 0 110-22z" fill="#F6F2FA" opacity="0.65" />
          <path d="M26 48a14 14 0 0125-5 11 11 0 0118 4 9 9 0 01-2 17H28a9 9 0 01-2-16z" fill="#FFFFFF" stroke={p.borderColor} />
          <path d="M132 50a12 12 0 0122-4 10 10 0 0116 3 8 8 0 01-2 15h-34a8 8 0 01-2-14z" fill="#FFFFFF" stroke={p.borderColor} />
          {/* Cute minimalist teddy silhouette */}
          <circle cx="96" cy="24" r="5" fill="#D5A67E" />
          <circle cx="114" cy="24" r="5" fill="#D5A67E" />
          <circle cx="105" cy="33" r="12" fill="#E3B891" />
          <ellipse cx="105" cy="51" rx="14" ry="12" fill="#DDA97E" />
          <circle cx="101" cy="31" r="1.4" fill="#3E334C" />
          <circle cx="109" cy="31" r="1.4" fill="#3E334C" />
          <ellipse cx="105" cy="36" rx="4.2" ry="3.2" fill="#F7E4D1" />
          <path d="M180 16l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#E9C98E" />
          <path d="M74 14l1.5 3.5L79 19l-3.5 1.5L74 24l-1.5-3.5L69 19l3.5-1.5z" fill={p.accent} opacity="0.8" />
        </svg>
      );

    case 'first-birthday':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <ellipse cx="46" cy="24" rx="10" ry="13" fill="#F4A8B4" />
          <path d="M46 37c-1 8 2 14 4 22" stroke="#987A73" strokeWidth="1" fill="none" />
          <ellipse cx="64" cy="18" rx="9" ry="11.5" fill="#F5C98E" />
          <path d="M64 30c-1 8 0 16 1 26" stroke="#987A73" strokeWidth="1" fill="none" />
          <rect x="88" y="34" width="46" height="24" rx="4" fill="#FFFFFF" stroke={p.borderColor} strokeWidth="1.4" />
          <path d="M88 42c6 4 11 0 15 3s10-3 15 0 10 3 16-2" stroke="#DF6F7E" strokeWidth="2.5" fill="none" />
          <rect x="109" y="18" width="4" height="16" rx="1.5" fill="#F0B67F" />
          <path d="M111 10c2.5 3 2.5 6 0 7.5-2.5-1.5-2.5-4.5 0-7.5z" fill="#DF6F7E" />
          <circle cx="164" cy="22" r="9" fill="#B5D3E7" opacity="0.85" />
          <circle cx="182" cy="30" r="8" fill="#E8B9CB" opacity="0.9" />
          <path d="M150 48l6-5M174 54l7-4M144 20l4 4" stroke={p.accent} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'forever-together':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <rect x="52" y="14" width="58" height="44" rx="4" transform="rotate(-6 81 36)" fill="#FFFFFF" stroke="#D8C2B0" strokeWidth="1.2" />
          <rect x="104" y="12" width="64" height="48" rx="4" fill="#FFFFFF" stroke="#C29A6A" strokeWidth="1.5" />
          <rect x="110" y="18" width="52" height="36" rx="2" fill="none" stroke="#E8D6CA" strokeWidth="1" />
          <path d="M136 31c-2.5-3.4-7.5-2.5-7.5 1.7 0 3.5 4.2 6.4 7.5 9 3.3-2.6 7.5-5.5 7.5-9 0-4.2-5-5.1-7.5-1.7z" fill="#D8A2A8" />
          <circle cx="46" cy="22" r="7" fill="#E9B8BF" opacity="0.85" />
          <circle cx="38" cy="31" r="5" fill="#F4D3D7" opacity="0.9" />
          <circle cx="176" cy="48" r="7" fill="#E9B8BF" opacity="0.85" />
          <circle cx="183" cy="39" r="4.5" fill="#D5B895" opacity="0.7" />
        </svg>
      );

    case 'golden-love':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <rect x="34" y="12" width="152" height="48" rx="6" fill="#FFFFFF" stroke="#C7A167" strokeWidth="1.5" />
          <circle cx="62" cy="36" r="14" fill="#7C1D33" opacity="0.12" />
          <circle cx="58" cy="36" r="8" fill="none" stroke="#C7A167" strokeWidth="2" />
          <circle cx="68" cy="36" r="8" fill="none" stroke="#7C1D33" strokeWidth="2" />
          <path d="M96 27h68M96 36h54M96 45h42" stroke="#7C1D33" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
          <circle cx="164" cy="45" r="5" fill="#C7A167" />
        </svg>
      );

    case 'family-memories':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <g transform="rotate(-7 74 36)">
            <rect x="44" y="10" width="54" height="52" rx="3" fill="#FFFFFF" stroke="#D8CABB" strokeWidth="1.2" />
            <rect x="49" y="15" width="44" height="33" rx="2" fill="#E8D8C6" />
            <circle cx="63" cy="27" r="4.5" fill="#B76A48" opacity="0.7" />
            <path d="M52 46c5-9 14-9 19 0M71 46c4-7 12-7 17 0" stroke="#7D5E4B" strokeWidth="1.4" fill="none" />
          </g>
          <g transform="rotate(6 144 36)">
            <rect x="114" y="10" width="56" height="52" rx="3" fill="#FFFFFF" stroke="#D8CABB" strokeWidth="1.2" />
            <rect x="119" y="15" width="46" height="33" rx="2" fill="#DCE5DC" />
            <path d="M123 44l11-12 9 8 8-10 10 14z" fill="#8EA68F" opacity="0.85" />
          </g>
          <rect x="64" y="5" width="16" height="6" rx="1" fill="#C9A882" opacity="0.75" />
          <rect x="136" y="5" width="16" height="6" rx="1" fill="#C9A882" opacity="0.75" />
        </svg>
      );

    case 'summer-adventures':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <circle cx="168" cy="20" r="10" fill="#F2BE5C" />
          <path d="M16 42c24-8 44-8 68 0s44 8 68 0 36-6 52 0v22H16z" fill="#7AC3D3" opacity="0.55" />
          <path d="M16 50c24-6 48-6 72 0s44 6 68 0 32-5 48 0v14H16z" fill="#237A91" opacity="0.45" />
          <rect x="52" y="14" width="76" height="44" rx="8" fill="#FFFFFF" stroke="#B7DCE6" strokeWidth="1.4" />
          <rect x="58" y="20" width="64" height="24" rx="5" fill="#DFF2F6" />
          <path d="M62 41c14-5 28 3 42-3s12-2 16 1v5H62z" fill="#3B96AB" opacity="0.6" />
        </svg>
      );

    case 'blooming-moments':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <path d="M40 58c16-24 44-32 70-20s54 4 72-20" stroke="#6E997B" strokeWidth="2" fill="none" strokeLinecap="round" />
          {[
            [48, 36, '#E59DAF'],
            [74, 24, '#F2C6CE'],
            [114, 42, '#D991A2'],
            [148, 28, '#E7A9B8'],
            [176, 22, '#F4CFD7'],
          ].map(([cx, cy, fill], idx) => (
            <g key={idx}>
              <circle cx={Number(cx)} cy={Number(cy)} r="9" fill={String(fill)} opacity="0.88" />
              <circle cx={Number(cx)} cy={Number(cy)} r="3" fill="#F3D686" />
            </g>
          ))}
          <rect x="82" y="14" width="56" height="44" rx="6" fill="#FFFFFF" fillOpacity="0.92" stroke="#CFE1D3" strokeWidth="1.3" />
          <path d="M92 32h36M98 40h24" stroke="#527E62" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'timeless-memories':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <rect x="28" y="10" width="164" height="52" rx="3" fill="#FCF8EE" stroke="#9B7A54" strokeWidth="1.5" />
          <rect x="34" y="15" width="152" height="42" rx="2" fill="none" stroke="#CDBB9B" strokeWidth="1" />
          <rect x="44" y="21" width="44" height="30" fill="#B59876" opacity="0.45" stroke="#7D5A38" strokeWidth="1" />
          <circle cx="66" cy="33" r="6" fill="#5B4025" opacity="0.65" />
          <path d="M55 49c3-7 19-7 22 0" fill="#5B4025" opacity="0.6" />
          <path d="M102 27h68M102 35h54M102 43h40" stroke="#695541" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'minimal-elegance':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <rect x="34" y="10" width="66" height="52" rx="2" fill="#FFFFFF" stroke="#DCD5CA" strokeWidth="1.1" />
          <rect x="42" y="18" width="50" height="36" fill="#EFEAE1" />
          <line x1="116" y1="22" x2="184" y2="22" stroke="#262320" strokeWidth="1.6" />
          <line x1="116" y1="32" x2="168" y2="32" stroke="#8C7762" strokeWidth="1.2" />
          <line x1="116" y1="40" x2="152" y2="40" stroke="#B7ADA0" strokeWidth="1" />
          <rect x="116" y="48" width="42" height="12" rx="2" fill="none" stroke="#7B6754" strokeWidth="1.1" />
        </svg>
      );

    case 'celebration-time':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <ellipse cx="44" cy="24" rx="10" ry="13" fill="#DE564B" />
          <ellipse cx="64" cy="18" rx="9" ry="11.5" fill="#F2B94B" />
          <ellipse cx="164" cy="22" rx="10" ry="12.5" fill="#4B8EA8" />
          <ellipse cx="182" cy="28" rx="8.5" ry="11" fill="#8B6EC2" />
          <rect x="78" y="16" width="64" height="42" rx="12" fill="#FFFFFF" stroke="#EAD0CA" strokeWidth="1.5" />
          <path d="M94 31l16-8 16 8M96 42h28" stroke="#DE564B" strokeWidth="2" strokeLinecap="round" fill="none" />
          <circle cx="94" cy="22" r="2" fill="#F2B94B" />
          <circle cx="128" cy="22" r="2" fill="#4B8EA8" />
        </svg>
      );

    case 'growing-up':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <path d="M40 16a11 11 0 1011 15 9 9 0 11-11-15z" fill="#C29547" />
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const col = idx % 3;
            const row = Math.floor(idx / 3);
            return (
              <rect
                key={idx}
                x={74 + col * 30}
                y={12 + row * 26}
                width="24"
                height="20"
                rx="3"
                fill="#FFFFFF"
                stroke="#CEDBED"
                strokeWidth="1.2"
              />
            );
          })}
          <path d="M178 16l2 4.5L185 23l-5 2-2 4.5-2-4.5-5-2 5-2.5z" fill="#C29547" />
        </svg>
      );

    case 'golden-seasons':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <path d="M36 48c0-18 16-28 24-28 0 16-10 28-24 28z" fill="#C96B3B" opacity="0.85" />
          <path d="M168 44c0-16 14-24 22-24 0 14-8 24-22 24z" fill="#D89A4B" opacity="0.85" />
          <rect x="70" y="12" width="80" height="48" rx="6" fill="#FFFDF9" stroke="#E2C9AE" strokeWidth="1.4" />
          <rect x="78" y="19" width="28" height="30" rx="3" fill="#F0D8BE" />
          <rect x="112" y="19" width="30" height="14" rx="2" fill="#E3B389" opacity="0.7" />
          <rect x="112" y="37" width="30" height="12" rx="2" fill="#C96B3B" opacity="0.35" />
        </svg>
      );

    case 'pregnancy-journey':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <rect x="44" y="12" width="132" height="48" rx="12" fill="#FFFFFF" fillOpacity="0.9" stroke="#E5CFC9" strokeWidth="1.4" />
          <circle cx="76" cy="36" r="14" fill="#F4E6E2" />
          <path d="M76 31c-2.5-3.2-7.5-2.2-7.5 1.8 0 3.2 4 6 7.5 8.5 3.5-2.5 7.5-5.3 7.5-8.5 0-4-5-5-7.5-1.8z" fill="#B06A6C" />
          <path d="M104 28h52M104 37h44M104 45h32" stroke="#8E4E52" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
        </svg>
      );

    case 'our-engagement':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <circle cx="96" cy="40" r="12" fill="none" stroke="#C5986D" strokeWidth="2.4" />
          <polygon points="96,18 102,25 96,30 90,25" fill="#FFFFFF" stroke="#B3746E" strokeWidth="1.4" />
          <circle cx="122" cy="40" r="12" fill="none" stroke="#B3746E" strokeWidth="2.4" />
          <circle cx="52" cy="26" r="8" fill="#EBBCC2" opacity="0.8" />
          <circle cx="44" cy="36" r="6" fill="#D5DEC9" opacity="0.9" />
          <circle cx="168" cy="28" r="8" fill="#EBBCC2" opacity="0.8" />
          <circle cx="176" cy="38" r="6" fill="#D5DEC9" opacity="0.9" />
        </svg>
      );

    case 'our-love-story':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <rect x="44" y="14" width="52" height="44" rx="5" fill="#FFFFFF" stroke="#E1CCD4" strokeWidth="1.3" />
          <rect x="124" y="14" width="52" height="44" rx="5" fill="#FFFFFF" stroke="#E1CCD4" strokeWidth="1.3" />
          <path d="M96 36h28" stroke="#94405A" strokeWidth="1.4" strokeDasharray="3 2" />
          <path d="M110 31c-2.2-3-6.8-2.1-6.8 1.6 0 3 3.6 5.5 6.8 7.8 3.2-2.3 6.8-4.8 6.8-7.8 0-3.7-4.6-4.6-6.8-1.6z" fill="#94405A" />
          <circle cx="70" cy="32" r="9" fill="#EBD7DF" />
          <circle cx="150" cy="32" r="9" fill="#EBD7DF" />
        </svg>
      );

    case 'little-princess':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <path d="M84 44l4-18 12 9 10-13 10 13 12-9 4 18z" fill="#F2BFD0" stroke="#C2597D" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="110" cy="18" r="2.6" fill="#C2597D" />
          <circle cx="88" cy="23" r="2" fill="#C2597D" />
          <circle cx="132" cy="23" r="2" fill="#C2597D" />
          <circle cx="52" cy="36" r="8" fill="#F6CEDC" />
          <circle cx="168" cy="36" r="8" fill="#F6CEDC" />
          <line x1="76" y1="54" x2="144" y2="54" stroke="#C2597D" strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />
        </svg>
      );

    case 'little-explorer':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <path d="M28 54L60 20l26 26 20-18 32 26z" fill="#9BB39B" opacity="0.7" />
          <path d="M110 54l30-32 32 32z" fill="#527358" opacity="0.85" />
          <path d="M140 22l12 32h-24z" fill="#D9B675" opacity="0.85" />
          <circle cx="176" cy="20" r="7" fill="#E7C679" />
          <path d="M40 54h140" stroke="#527358" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'graduation-day':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <rect x="44" y="10" width="132" height="52" rx="3" fill="#FFFFFF" stroke="#CED7E6" strokeWidth="1.4" />
          <polygon points="110,18 140,28 110,38 80,28" fill="#1E3154" />
          <path d="M93 33v10c0 4 34 4 34 0V33" fill="#2A426E" />
          <path d="M138 29v15" stroke="#B58833" strokeWidth="2" strokeLinecap="round" />
          <circle cx="138" cy="46" r="2.6" fill="#B58833" />
          <path d="M74 52h72" stroke="#B58833" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'pet-memories':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <rect x="74" y="10" width="72" height="52" rx="12" fill="#FFFFFF" stroke="#E4CEB4" strokeWidth="1.4" />
          <ellipse cx="110" cy="42" rx="11" ry="8.5" fill="#BF7234" />
          <circle cx="96" cy="28" r="4" fill="#BF7234" />
          <circle cx="105" cy="23" r="4" fill="#BF7234" />
          <circle cx="115" cy="23" r="4" fill="#BF7234" />
          <circle cx="124" cy="28" r="4" fill="#BF7234" />
          <path d="M46 32c-2-2.5-6-1.8-6 1.3 0 2.5 3 4.5 6 6.4 3-1.9 6-3.9 6-6.4 0-3.1-4-3.8-6-1.3z" fill="#D59B63" opacity="0.7" />
          <path d="M174 32c-2-2.5-6-1.8-6 1.3 0 2.5 3 4.5 6 6.4 3-1.9 6-3.9 6-6.4 0-3.1-4-3.8-6-1.3z" fill="#D59B63" opacity="0.7" />
        </svg>
      );

    case 'travel-diary':
      return (
        <svg viewBox="0 0 220 72" className="w-full h-16" aria-hidden="true">
          <rect x="38" y="14" width="66" height="44" rx="4" fill="#FFFFFF" stroke="#D6CAB5" strokeWidth="1.3" />
          <rect x="44" y="20" width="54" height="24" rx="2" fill="#DCE6EC" />
          <path d="M48 42L64 26l12 10 10-8 10 14z" fill="#5D7D92" opacity="0.75" />
          <circle cx="148" cy="36" r="17" fill="#FFFFFF" stroke="#B65B3E" strokeWidth="1.4" strokeDasharray="4 2" />
          <path d="M134 36h28M148 22a16 16 0 010 28M148 22a16 16 0 000 28" stroke="#243847" strokeWidth="1.1" fill="none" />
          <path d="M104 30c12-10 24-10 34 0" stroke="#B65B3E" strokeWidth="1.3" strokeDasharray="3 2" fill="none" />
        </svg>
      );

    // Existing 8 preserved themes: crisp mini calendar + thematic touch
    default: {
      const d = preset.defaults;
      return (
        <div className="w-full grid grid-cols-4 gap-1.5 px-1">
          {[1, 2, 3, 4].map((num) => {
            const locked = num === 4;
            return (
              <div
                key={num}
                className="h-12 rounded-lg px-1.5 py-1 flex flex-col justify-between border"
                style={{
                  backgroundColor: locked ? d.tile_settings.lockedBg : p.cardBg,
                  borderColor: num === 3 ? p.accent : p.borderColor,
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    backgroundColor: p.accent,
                    opacity: locked ? 0.4 : 0.9,
                  }}
                />
                <span
                  className="text-xs font-semibold tabular-nums leading-none"
                  style={{
                    fontFamily: p.titleFont,
                    color: locked ? d.tile_settings.lockedNumberColor : d.tile_settings.numberColor,
                  }}
                >
                  0{num}
                </span>
              </div>
            );
          })}
        </div>
      );
    }
  }
}

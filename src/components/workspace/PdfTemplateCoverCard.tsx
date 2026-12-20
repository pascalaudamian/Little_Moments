import React from 'react';
import { Check, Eye } from 'lucide-react';
import type { PdfBookTemplateDefinition, PdfMotifStyle } from '../../lib/pdfTemplates';
import { FONT_FAMILY_MAP } from '../../lib/themes';

interface PdfTemplateCoverCardProps {
  template: PdfBookTemplateDefinition;
  selected: boolean;
  sampleTitle: string;
  compact?: boolean;
  onSelect: () => void;
  onPreview?: () => void;
}

function renderMotifIllustration(template: PdfBookTemplateDefinition) {
  const { motif, palette } = template;
  const motifRenderers: Record<PdfMotifStyle, React.ReactNode> = {
    'wonderland-ornaments': (
      <svg viewBox="0 0 120 156" className="w-full h-full" aria-hidden="true">
        <rect x="0" y="0" width="120" height="156" fill={palette.coverSurface} />
        <rect x="6" y="6" width="108" height="144" fill="none" stroke={palette.highlightAccent} strokeWidth="1.5" />
        <rect x="10" y="10" width="100" height="24" fill={palette.primaryAccent} />
        <line x1="28" y1="10" x2="28" y2="28" stroke={palette.highlightAccent} strokeWidth="1" />
        <circle cx="28" cy="34" r="6" fill={palette.highlightAccent} />
        <line x1="92" y1="10" x2="92" y2="28" stroke={palette.highlightAccent} strokeWidth="1" />
        <circle cx="92" cy="34" r="6" fill={palette.highlightAccent} />
        <rect x="16" y="42" width="88" height="86" fill={palette.paper} stroke={palette.highlightAccent} strokeWidth="1" />
        <polygon points="18,144 26,120 34,144" fill={palette.secondaryAccent} />
        <polygon points="86,144 94,120 102,144" fill={palette.secondaryAccent} />
      </svg>
    ),
    'candy-sweets': (
      <svg viewBox="0 0 120 156" className="w-full h-full" aria-hidden="true">
        <rect x="0" y="0" width="120" height="156" fill={palette.coverSurface} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect
            key={i}
            x={i * 20}
            y="0"
            width="18"
            height="7"
            fill={i % 3 === 0 ? palette.primaryAccent : i % 3 === 1 ? palette.secondaryAccent : palette.highlightAccent}
          />
        ))}
        <rect x="9" y="12" width="102" height="132" fill={palette.paper} stroke={palette.primaryAccent} strokeWidth="1.4" />
        <circle cx="22" cy="26" r="6" fill={palette.primaryAccent} opacity="0.28" />
        <circle cx="98" cy="26" r="6" fill={palette.secondaryAccent} opacity="0.32" />
        <circle cx="22" cy="130" r="5" fill={palette.highlightAccent} opacity="0.32" />
        <circle cx="98" cy="130" r="5" fill={palette.primaryAccent} opacity="0.32" />
      </svg>
    ),
    'winter-aurora': (
      <svg viewBox="0 0 120 156" className="w-full h-full" aria-hidden="true">
        <rect x="0" y="0" width="120" height="156" fill={palette.coverSurface} />
        <ellipse cx="44" cy="24" rx="48" ry="20" fill={palette.secondaryAccent} opacity="0.3" />
        <ellipse cx="80" cy="34" rx="42" ry="18" fill={palette.highlightAccent} opacity="0.24" />
        <ellipse cx="36" cy="152" rx="52" ry="26" fill="#EBF7FC" />
        <ellipse cx="88" cy="154" rx="48" ry="22" fill="#F8FCFF" />
        <circle cx="28" cy="28" r="3" fill="#FFFFFF" opacity="0.7" />
        <circle cx="94" cy="30" r="3.5" fill="#FFFFFF" opacity="0.7" />
        <rect x="8" y="8" width="104" height="140" fill="none" stroke={palette.highlightAccent} strokeWidth="1" opacity="0.7" />
      </svg>
    ),
    'heirloom-scrapbook': (
      <svg viewBox="0 0 120 156" className="w-full h-full" aria-hidden="true">
        <rect x="0" y="0" width="120" height="156" fill={palette.coverSurface} />
        <rect x="7" y="7" width="106" height="142" fill="none" stroke={palette.highlightAccent} strokeWidth="1.6" />
        <rect x="18" y="34" width="84" height="88" fill={palette.paper} stroke={palette.highlightAccent} strokeWidth="1.2" />
        <polygon points="18,34 28,34 18,44" fill={palette.secondaryAccent} />
        <polygon points="102,34 92,34 102,44" fill={palette.secondaryAccent} />
        <polygon points="18,122 28,122 18,112" fill={palette.secondaryAccent} />
        <polygon points="102,122 92,122 102,112" fill={palette.secondaryAccent} />
      </svg>
    ),
    'storybook-sleigh': (
      <svg viewBox="0 0 120 156" className="w-full h-full" aria-hidden="true">
        <rect x="0" y="0" width="120" height="156" fill={palette.coverSurface} />
        <rect x="10" y="10" width="100" height="136" fill={palette.paper} stroke={palette.highlightAccent} strokeWidth="1.6" />
        <circle cx="60" cy="28" r="6" fill={palette.highlightAccent} />
        <polygon points="20,140 28,118 36,140" fill={palette.secondaryAccent} />
        <polygon points="84,140 92,118 100,140" fill={palette.secondaryAccent} />
      </svg>
    ),
    'nordic-folk': (
      <svg viewBox="0 0 120 156" className="w-full h-full" aria-hidden="true">
        <rect x="0" y="0" width="120" height="156" fill={palette.coverSurface} />
        <rect x="8" y="8" width="104" height="140" fill={palette.paper} stroke={palette.secondaryAccent} strokeWidth="1.3" />
        {[20, 36, 52, 68, 84, 100].map((x) => (
          <g key={x}>
            <polygon points={`${x},14 ${x + 4},18 ${x},22 ${x - 4},18`} fill={palette.primaryAccent} />
            <polygon points={`${x},134 ${x + 4},138 ${x},142 ${x - 4},138`} fill={palette.secondaryAccent} />
          </g>
        ))}
        <polygon points="20,130 27,108 34,130" fill={palette.secondaryAccent} />
        <polygon points="86,130 93,108 100,130" fill={palette.secondaryAccent} />
      </svg>
    ),
    'rainbow-clouds': (
      <svg viewBox="0 0 120 156" className="w-full h-full" aria-hidden="true">
        <rect x="0" y="0" width="120" height="156" fill={palette.coverSurface} />
        <path d="M24,64 A36,36 0 0 1 96,64" fill="none" stroke="#EA8378" strokeWidth="6" />
        <path d="M31,64 A29,29 0 0 1 89,64" fill="none" stroke="#F0BF6B" strokeWidth="5.5" />
        <path d="M38,64 A22,22 0 0 1 82,64" fill="none" stroke="#8ACBAE" strokeWidth="5" />
        <path d="M45,64 A15,15 0 0 1 75,64" fill="none" stroke="#85B6E2" strokeWidth="4.5" />
        <ellipse cx="26" cy="66" rx="12" ry="7" fill="#FFFFFF" />
        <ellipse cx="94" cy="66" rx="12" ry="7" fill="#FFFFFF" />
        <ellipse cx="28" cy="136" rx="14" ry="7" fill="#FFFFFF" />
        <ellipse cx="92" cy="136" rx="14" ry="7" fill="#FFFFFF" />
      </svg>
    ),
    'woodland-explorer': (
      <svg viewBox="0 0 120 156" className="w-full h-full" aria-hidden="true">
        <rect x="0" y="0" width="120" height="156" fill={palette.coverSurface} />
        <rect x="8" y="8" width="104" height="140" fill={palette.paper} stroke={palette.secondaryAccent} strokeWidth="1.4" />
        {/* Stylized woodland fox head */}
        <polygon points="48,30 55,39 45,42" fill={palette.primaryAccent} />
        <polygon points="72,30 65,39 75,42" fill={palette.primaryAccent} />
        <ellipse cx="60" cy="44" rx="14" ry="10" fill={palette.primaryAccent} />
        <polygon points="47,45 60,44 60,54" fill="#FFFDF8" />
        <polygon points="73,45 60,44 60,54" fill="#FFFDF8" />
        <polygon points="18,142 28,112 38,142" fill={palette.secondaryAccent} />
        <polygon points="82,142 92,112 102,142" fill={palette.secondaryAccent} />
      </svg>
    ),
    'happy-geometric': (
      <svg viewBox="0 0 120 156" className="w-full h-full" aria-hidden="true">
        <rect x="0" y="0" width="120" height="156" fill={palette.paper} />
        <rect x="0" y="0" width="120" height="36" fill={palette.secondaryAccent} />
        <circle cx="24" cy="18" r="10" fill={palette.coverSurface} />
        <circle cx="96" cy="18" r="8" fill={palette.primaryAccent} />
        <rect x="10" y="42" width="100" height="98" fill={palette.paper} stroke={palette.secondaryAccent} strokeWidth="1.4" />
        <rect x="10" y="134" width="25" height="6" fill={palette.primaryAccent} />
        <rect x="35" y="134" width="25" height="6" fill={palette.coverSurface} />
        <rect x="60" y="134" width="25" height="6" fill={palette.highlightAccent} />
        <rect x="85" y="134" width="25" height="6" fill={palette.secondaryAccent} />
      </svg>
    ),
    'botanical-blooms': (
      <svg viewBox="0 0 120 156" className="w-full h-full" aria-hidden="true">
        <rect x="0" y="0" width="120" height="156" fill={palette.coverSurface} />
        <rect x="8" y="8" width="104" height="140" fill={palette.paper} stroke={palette.frameBorder} strokeWidth="1.2" />
        <circle cx="22" cy="22" r="7" fill={palette.primaryAccent} opacity="0.7" />
        <circle cx="34" cy="18" r="4.5" fill={palette.highlightAccent} opacity="0.75" />
        <circle cx="98" cy="22" r="7" fill={palette.primaryAccent} opacity="0.7" />
        <circle cx="86" cy="18" r="4.5" fill={palette.secondaryAccent} opacity="0.7" />
        <circle cx="24" cy="134" r="6" fill={palette.highlightAccent} opacity="0.75" />
        <circle cx="96" cy="134" r="6" fill={palette.primaryAccent} opacity="0.7" />
      </svg>
    ),
    'dreamy-moon': (
      <svg viewBox="0 0 120 156" className="w-full h-full" aria-hidden="true">
        <rect x="0" y="0" width="120" height="156" fill={palette.coverSurface} />
        <rect x="8" y="8" width="104" height="140" fill="none" stroke={palette.frameBorder} strokeWidth="1.2" />
        <circle cx="60" cy="34" r="11" fill={palette.highlightAccent} />
        <circle cx="64" cy="31" r="9.5" fill={palette.coverSurface} />
        <ellipse cx="42" cy="44" rx="10" ry="5" fill="#FFFFFF" />
        <ellipse cx="78" cy="44" rx="9" ry="5" fill="#FFFFFF" />
        <circle cx="24" cy="24" r="2.2" fill={palette.primaryAccent} opacity="0.7" />
        <circle cx="96" cy="24" r="2.2" fill={palette.primaryAccent} opacity="0.7" />
      </svg>
    ),
    'storybook-bunting': (
      <svg viewBox="0 0 120 156" className="w-full h-full" aria-hidden="true">
        <rect x="0" y="0" width="120" height="156" fill={palette.coverSurface} />
        <rect x="8" y="8" width="104" height="140" fill={palette.paper} stroke={palette.primaryAccent} strokeWidth="1.4" />
        <line x1="12" y1="16" x2="108" y2="16" stroke={palette.primaryAccent} strokeWidth="1" />
        <polygon points="18,16 30,16 24,28" fill={palette.primaryAccent} />
        <polygon points="38,16 50,16 44,28" fill={palette.secondaryAccent} />
        <polygon points="58,16 70,16 64,28" fill={palette.highlightAccent} />
        <polygon points="78,16 90,16 84,28" fill={palette.primaryAccent} />
        <ellipse cx="38" cy="148" rx="34" ry="14" fill={palette.primaryAccent} opacity="0.3" />
        <ellipse cx="86" cy="148" rx="34" ry="12" fill={palette.highlightAccent} opacity="0.35" />
      </svg>
    ),
    'classic-border': (
      <svg viewBox="0 0 120 156" className="w-full h-full" aria-hidden="true">
        <rect x="0" y="0" width="120" height="156" fill={palette.paper} />
        <rect x="8" y="8" width="104" height="140" fill="none" stroke={palette.primaryAccent} strokeWidth="1.2" />
        <rect x="13" y="13" width="94" height="130" fill="none" stroke={palette.highlightAccent} strokeWidth="0.6" />
      </svg>
    ),
  };

  return motifRenderers[motif];
}

export function PdfTemplateCoverCard({
  template,
  selected,
  sampleTitle,
  compact = false,
  onSelect,
  onPreview,
}: PdfTemplateCoverCardProps) {
  const { palette } = template;
  const centerIsDark = template.motif === 'winter-aurora';
  const textColor = centerIsDark ? '#F8FCFF' : palette.ink;
  const accentTextColor = centerIsDark ? '#C8E6F5' : palette.primaryAccent;

  return (
    <div
      className={`group rounded-2xl border transition-all duration-150 flex flex-col overflow-hidden ${
        selected ? 'ring-2 shadow-md' : 'hover:shadow-sm'
      }`}
      style={{
        backgroundColor: 'var(--app-surface)',
        borderColor: selected ? 'var(--app-primary)' : 'var(--app-border)',
        ['--tw-ring-color' as string]: selected ? 'var(--app-primary)' : undefined,
      }}
    >
      {/* Clickable Cover Visual Thumbnail */}
      <button
        type="button"
        onClick={onSelect}
        className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset"
        aria-pressed={selected}
      >
        <div className={`relative w-full overflow-hidden ${compact ? 'aspect-[4/4.3]' : 'aspect-[3/3.6]'}`}>
          {renderMotifIllustration(template)}

          {/* Simulated Title Overlay inside Safe Card Region */}
          <div
            className="absolute inset-x-4 flex flex-col items-center justify-center text-center pointer-events-none px-1"
            style={{
              top:
                template.motif === 'happy-geometric'
                  ? '32%'
                  : template.motif === 'rainbow-clouds'
                    ? '45%'
                    : '29%',
              bottom: '18%',
            }}
          >
            <span
              className="text-[8px] uppercase tracking-[0.14em] font-semibold mb-1 truncate max-w-full"
              style={{ color: accentTextColor }}
            >
              {template.categoryLabel}
            </span>
            <span
              className={`${compact ? 'text-xs' : 'text-sm'} leading-tight font-medium line-clamp-2`}
              style={{
                color: textColor,
                fontFamily: FONT_FAMILY_MAP[template.defaultFont],
              }}
            >
              {sampleTitle || template.name}
            </span>
          </div>

          {selected && (
            <span
              className="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center shadow"
              style={{ backgroundColor: 'var(--app-primary)', color: '#FFFFFF' }}
              aria-label="Selected template"
            >
              <Check className="w-3.5 h-3.5" />
            </span>
          )}
        </div>
      </button>

      {/* Template Info & Actions */}
      <div className={`${compact ? 'p-2.5' : 'p-3'} flex-1 flex flex-col justify-between gap-2`}>
        <button
          type="button"
          onClick={onSelect}
          className="text-left space-y-1 focus-visible:outline-none"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-semibold truncate" style={{ color: 'var(--app-text)' }}>
              {template.name}
            </h4>
            <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/10"
                style={{ backgroundColor: palette.primaryAccent }}
              />
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/10"
                style={{ backgroundColor: palette.secondaryAccent }}
              />
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/10"
                style={{ backgroundColor: palette.highlightAccent }}
              />
            </div>
          </div>

          {!compact && (
            <>
              <p className="text-[11px] leading-snug line-clamp-2" style={{ color: 'var(--app-muted)' }}>
                {template.tagline}
              </p>
              <p className="text-[10px] truncate" style={{ color: 'var(--app-muted)' }}>
                {template.styleTags.join(' · ')}
              </p>
            </>
          )}
        </button>

        {onPreview && (
          <button
            type="button"
            onClick={() => {
              onSelect();
              onPreview();
            }}
            className="w-full min-h-[44px] sm:min-h-[32px] px-2.5 py-1.5 sm:py-1 rounded-lg border text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors hover:opacity-90 whitespace-nowrap"
            style={{
              borderColor: 'var(--app-border)',
              backgroundColor: selected ? 'var(--app-primary)' : 'var(--app-background)',
              color: selected ? '#FFFFFF' : 'var(--app-text)',
            }}
          >
            <Eye className="w-3 h-3" />
            <span>Preview Book</span>
          </button>
        )}
      </div>
    </div>
  );
}

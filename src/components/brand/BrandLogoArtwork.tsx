import type {
  BrandLogoConfig,
  BrandLogoDisplayMode,
  BrandLogoId,
  BrandLogoSize,
} from '../../types/calendar';
import { BRAND } from '../../lib/brand';

export interface BrandLogoArtworkProps {
  logoId: BrandLogoId;
  tone?: 'dark' | 'light' | 'burgundy';
  size?: BrandLogoSize;
  displayMode?: BrandLogoDisplayMode;
  className?: string;
}

const SYMBOL_CLASS_BY_SIZE: Record<BrandLogoSize, string> = {
  sm: 'w-5 h-5',
  md: 'w-7 h-7',
  lg: 'w-9 h-9',
  xl: 'w-12 h-12',
};

const STACKED_SYMBOL_CLASS_BY_SIZE: Record<BrandLogoSize, string> = {
  sm: 'w-6 h-6',
  md: 'w-8 h-8',
  lg: 'w-11 h-11',
  xl: 'w-14 h-14',
};

const WORDMARK_TEXT_CLASS_BY_SIZE: Record<BrandLogoSize, string> = {
  sm: 'text-lg',
  md: 'text-2xl',
  lg: 'text-3xl',
  xl: 'text-4xl',
};

export function resolveBrandLogoColors(tone: 'dark' | 'light' | 'burgundy') {
  const primaryStroke =
    tone === 'light'
      ? '#FBF5EE'
      : tone === 'dark'
      ? 'var(--app-text)'
      : 'var(--app-primary)';
  const secondaryStroke = tone === 'light' ? '#E9D5C5' : 'var(--app-accent)';
  const accentBurgundy = tone === 'light' ? '#FBF5EE' : 'var(--app-primary)';
  const wordColor =
    tone === 'light'
      ? '#FBF5EE'
      : tone === 'burgundy'
      ? 'var(--app-primary)'
      : 'var(--app-text)';
  return { primaryStroke, secondaryStroke, accentBurgundy, wordColor };
}

/**
 * Pure original vector SVG emblem renderer covering all 5 STORYNORA Logo Collection marks.
 * Zero emojis or external raster dependencies.
 */
export function BrandLogoGlyph({
  logoId,
  tone = 'burgundy',
  className = 'w-7 h-7',
}: {
  logoId: BrandLogoId;
  tone?: 'dark' | 'light' | 'burgundy';
  className?: string;
}) {
  const { primaryStroke, secondaryStroke, accentBurgundy } = resolveBrandLogoColors(tone);

  if (logoId === 'eternal-heart') {
    // C. Eternal Heart — two continuous interlocking burgundy & champagne-gold curves forming a luminous heart
    return (
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M20 33.5 C11.5 28.2, 5.5 22.4, 5.5 14.8 C5.5 9.8, 9.6 6.8, 14.3 7.8 C17.6 8.5, 19.7 11.2, 21.8 14.8 C23.3 17.4, 24.4 20.6, 20 26.2"
          stroke={accentBurgundy}
          strokeWidth="2.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M20 33.5 C28.5 28.2, 34.5 22.4, 34.5 14.8 C34.5 9.8, 30.4 6.8, 25.7 7.8 C22.4 8.5, 20.3 11.2, 18.2 14.8 C16.7 17.4, 15.6 20.6, 20 26.2"
          stroke={secondaryStroke}
          strokeWidth="2.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="20.4" r="1.45" fill={secondaryStroke} />
      </svg>
    );
  }

  if (logoId === 'story-heart') {
    // D. Story Heart — minimal open book softly integrated into a keepsake heart silhouette
    return (
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={className}
      >
        {/* Outer subtle heart embrace */}
        <path
          d="M20 33.5 C12 28.6, 6.2 23, 6.2 15.8 C6.2 11, 10 7.8, 14.4 8.4 C17.2 8.8, 19.1 10.7, 20 13.4 C20.9 10.7, 22.8 8.8, 25.6 8.4 C30 7.8, 33.8 11, 33.8 15.8 C33.8 23, 28 28.6, 20 33.5 Z"
          stroke={accentBurgundy}
          strokeWidth="2.15"
          strokeLinejoin="round"
        />
        {/* Open book pages suspended inside the heart */}
        <path
          d="M11 21.8 C13.8 19.2, 17.4 19.4, 20 22.6 C22.6 19.4, 26.2 19.2, 29 21.8"
          stroke={secondaryStroke}
          strokeWidth="1.95"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12.2 17.4 C14.5 15.5, 17.5 15.8, 20 18.4 C22.5 15.8, 25.5 15.5, 27.8 17.4"
          stroke={secondaryStroke}
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeOpacity="0.82"
        />
        <line
          x1="20"
          y1="18.6"
          x2="20"
          y2="31.5"
          stroke={secondaryStroke}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (logoId === 'sn-monogram') {
    // E. SN Monogram — intertwined S & N letterforms framed by an elegant negative-space heart crest
    return (
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={className}
      >
        {/* Subtle hairline crest ring */}
        <circle
          cx="20"
          cy="20"
          r="16.5"
          stroke={secondaryStroke}
          strokeWidth="1.4"
          strokeOpacity="0.88"
        />
        {/* S & N geometric monogram lines */}
        <path
          d="M16.8 14.2 C16.8 12.2, 11.4 12.2, 11.4 15.4 C11.4 18.6, 17 18.2, 17 21.8 C17 24.8, 11.4 25.2, 11.2 22.8"
          stroke={accentBurgundy}
          strokeWidth="2.05"
          strokeLinecap="round"
        />
        <path
          d="M21.2 24.8 L21.2 13.4 L28.4 24.8 L28.4 13.4"
          stroke={primaryStroke}
          strokeWidth="2.05"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Subtle center heart spark uniting S & N */}
        <path
          d="M20 31.6 C18.1 30.1, 16.9 28.8, 16.9 27.4 C16.9 26.5, 17.6 25.9, 18.4 25.9 C19.1 25.9, 19.6 26.3, 20 27 C20.4 26.3, 20.9 25.9, 21.6 25.9 C22.4 25.9, 23.1 26.5, 23.1 27.4 C23.1 28.8, 21.9 30.1, 20 31.6 Z"
          fill={secondaryStroke}
        />
      </svg>
    );
  }

  // A. Primary Logo & B. Stacked Logo share the signature double-arc story heart emblem
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M20 32.5 C12.5 28.2, 6.5 22.8, 6.5 15.8 C6.5 11.2, 10.2 8.4, 14.5 9.2 C17.4 9.8, 19.2 12, 20 14.8"
        stroke={primaryStroke}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M20 32.5 C27.5 28.2, 33.5 22.8, 33.5 15.8 C33.5 11.2, 29.8 8.4, 25.5 9.2 C22.6 9.8, 20.8 12, 20 14.8"
        stroke={secondaryStroke}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12.5 17 C14.8 14.4, 17.8 14.6, 20 17.8 C22.2 14.6, 25.2 14.4, 27.5 17"
        stroke={primaryStroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.82"
      />
      <line
        x1="20"
        y1="17.8"
        x2="20"
        y2="31.2"
        stroke={secondaryStroke}
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeOpacity="0.78"
      />
    </svg>
  );
}

export function BrandLogoArtwork({
  logoId,
  tone = 'dark',
  size = 'md',
  displayMode = 'symbol-wordmark',
  className = '',
}: BrandLogoArtworkProps) {
  const { wordColor } = resolveBrandLogoColors(tone);
  const symbolTone = tone === 'dark' ? 'burgundy' : tone;
  const wordSize = WORDMARK_TEXT_CLASS_BY_SIZE[size];

  if (displayMode === 'symbol-only') {
    return (
      <span className={`inline-flex items-center justify-center shrink-0 ${className}`}>
        <BrandLogoGlyph
          logoId={logoId}
          tone={symbolTone}
          className={`${SYMBOL_CLASS_BY_SIZE[size]} shrink-0`}
        />
      </span>
    );
  }

  if (displayMode === 'wordmark-only') {
    return (
      <span
        className={`font-serif-display font-medium tracking-[-0.02em] leading-none whitespace-nowrap shrink-0 ${wordSize} ${className}`}
        style={{ color: wordColor }}
      >
        {BRAND.wordmark}
      </span>
    );
  }

  if (logoId === 'stacked') {
    return (
      <span
        className={`inline-flex flex-col items-center justify-center gap-1 whitespace-nowrap shrink-0 ${className}`}
      >
        <BrandLogoGlyph
          logoId="stacked"
          tone={symbolTone}
          className={`${STACKED_SYMBOL_CLASS_BY_SIZE[size]} shrink-0`}
        />
        <span
          className={`font-serif-display font-medium tracking-[0.04em] leading-none ${wordSize}`}
          style={{ color: wordColor }}
        >
          {BRAND.wordmark}
        </span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${className}`}>
      <BrandLogoGlyph
        logoId={logoId}
        tone={symbolTone}
        className={`${SYMBOL_CLASS_BY_SIZE[size]} shrink-0`}
      />
      <span
        className={`font-serif-display font-medium tracking-[-0.02em] leading-none ${wordSize}`}
        style={{ color: wordColor }}
      >
        {BRAND.wordmark}
      </span>
    </span>
  );
}

/**
 * Helper to resolve effective header sizing & display mode from global BrandLogoConfig
 * while honoring local compact containers cleanly.
 */
export function resolveContextualLogoProps(
  logoConfig: BrandLogoConfig,
  opts?: {
    contextVariant?: 'wordmark' | 'compact' | 'icon';
    localTone?: 'dark' | 'light' | 'burgundy';
    localSize?: BrandLogoSize;
    allowStacked?: boolean;
  }
): {
  logoId: BrandLogoId;
  tone: 'dark' | 'light' | 'burgundy';
  size: BrandLogoSize;
  displayMode: BrandLogoDisplayMode;
} {
  const localTone = opts?.localTone || 'dark';
  const tone =
    logoConfig.tone_mode && logoConfig.tone_mode !== 'auto'
      ? localTone === 'light'
        ? 'light'
        : logoConfig.tone_mode
      : localTone;

  if (opts?.contextVariant === 'icon') {
    return {
      logoId: logoConfig.active_logo_id,
      tone,
      size: opts.localSize || logoConfig.logo_size,
      displayMode: 'symbol-only',
    };
  }

  // Keep stacked variation in generous or centered areas, and keep compact bars crisp horizontal
  const effectiveLogoId: BrandLogoId =
    logoConfig.active_logo_id === 'stacked' && opts?.allowStacked === false
      ? 'primary'
      : logoConfig.active_logo_id;

  const mappedSize: BrandLogoSize =
    opts?.localSize ||
    (logoConfig.header_size === 'compact'
      ? 'sm'
      : logoConfig.header_size === 'prominent'
      ? 'lg'
      : logoConfig.logo_size);

  return {
    logoId: effectiveLogoId,
    tone,
    size: mappedSize,
    displayMode: logoConfig.display_mode,
  };
}

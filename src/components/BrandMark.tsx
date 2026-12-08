import { BRAND } from '../lib/brand';

interface BrandMarkProps {
  variant?: 'wordmark' | 'compact' | 'icon';
  tone?: 'dark' | 'light' | 'burgundy';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function StorynoraSymbol({
  className = 'w-6 h-6',
  tone = 'burgundy',
}: {
  className?: string;
  tone?: 'dark' | 'light' | 'burgundy';
}) {
  const primaryStroke =
    tone === 'light' ? '#FBF5EE' : tone === 'dark' ? '#40312F' : '#7D243B';
  const secondaryStroke =
    tone === 'light' ? '#E9D5C5' : '#B99162';

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Left story arc */}
      <path
        d="M20 32.5 C12.5 28.2, 6.5 22.8, 6.5 15.8 C6.5 11.2, 10.2 8.4, 14.5 9.2 C17.4 9.8, 19.2 12, 20 14.8"
        stroke={primaryStroke}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Right interlocking story arc */}
      <path
        d="M20 32.5 C27.5 28.2, 33.5 22.8, 33.5 15.8 C33.5 11.2, 29.8 8.4, 25.5 9.2 C22.6 9.8, 20.8 12, 20 14.8"
        stroke={secondaryStroke}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Inner open-book spine & crest arc */}
      <path
        d="M12.5 17 C14.8 14.4, 17.8 14.6, 20 17.8 C22.2 14.6, 25.2 14.4, 27.5 17"
        stroke={primaryStroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.8"
      />
      <line
        x1="20"
        y1="17.8"
        x2="20"
        y2="31.2"
        stroke={secondaryStroke}
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeOpacity="0.75"
      />
    </svg>
  );
}

export function BrandMark({
  variant = 'wordmark',
  tone = 'dark',
  size = 'md',
  className = '',
}: BrandMarkProps) {
  const symbolSizes = {
    sm: 'w-5 h-5',
    md: 'w-7 h-7',
    lg: 'w-9 h-9',
  };

  const textSizes = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-3xl',
  };

  const wordColor =
    tone === 'light'
      ? '#FBF5EE'
      : tone === 'burgundy'
      ? '#7D243B'
      : '#40312F';

  if (variant === 'icon') {
    return (
      <span className={`inline-flex items-center justify-center shrink-0 ${className}`}>
        <StorynoraSymbol
          className={symbolSizes[size]}
          tone={tone === 'dark' ? 'burgundy' : tone}
        />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center ${
        variant === 'compact' ? 'gap-1.5' : 'gap-2'
      } whitespace-nowrap shrink-0 ${className}`}
    >
      <StorynoraSymbol
        className={`${symbolSizes[size]} shrink-0`}
        tone={tone === 'dark' ? 'burgundy' : tone}
      />
      <span
        className={`font-serif-display font-medium tracking-[-0.02em] leading-none ${textSizes[size]}`}
        style={{ color: wordColor }}
      >
        {BRAND.wordmark}
      </span>
    </span>
  );
}

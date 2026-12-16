import { useId } from 'react';
import { useReducedMotion } from 'motion/react';

interface GoldenMemoryThreadProps {
  variant?: 'divider' | 'ribbon' | 'corner' | 'watermark';
  className?: string;
  primaryColor?: string;
  secondaryColor?: string;
  opacity?: number;
}

export function GoldenMemoryThread({
  variant = 'divider',
  className = '',
  primaryColor = 'var(--app-accent)',
  secondaryColor = 'var(--app-primary)',
  opacity = 0.85,
}: GoldenMemoryThreadProps) {
  const uid = useId().replace(/:/g, '');
  const prefersReducedMotion = useReducedMotion();

  if (variant === 'corner') {
    return (
      <svg
        viewBox="0 0 220 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={className}
        style={{ opacity }}
      >
        <defs>
          <linearGradient id={`gmt-c1-${uid}`} x1="0" y1="0" x2="220" y2="96" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={primaryColor} stopOpacity="0.12" />
            <stop offset="45%" stopColor={primaryColor} stopOpacity="0.82" />
            <stop offset="100%" stopColor={secondaryColor} stopOpacity="0.58" />
          </linearGradient>
        </defs>
        <path
          d="M8 78 C48 64, 72 22, 108 32 C126 37, 134 52, 122 60 C110 68, 96 54, 108 42 C126 24, 174 14, 214 26"
          stroke={`url(#gmt-c1-${uid})`}
          strokeWidth="1.65"
          strokeLinecap="round"
        />
        <circle cx="114" cy="46" r="2.6" fill={primaryColor} fillOpacity="0.75" />
      </svg>
    );
  }

  if (variant === 'ribbon') {
    return (
      <svg
        viewBox="0 0 640 72"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={className}
        style={{ opacity }}
      >
        <defs>
          <linearGradient id={`gmt-r-${uid}`} x1="0" y1="0" x2="640" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={primaryColor} stopOpacity="0.06" />
            <stop offset="28%" stopColor={primaryColor} stopOpacity="0.78" />
            <stop offset="50%" stopColor={secondaryColor} stopOpacity="0.88" />
            <stop offset="72%" stopColor={primaryColor} stopOpacity="0.78" />
            <stop offset="100%" stopColor={primaryColor} stopOpacity="0.06" />
          </linearGradient>
        </defs>
        {/* Continuous Golden Memory Thread uniting open book curves & subtle center heart loop */}
        <path
          d="M8 46 C110 14, 212 58, 294 38 C306 35, 315 24, 320 18 C325 24, 334 35, 346 38 C428 58, 530 14, 632 46"
          stroke={`url(#gmt-r-${uid})`}
          strokeWidth="1.75"
          strokeLinecap="round"
          className={prefersReducedMotion ? '' : 'transition-opacity duration-500'}
        />
        <path
          d="M320 50 C306 42, 295 33, 295 23 C295 16.5, 300.5 12, 307 12 C312 12, 317 15, 320 20 C323 15, 328 12, 333 12 C339.5 12, 345 16.5, 345 23 C345 33, 334 42, 320 50 Z"
          stroke={secondaryColor}
          strokeWidth="1.45"
          strokeLinejoin="round"
          fill="none"
          opacity="0.78"
        />
      </svg>
    );
  }

  if (variant === 'watermark') {
    return (
      <svg
        viewBox="0 0 180 68"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={className}
        style={{ opacity: Math.min(opacity, 0.45) }}
      >
        <path
          d="M12 46 C48 22, 68 50, 90 30 C112 50, 132 22, 168 46"
          stroke={primaryColor}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M90 52 C80 45, 72 38, 72 29 C72 23, 76.5 19, 81.5 19 C85.5 19, 88.5 21.5, 90 25 C91.5 21.5, 94.5 19, 98.5 19 C103.5 19, 108 23, 108 29 C108 38, 100 45, 90 52 Z"
          stroke={secondaryColor}
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // Default: serene editorial divider
  return (
    <svg
      viewBox="0 0 360 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
      style={{ opacity }}
    >
      <defs>
        <linearGradient id={`gmt-d-${uid}`} x1="0" y1="0" x2="360" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={primaryColor} stopOpacity="0" />
          <stop offset="35%" stopColor={primaryColor} stopOpacity="0.8" />
          <stop offset="50%" stopColor={secondaryColor} stopOpacity="0.9" />
          <stop offset="65%" stopColor={primaryColor} stopOpacity="0.8" />
          <stop offset="100%" stopColor={primaryColor} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M6 18 C72 18, 132 10, 166 16 C172 17, 177 21, 180 24 C183 21, 188 17, 194 16 C228 10, 288 18, 354 18"
        stroke={`url(#gmt-d-${uid})`}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M180 25 C174 20.5, 169 16, 169 11.2 C169 8, 171.6 5.8, 174.5 5.8 C176.8 5.8, 178.8 7.2, 180 9.6 C181.2 7.2, 183.2 5.8, 185.5 5.8 C188.4 5.8, 191 8, 191 11.2 C191 16, 186 20.5, 180 25 Z"
        stroke={secondaryColor}
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
    </svg>
  );
}

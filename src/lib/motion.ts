import { useEffect, useState } from 'react';
import type { Variants } from 'motion/react';

/**
 * Shared motion presets for STORYNORA Memory Walls. Motion renders through
 * motion/react; App.tsx wraps the tree in <MotionConfig reducedMotion>, so
 * transform animations are disabled when reduced-motion is enabled. Callers
 * also pass `initial={false}` when reduced motion is active so entries are
 * immediately visible with zero flash or hidden state.
 */

export type ThemeMotionMood = 'gentle' | 'editorial' | 'playful' | 'cinematic' | 'crisp';

/** Largest delay between siblings. Keeps a large wall from feeling sluggish. */
export const MAX_STAGGER_SECONDS = 0.35;
const STAGGER_STEP_SECONDS = 0.05;

/** Delay for the item at `index`, capped so large walls never feel slow. */
export function cappedStaggerDelay(index: number): number {
  return Math.min(Math.max(0, index) * STAGGER_STEP_SECONDS, MAX_STAGGER_SECONDS);
}

export const revealVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1], delay },
  }),
};

const MOOD_REVEAL_MAP: Record<ThemeMotionMood, Variants> = {
  gentle: {
    hidden: { opacity: 0, y: 16, scale: 0.985 },
    visible: (delay: number) => ({
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.52, ease: [0.22, 1, 0.36, 1], delay },
    }),
  },
  editorial: {
    hidden: { opacity: 0, y: 18 },
    visible: (delay: number) => ({
      opacity: 1,
      y: 0,
      transition: { duration: 0.56, ease: [0.19, 1, 0.22, 1], delay },
    }),
  },
  playful: {
    hidden: { opacity: 0, y: 18, scale: 0.96 },
    visible: (delay: number) => ({
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { type: 'spring', stiffness: 320, damping: 26, delay },
    }),
  },
  cinematic: {
    hidden: { opacity: 0, y: 12, scale: 0.975 },
    visible: (delay: number) => ({
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.62, ease: [0.16, 1, 0.3, 1], delay },
    }),
  },
  crisp: {
    hidden: { opacity: 0, y: 10 },
    visible: (delay: number) => ({
      opacity: 1,
      y: 0,
      transition: { duration: 0.36, ease: [0.25, 0.1, 0.25, 1], delay },
    }),
  },
};

export function getThemeMotionVariants(mood: ThemeMotionMood): Variants {
  return MOOD_REVEAL_MAP[mood] || revealVariants;
}

export function getThemeHoverProps(mood: ThemeMotionMood, enabled: boolean) {
  if (!enabled) return undefined;
  switch (mood) {
    case 'playful':
      return { y: -4, scale: 1.012 };
    case 'gentle':
      return { y: -3, scale: 1.008 };
    case 'cinematic':
    case 'editorial':
      return { y: -3 };
    case 'crisp':
    default:
      return { y: -2 };
  }
}

export const timelineSpineVariants: Variants = {
  hidden: { scaleY: 0, opacity: 0.35 },
  visible: {
    scaleY: 1,
    opacity: 1,
    transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] },
  },
};

export const timelineNodeVariants: Variants = {
  hidden: { scale: 0.5, opacity: 0 },
  visible: {
    scale: 1,
    opacity: 1,
    transition: { type: 'spring', stiffness: 380, damping: 24 },
  },
};

export const layoutFadeVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.26, ease: [0.22, 1, 0.36, 1] },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.16, ease: 'easeIn' },
  },
};

export const lightboxBackdropVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.22 } },
  exit: { opacity: 0, transition: { duration: 0.18 } },
};

export const lightboxModalVariants: Variants = {
  hidden: { opacity: 0, scale: 0.95, y: 14 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.32, ease: [0.16, 1, 0.3, 1] },
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    y: 10,
    transition: { duration: 0.18, ease: 'easeIn' },
  },
};

const HOVER_QUERY = '(hover: hover) and (pointer: fine)';

/** True only on devices with a fine pointer that can hover (not touch). */
export function useCanHover(): boolean {
  const [canHover, setCanHover] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(HOVER_QUERY).matches
      : false
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(HOVER_QUERY);
    const onChange = () => setCanHover(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return canHover;
}

/**
 * Lightweight GPU-only scroll parallax offset in pixels.
 * Disabled on touch/coarse-pointer devices and when reduced-motion is enabled
 * so mobile scrolling never stutters or fights native touch inertia.
 */
export function useScrollParallax(enabled: boolean, speed = 0.12, maxOffset = 72): number {
  const canHover = useCanHover();
  const [offsetY, setOffsetY] = useState(0);

  useEffect(() => {
    if (!enabled || !canHover || typeof window === 'undefined') {
      setOffsetY(0);
      return;
    }

    let rafId = 0;
    const update = () => {
      rafId = 0;
      const next = Math.min(maxOffset, Math.max(-maxOffset, window.scrollY * speed));
      setOffsetY(Math.round(next * 10) / 10);
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, [enabled, canHover, speed, maxOffset]);

  return offsetY;
}

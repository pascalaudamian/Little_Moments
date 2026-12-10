import { useEffect, useState } from 'react';
import type { Variants } from 'motion/react';

/**
 * Shared motion presets for the Memory Wall. Motion is rendered through
 * motion/react; App.tsx wraps the tree in <MotionConfig reducedMotion>, so
 * transform animations are already disabled for reduced-motion users. Callers
 * should also pass `initial={false}` when reduced motion is on, so content is
 * never hidden behind an entrance animation.
 */

/** Largest delay between siblings. Keeps a 200-card wall from feeling slow. */
export const MAX_STAGGER_SECONDS = 0.35;
const STAGGER_STEP_SECONDS = 0.05;

/** Delay for the item at `index`, capped so large walls never feel slow. */
export function cappedStaggerDelay(index: number): number {
  return Math.min(index * STAGGER_STEP_SECONDS, MAX_STAGGER_SECONDS);
}

export const revealVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1], delay },
  }),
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

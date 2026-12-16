import type { Transition, Variants } from 'framer-motion';

/**
 * Material Design 3 (M3) Motion Tokens
 *
 * - Emphasized curves: spatial movements, shared-axis page shifts, modals, cards
 * - Standard curves: opacity, color, scrims, and subtle micro-effects
 * - Springs: layout glides (floating nav indicator, segmented controls) & tactile press
 *
 * All motion variants animate GPU-composited properties ONLY (`transform` and `opacity`).
 */
export const M3_EASING = {
  emphasized: [0.2, 0, 0, 1] as const,
  emphasizedDecelerate: [0.05, 0.7, 0.1, 1] as const,
  emphasizedAccelerate: [0.3, 0, 0.8, 0.15] as const,
  standard: [0.2, 0, 0, 1] as const,
  standardDecelerate: [0, 0, 0, 1] as const,
  standardAccelerate: [0.3, 0, 1, 1] as const,
};

export const M3_DURATION = {
  short1: 0.1,
  short2: 0.14,
  short3: 0.18,
  short4: 0.2,
  medium1: 0.25,
  medium2: 0.3,
  long1: 0.4,
} as const;

export const M3_SPRING = {
  /** Fast, composed spatial glide (bottom nav pill, segmented toggles) */
  spatialFast: {
    type: 'spring',
    stiffness: 500,
    damping: 36,
    mass: 0.9,
  } as Transition,
  /** Default spatial motion (floating islands, dialogs, timer controls) */
  spatialDefault: {
    type: 'spring',
    stiffness: 380,
    damping: 32,
    mass: 1,
  } as Transition,
  /** Crisp tactile press & release feedback */
  press: {
    type: 'spring',
    stiffness: 600,
    damping: 34,
    mass: 0.8,
  } as Transition,
};

export const M3_TRANSITION = {
  effectsFast: {
    duration: M3_DURATION.short2,
    ease: M3_EASING.standard,
  } as Transition,
  effectsDefault: {
    duration: M3_DURATION.short4,
    ease: M3_EASING.standard,
  } as Transition,
  scrim: {
    duration: M3_DURATION.short4,
    ease: M3_EASING.standard,
  } as Transition,
  cardEnter: (index = 0): Transition => ({
    duration: M3_DURATION.medium1,
    ease: M3_EASING.emphasizedDecelerate,
    delay: Math.min(index * 0.04, 0.16),
  }),
};

/** Subtle tactile press feedback matching active:scale-[0.97] */
export const M3_TAP = { scale: 0.97 };

/** Subtle M3 Shared-Axis X page variants driven by tab navigation direction */
export const m3SharedAxisPageVariants: Variants = {
  initial: (direction: number) => ({
    opacity: 0,
    x: direction === 0 ? 0 : direction > 0 ? 16 : -16,
  }),
  animate: {
    opacity: 1,
    x: 0,
    transition: {
      duration: M3_DURATION.medium1,
      ease: M3_EASING.emphasizedDecelerate,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction === 0 ? 0 : direction > 0 ? -12 : 12,
    transition: {
      duration: M3_DURATION.short2,
      ease: M3_EASING.emphasizedAccelerate,
    },
  }),
};

/** GPU-only card fade-slide entrance */
export const m3CardVariants: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: (index: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: M3_TRANSITION.cardEnter(index),
  }),
};

/** GPU-only list item entrance / exit (no height or margin animations) */
export const m3ListItemVariants: Variants = {
  initial: { opacity: 0, y: 8, scale: 0.99 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: M3_DURATION.short4,
      ease: M3_EASING.emphasizedDecelerate,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    transition: {
      duration: M3_DURATION.short2,
      ease: M3_EASING.emphasizedAccelerate,
    },
  },
};

/** Modal backdrop scrim smooth fade */
export const m3ScrimVariants: Variants = {
  initial: { opacity: 0 },
  animate: {
    opacity: 1,
    transition: M3_TRANSITION.scrim,
  },
  exit: {
    opacity: 0,
    transition: {
      duration: M3_DURATION.short2,
      ease: M3_EASING.standardAccelerate,
    },
  },
};

/** Modal surface M3 fade-scale-slide entrance/exit */
export const m3DialogVariants: Variants = {
  initial: { opacity: 0, scale: 0.94, y: 12 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      duration: M3_DURATION.medium1,
      ease: M3_EASING.emphasizedDecelerate,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 8,
    transition: {
      duration: M3_DURATION.short2,
      ease: M3_EASING.emphasizedAccelerate,
    },
  },
};

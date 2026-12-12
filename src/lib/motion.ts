// The video's GSAP eases and timings, for Motion (see turneu-v2/SPEC.md, MOTION).
import type { Transition } from 'motion/react';

type Bezier = [number, number, number, number];

export const EASE_BACK: Bezier = [0.34, 1.56, 0.64, 1]; // back.out(1.7)
export const EASE_BACK_STRONG: Bezier = [0.3, 2.1, 0.6, 1]; // back.out(2.2), for badges
export const EASE_EXPO: Bezier = [0.16, 1, 0.3, 1]; // expo.out
export const EASE_IO: Bezier = [0.65, 0, 0.35, 1]; // power3.inOut

/** Disc pop: 0.45 s, 0.04 s apart. */
export const pop = (i = 0, delay = 0): Transition => ({ duration: 0.45, ease: EASE_BACK, delay: delay + i * 0.04 });

/** Words rising out of their masks: 0.45 s, 0.06 s apart. */
export const rise = (i = 0, delay = 0): Transition => ({ duration: 0.45, ease: EASE_EXPO, delay: delay + i * 0.06 });

/** Field wipe between screens. */
export const WIPE: Transition = { duration: 0.55, ease: EASE_IO };

/** Rows sliding to their new place in the standings. */
export const SLIDE: Transition = { duration: 0.55, ease: EASE_IO };

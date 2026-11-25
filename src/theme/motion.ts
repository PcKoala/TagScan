import { Easing, ReduceMotion } from 'react-native-reanimated';

/**
 * Motion tokens. Every animation in the app should use these values so the
 * product feels like one system.
 *
 * Reduce motion: Reanimated's `ReduceMotion.System` follows the OS setting
 * (iOS Reduce Motion, Android "Remove animations"). Components also read
 * `useReducedMotion()` to turn off ambient loops such as the scan glow and
 * the shimmer.
 */
export const duration = {
  instant: 80,
  fast: 150,
  base: 250,
  slow: 400,
  /** Looping ambient animations such as the scan line and loader. */
  ambient: 1800,
} as const;

export const easing = {
  /** The brief's standard curve: quick start, gentle settle. */
  standard: Easing.bezier(0.2, 0.8, 0.2, 1),
  inOut: Easing.bezier(0.45, 0, 0.55, 1),
  linear: Easing.linear,
} as const;

export const spring = {
  /** Press feedback: snappy, no visible wobble. */
  press: { damping: 20, stiffness: 400, mass: 0.6 },
  /** Elements arriving on screen. */
  gentle: { damping: 18, stiffness: 180, mass: 1 },
} as const;

export const pressScale = 0.97;

/** Delay between items in staggered list entrances. */
export const stagger = 60;

export const reduceMotion = ReduceMotion.System;

/** Timing config built from the tokens, for `withTiming`. */
export const timing = (ms: number = duration.base) => ({
  duration: ms,
  easing: easing.standard,
  reduceMotion,
});

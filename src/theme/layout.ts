/** Spacing scale on a 4pt grid. */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  giant: 56,
} as const;

export const radius = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  xxl: 32,
  pill: 999,
} as const;

/**
 * Shadows use the cross-platform `boxShadow` style (New Architecture,
 * RN 0.76+), so iOS and Android render the same soft, navy-tinted depth.
 */
export const shadows = {
  none: undefined,
  /** Resting cards. */
  sm: '0px 1px 2px rgba(16, 42, 86, 0.04), 0px 1px 3px rgba(16, 42, 86, 0.06)',
  /** Raised cards and sheets. */
  md: '0px 2px 4px rgba(16, 42, 86, 0.04), 0px 8px 20px rgba(16, 42, 86, 0.07)',
  /** Floating elements such as the bottom nav. */
  lg: '0px 4px 8px rgba(16, 42, 86, 0.05), 0px 16px 40px rgba(16, 42, 86, 0.10)',
  /** Blue glow under primary actions and the center Scan button. */
  glow: '0px 6px 18px rgba(37, 99, 235, 0.32)',
  glowStrong: '0px 8px 28px rgba(37, 99, 235, 0.45)',
} as const;

/** Breakpoints in dp. Phone-first: we only add tablet adjustments. */
export const breakpoints = {
  tablet: 700,
  wide: 1024,
} as const;

/** Readable content widths, so tablet layouts don't stretch edge to edge. */
export const contentWidth = {
  phone: 560,
  tablet: 760,
  wide: 960,
} as const;

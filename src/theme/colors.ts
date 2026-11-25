/**
 * TagScan color tokens.
 *
 * `palette` holds raw values (the brand colors from the brief, plus the blue
 * and slate scales built around them). Components should use the semantic
 * `colors` map, never the raw palette, so we can retheme in one place.
 */
export const palette = {
  // Brand blues. Primary Blue (#2563EB), Light Blue (#60A5FA) and Pale Blue
  // (#DBEAFE) are the brief's core colors.
  blue50: '#EFF6FF',
  blue100: '#DBEAFE', // Pale Blue
  blue200: '#BFDBFE',
  blue300: '#93C5FD',
  blue400: '#60A5FA', // Light Blue
  blue500: '#3B82F6',
  blue600: '#2563EB', // Primary Blue
  blue700: '#1D4ED8',
  blue800: '#1E40AF',
  navy800: '#16356B',
  navy900: '#102A56', // Deep Navy
  navy950: '#0A1C3D',

  // Neutrals (slate).
  white: '#FFFFFF',
  slate50: '#F8FAFC', // Background
  slate100: '#F1F5F9',
  slate150: '#EAEFF5',
  slate200: '#E2E8F0',
  slate300: '#CBD5E1',
  slate400: '#94A3B8',
  slate500: '#64748B', // Muted Text
  slate700: '#334155',
  slate800: '#1E293B', // Dark Text

  // Status colors, kept muted so blue stays dominant.
  green50: '#ECFDF5',
  green600: '#059669',
  amber50: '#FFFBEB',
  amber600: '#D97706',
  red50: '#FEF2F2',
  red600: '#DC2626',
} as const;

export const colors = {
  background: palette.slate50,
  surface: palette.white,
  surfaceSunken: palette.slate100,
  surfaceTint: palette.blue50,
  surfaceInverse: palette.navy900,

  text: palette.slate800,
  textSecondary: palette.slate700,
  textMuted: palette.slate500,
  textSubtle: palette.slate400,
  textInverse: palette.white,
  textBrand: palette.blue600,
  textHeading: palette.navy900,

  border: palette.slate200,
  borderSubtle: palette.slate150,
  borderStrong: palette.slate300,
  borderFocus: palette.blue600,

  primary: palette.blue600,
  primaryPressed: palette.blue700,
  primarySoft: palette.blue100,
  primarySofter: palette.blue50,
  primaryOnSoft: palette.blue700,
  accent: palette.blue400,
  navy: palette.navy900,

  success: palette.green600,
  successSoft: palette.green50,
  warning: palette.amber600,
  warningSoft: palette.amber50,
  danger: palette.red600,
  dangerSoft: palette.red50,

  overlay: 'rgba(10, 28, 61, 0.45)',
} as const;

export type ColorToken = keyof typeof colors;

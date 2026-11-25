import type { TextStyle } from 'react-native';

/**
 * Inter is loaded with `useFonts` in the root layout. Each weight is its own
 * font family, so we set `fontFamily` and never `fontWeight`. A `fontWeight`
 * on a custom font falls back to the system font on Android.
 */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

const variant = (
  fontFamily: string,
  fontSize: number,
  lineHeight: number,
  letterSpacing = 0,
): TextStyle => ({ fontFamily, fontSize, lineHeight, letterSpacing });

export const typography = {
  /** Large numbers such as the price on the result screen. */
  display: variant(fonts.bold, 34, 40, -1),
  title1: variant(fonts.bold, 28, 34, -0.7),
  title2: variant(fonts.bold, 22, 28, -0.4),
  title3: variant(fonts.semibold, 18, 24, -0.25),
  headline: variant(fonts.semibold, 16, 22, -0.15),
  body: variant(fonts.regular, 15, 22, -0.1),
  bodyMedium: variant(fonts.medium, 15, 22, -0.1),
  callout: variant(fonts.regular, 14, 20, -0.05),
  calloutMedium: variant(fonts.medium, 14, 20, -0.05),
  caption: variant(fonts.regular, 13, 18),
  captionMedium: variant(fonts.medium, 13, 18),
  /** Small uppercase labels for section eyebrows and metadata. */
  overline: variant(fonts.semibold, 11, 16, 0.6),
  tabLabel: variant(fonts.medium, 11, 14, 0.1),
} as const;

export type TypographyVariant = keyof typeof typography;

import { useWindowDimensions } from 'react-native';
import { breakpoints, contentWidth, spacing } from '@/theme';

/**
 * Phone-first responsive values. Use this hook instead of reading the window
 * size directly, so every screen breaks at the same widths.
 */
export function useResponsive() {
  // fontScale is the iPhone's text-size setting (1 = default "Large"). The web preview always reports 1.
  const { width, height, fontScale } = useWindowDimensions();
  const isTablet = width >= breakpoints.tablet;
  const isWide = width >= breakpoints.wide;

  return {
    width,
    height,
    fontScale,
    /**
     * Width measured in default-size text: screen width ÷ text scale (scale
     * capped at 1.4, our text limit). Text-heavy layouts should use this for
     * breakpoints, so a 393pt iPhone with larger text gets the same compact
     * layout as a narrower phone.
     */
    textWidth: width / Math.min(Math.max(fontScale, 1), 1.4),
    isTablet,
    isWide,
    isLandscape: width > height,
    /** Horizontal screen padding. */
    gutter: isTablet ? spacing.huge : spacing.xl,
    /** Max width of the main content column. */
    maxContentWidth: isWide ? contentWidth.wide : isTablet ? contentWidth.tablet : contentWidth.phone,
    /** Columns for card grids. */
    columns: isWide ? 3 : isTablet ? 2 : 1,
  };
}

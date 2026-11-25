import { Image, StyleSheet, Text, View } from 'react-native';
import { fonts, palette } from '@/theme';

/**
 * The TagScan box illustration on a transparent background. Cut out of the
 * original (`assets/images/logo.jpg`) by removing only the flat backdrop
 * connected to the image edge; the artwork itself is untouched.
 */
export const logoSource = require('../../../assets/images/logo.png');

/** Width ÷ height of the artwork (1024 × 927). */
export const LOGO_ASPECT = 1024 / 927;

interface LogoMarkProps {
  /** Height in points. Width follows the artwork's aspect ratio. */
  size?: number;
}

/** TagScan mark: the original box illustration, scaled with `contain` so it never distorts. */
export function LogoMark({ size = 40 }: LogoMarkProps) {
  return (
    <Image
      source={logoSource}
      resizeMode="contain"
      accessibilityIgnoresInvertColors
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{ width: size * LOGO_ASPECT, height: size }}
    />
  );
}

interface LogoProps extends LogoMarkProps {
  /** Show the "TagScan" wordmark next to the mark. */
  wordmark?: boolean;
  tone?: 'default' | 'inverse';
}

/** Full logo: mark plus "TagScan" wordmark, with "Tag" in navy and "Scan" in brand blue. */
export function Logo({ size = 32, tone = 'default', wordmark = true }: LogoProps) {
  const inverse = tone === 'inverse';
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="image"
      accessibilityLabel="TagScan"
    >
      <LogoMark size={size} />
      {wordmark && (
        <Text
          // A logo is artwork: it keeps its size whatever the iOS text-size setting
          allowFontScaling={false}
          style={[
            styles.word,
            {
              color: inverse ? palette.white : palette.navy900,
              fontSize: size * 0.66,
              lineHeight: size,
              letterSpacing: -size * 0.025,
            },
          ]}
        >
          Tag
          <Text style={{ color: inverse ? palette.blue300 : palette.blue600 }}>Scan</Text>
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  word: { fontFamily: fonts.bold },
});

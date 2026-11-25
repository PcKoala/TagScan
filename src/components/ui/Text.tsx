import { Text as RNText, type TextProps as RNTextProps } from 'react-native';
import { colors, typography, type ColorToken, type TypographyVariant } from '@/theme';

export interface TextProps extends RNTextProps {
  variant?: TypographyVariant;
  color?: ColorToken;
  align?: 'left' | 'center' | 'right';
  /** Tabular figures, so digits line up in prices and stats. */
  tabular?: boolean;
  uppercase?: boolean;
}

/** All app text goes through this component so type tokens apply everywhere. */
export function Text({
  variant = 'body',
  color = 'text',
  align,
  tabular,
  uppercase,
  style,
  ...rest
}: TextProps) {
  return (
    <RNText
      style={[
        typography[variant],
        { color: colors[color] },
        align && { textAlign: align },
        tabular && { fontVariant: ['tabular-nums'] },
        uppercase && { textTransform: 'uppercase' },
        style,
      ]}
      maxFontSizeMultiplier={1.4}
      {...rest}
    />
  );
}

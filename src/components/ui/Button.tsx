import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, palette, radius, shadows, spacing, type ColorToken } from '@/theme';
import { GradientFill } from './GradientFill';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'inverse';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  iconPosition?: 'leading' | 'trailing';
  fullWidth?: boolean;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

const sizes: Record<ButtonSize, { height: number; px: number; icon: number; gap: number }> = {
  sm: { height: 36, px: spacing.md, icon: 16, gap: spacing.xs + 2 },
  md: { height: 48, px: spacing.xl, icon: 18, gap: spacing.sm },
  lg: { height: 56, px: spacing.xxl, icon: 20, gap: spacing.sm },
};

const variants: Record<
  ButtonVariant,
  { bg?: string; fg: ColorToken; border?: string; shadow?: string; gradient?: boolean }
> = {
  primary: { bg: colors.primary, fg: 'textInverse', shadow: shadows.glow, gradient: true },
  secondary: { bg: colors.primarySoft, fg: 'primaryOnSoft' },
  outline: { bg: colors.surface, fg: 'text', border: colors.border, shadow: shadows.sm },
  ghost: { fg: 'primary' },
  inverse: { bg: colors.surface, fg: 'primary', shadow: shadows.md },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconPosition = 'leading',
  fullWidth,
  loading,
  disabled,
  style,
  accessibilityHint,
}: ButtonProps) {
  const s = sizes[size];
  const v = variants[variant];
  const inactive = disabled || loading;

  const iconEl = Icon ? <Icon size={s.icon} color={colors[v.fg]} strokeWidth={2.2} /> : null;

  return (
    <PressableScale
      onPress={onPress}
      disabled={inactive}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={[
        styles.base,
        {
          // minHeight (not height): with a larger iOS text size the button grows instead of clipping its label
          minHeight: s.height,
          paddingVertical: spacing.xs,
          // Full-width buttons share their row, so tighter side padding keeps labels from truncating on small phones.
          paddingHorizontal: fullWidth ? Math.min(s.px, spacing.lg) : s.px,
          borderRadius: size === 'sm' ? radius.sm : radius.md,
          backgroundColor: v.bg ?? 'transparent',
          boxShadow: inactive ? undefined : v.shadow,
        },
        v.border && { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: v.border },
        fullWidth && styles.fullWidth,
        inactive && styles.disabled,
        style,
      ]}
    >
      {v.gradient && (
        <GradientFill
          stops={[
            { offset: 0, color: palette.blue500 },
            { offset: 1, color: palette.blue700 },
          ]}
          borderRadius={size === 'sm' ? radius.sm : radius.md}
        />
      )}
      <View style={[styles.content, { gap: s.gap }]}>
        {loading ? (
          <ActivityIndicator size="small" color={colors[v.fg]} />
        ) : (
          <>
            {iconPosition === 'leading' && iconEl}
            <Text
              variant={size === 'sm' ? 'calloutMedium' : 'headline'}
              color={v.fg}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={styles.label}
            >
              {label}
            </Text>
            {iconPosition === 'trailing' && iconEl}
          </>
        )}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    // No overflow: 'hidden'. It could clip the glow shadow, and the gradient already has rounded corners (rx).
    alignSelf: 'flex-start',
  },
  fullWidth: { alignSelf: 'stretch' },
  content: { flexDirection: 'row', alignItems: 'center', maxWidth: '100%' },
  label: { flexShrink: 1 },
  disabled: { opacity: 0.5 },
});

import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, spacing } from '@/theme';
import { Text } from './Text';

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'inverse';

const tones: Record<BadgeTone, { bg: string; fg: string }> = {
  neutral: { bg: colors.surfaceSunken, fg: colors.textSecondary },
  brand: { bg: colors.primarySofter, fg: colors.primaryOnSoft },
  success: { bg: colors.successSoft, fg: colors.success },
  warning: { bg: colors.warningSoft, fg: colors.warning },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
  inverse: { bg: 'rgba(255,255,255,0.14)', fg: colors.textInverse },
};

interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  icon?: LucideIcon;
  /** Small leading dot instead of an icon (status indicators). */
  dot?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Small, non-interactive status label: condition, confidence, category, marketplace. */
export function Badge({ label, tone = 'neutral', icon: Icon, dot, style }: BadgeProps) {
  const t = tones[tone];
  return (
    <View style={[styles.base, { backgroundColor: t.bg }, style]}>
      {dot && <View style={[styles.dot, { backgroundColor: t.fg }]} />}
      {Icon && <Icon size={12} color={t.fg} strokeWidth={2.4} />}
      <Text variant="captionMedium" style={[styles.label, { color: t.fg }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    minHeight: 22,
    paddingVertical: 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.xs,
  },
  label: { fontSize: 12, lineHeight: 16 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});

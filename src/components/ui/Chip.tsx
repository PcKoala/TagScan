import type { LucideIcon } from 'lucide-react-native';
import { Check } from 'lucide-react-native';
import { StyleSheet } from 'react-native';
import { colors, radius, spacing } from '@/theme';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: LucideIcon;
  /** Shows a check mark when selected (multi-select fields). */
  showCheck?: boolean;
  size?: 'sm' | 'md';
}

/** Selectable chip for category pickers, condition options and filters. */
export function Chip({ label, selected, onPress, icon: Icon, showCheck, size = 'md' }: ChipProps) {
  const fg = selected ? colors.primaryOnSoft : colors.textSecondary;
  const LeadingIcon = selected && showCheck ? Check : Icon;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole={showCheck ? 'checkbox' : 'radio'}
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={label}
      scaleTo={0.95}
      style={[styles.base, size === 'sm' && styles.sm, selected ? styles.selected : styles.idle]}
    >
      {LeadingIcon && <LeadingIcon size={size === 'sm' ? 14 : 16} color={fg} strokeWidth={2.2} />}
      <Text variant={size === 'sm' ? 'captionMedium' : 'calloutMedium'} style={{ color: fg }}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    minHeight: 38,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.pill,
    borderWidth: 1.5,
  },
  sm: { minHeight: 30, paddingHorizontal: spacing.md },
  idle: { backgroundColor: colors.surface, borderColor: colors.border },
  selected: { backgroundColor: colors.primarySofter, borderColor: colors.primary },
});

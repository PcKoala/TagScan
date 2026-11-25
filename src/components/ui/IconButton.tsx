import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet } from 'react-native';
import { colors, radius, shadows } from '@/theme';
import { PressableScale } from './PressableScale';

interface IconButtonProps {
  icon: LucideIcon;
  onPress?: () => void;
  /** Required, because icon-only buttons need a spoken label. */
  accessibilityLabel: string;
  variant?: 'surface' | 'ghost' | 'tint';
  size?: number;
}

/** Round icon-only button for header actions (settings, back, close). */
export function IconButton({
  icon: Icon,
  onPress,
  accessibilityLabel,
  variant = 'surface',
  size = 40,
}: IconButtonProps) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      scaleTo={0.92}
      style={[
        styles.base,
        { width: size, height: size },
        variant === 'surface' && styles.surface,
        variant === 'tint' && styles.tint,
      ]}
    >
      <Icon size={size * 0.48} color={variant === 'tint' ? colors.primary : colors.text} strokeWidth={2} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  surface: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    boxShadow: shadows.sm,
  },
  tint: { backgroundColor: colors.primarySofter },
});

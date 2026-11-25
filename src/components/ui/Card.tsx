import type { ReactNode } from 'react';
import {
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type AccessibilityActionInfo,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors, radius, shadows, spacing } from '@/theme';
import { PressableScale } from './PressableScale';

export type CardVariant = 'elevated' | 'outlined' | 'tinted' | 'inverse';

export interface CardProps {
  children: ReactNode;
  variant?: CardVariant;
  padding?: keyof typeof spacing;
  /** Makes the card tappable, with press-scale feedback. */
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Extra screen-reader actions (e.g. Delete for swipe-to-delete rows). */
  accessibilityActions?: AccessibilityActionInfo[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Surface container.
 * - elevated: white with a soft shadow (default content card)
 * - outlined: white with a border, flat (dense lists)
 * - tinted: pale blue (highlights, info)
 * - inverse: deep navy (hero moments)
 */
export function Card({
  children,
  variant = 'elevated',
  padding = 'lg',
  onPress,
  accessibilityLabel,
  accessibilityActions,
  onAccessibilityAction,
  style,
}: CardProps) {
  const cardStyle = [styles.base, styles[variant], { padding: spacing[padding] }, style];

  if (onPress) {
    return (
      <PressableScale
        onPress={onPress}
        accessibilityLabel={accessibilityLabel}
        accessibilityActions={accessibilityActions}
        onAccessibilityAction={onAccessibilityAction}
        scaleTo={0.985}
        style={cardStyle}
      >
        {children}
      </PressableScale>
    );
  }
  return <View style={cardStyle}>{children}</View>;
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.lg },
  elevated: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    boxShadow: shadows.sm,
  },
  outlined: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  tinted: { backgroundColor: colors.surfaceTint, borderWidth: 1, borderColor: colors.primarySoft },
  inverse: { backgroundColor: colors.surfaceInverse, boxShadow: shadows.md },
});

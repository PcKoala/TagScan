import type { LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { colors, motion, palette, radius, shadows, spacing } from '@/theme';
import { Text } from './Text';

export interface ToastMessage {
  id: number;
  text: string;
  icon?: LucideIcon;
  /** Optional button, e.g. Undo. Makes the toast tappable (a snackbar). */
  action?: { label: string; onPress: () => void };
}

/** Small floating confirmation (e.g. "Saved to your items"). Disappears after `duration` ms. */
export function Toast({
  message,
  onHide,
  duration = 2200,
  bottomOffset = 0,
}: {
  message: ToastMessage | null;
  onHide: () => void;
  duration?: number;
  bottomOffset?: number;
}) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onHide, duration);
    return () => clearTimeout(t);
  }, [message, duration, onHide]);

  if (!message) return null;
  const Icon = message.icon;
  const action = message.action;
  return (
    <View style={[styles.wrap, { bottom: bottomOffset }]} pointerEvents={action ? 'box-none' : 'none'}>
      <Animated.View
        key={message.id}
        entering={FadeInDown.duration(motion.duration.base).reduceMotion(motion.reduceMotion)}
        exiting={FadeOutDown.duration(motion.duration.fast).reduceMotion(motion.reduceMotion)}
        style={[styles.toast, action && styles.withAction]}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
      >
        {Icon && <Icon size={18} color={colors.textInverse} strokeWidth={2.2} />}
        <Text variant="calloutMedium" color="textInverse">
          {message.text}
        </Text>
        {action && (
          <Pressable
            onPress={action.onPress}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
          >
            <Text variant="calloutMedium" uppercase style={styles.actionLabel}>
              {action.label}
            </Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: spacing.xl },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceInverse,
    boxShadow: shadows.lg,
  },
  withAction: { paddingRight: spacing.sm, paddingVertical: spacing.sm },
  action: { marginLeft: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill },
  actionPressed: { backgroundColor: 'rgba(255,255,255,0.12)' },
  // Light blue reads clearly on the navy snackbar (same pairing as the hero cards).
  actionLabel: { color: palette.blue300, letterSpacing: 0.6 },
});

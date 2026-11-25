import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsive } from '@/hooks/useResponsive';
import { colors, spacing } from '@/theme';

/** Fixed footer for a flow screen's main actions (Continue, Retake…). Handles the home-indicator inset. */
export function BottomActionBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { gutter, maxContentWidth } = useResponsive();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.lg), paddingHorizontal: gutter }]}>
      <View style={[styles.row, { maxWidth: maxContentWidth }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.md,
    boxShadow: '0px -4px 24px rgba(16, 42, 86, 0.06)',
  },
  row: { flexDirection: 'row', gap: spacing.md, width: '100%', alignSelf: 'center' },
});

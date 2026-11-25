import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useResponsive } from '@/hooks/useResponsive';
import { colors, spacing } from '@/theme';

interface ScreenProps {
  children: ReactNode;
  /** Scrollable content (default). Set false for fixed layouts such as the camera. */
  scroll?: boolean;
  /** Safe-area edges to pad. Tab screens skip the bottom edge, because the nav covers it. */
  edges?: Edge[];
  contentStyle?: StyleProp<ViewStyle>;
  background?: string;
}

/**
 * Standard screen wrapper: safe area, background, horizontal gutter, and a
 * centered max-width column so tablet layouts stay readable.
 */
export function Screen({
  children,
  scroll = true,
  edges = ['top'],
  contentStyle,
  background = colors.background,
}: ScreenProps) {
  const { gutter, maxContentWidth } = useResponsive();
  const column = [
    styles.column,
    { paddingHorizontal: gutter, maxWidth: maxContentWidth + gutter * 2 },
    contentStyle,
  ];

  return (
    <SafeAreaView edges={edges} style={[styles.root, { backgroundColor: background }]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={column}>{children}</View>
        </ScrollView>
      ) : (
        <View style={column}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: spacing.huge },
  column: { width: '100%', alignSelf: 'center', flexGrow: 1 },
});

import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { spacing } from '@/theme';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  /** Shows a back button. Defaults to router.back(). */
  back?: boolean | (() => void);
  right?: ReactNode;
}

/** In-screen header. We draw our own instead of the native header, for consistent typography on iOS 26 and Android. */
export function ScreenHeader({ title, subtitle, back, right }: ScreenHeaderProps) {
  const onBack = typeof back === 'function' ? back : () => router.back();
  return (
    <View style={styles.root}>
      {/* The action row renders only when it has content, so tab-screen titles line up with Home's header */}
      {(back || right) && (
        <View style={styles.bar}>
          {back ? <IconButton icon={ChevronLeft} onPress={onBack} accessibilityLabel="Go back" /> : null}
          <View style={styles.spacer} />
          {right}
        </View>
      )}
      <View style={styles.titles}>
        <Text variant="title1" color="textHeading" accessibilityRole="header">
          {title}
        </Text>
        {subtitle && (
          <Text variant="callout" color="textMuted">
            {subtitle}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl },
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: 40 },
  spacer: { flex: 1 },
  titles: { gap: spacing.xs },
});

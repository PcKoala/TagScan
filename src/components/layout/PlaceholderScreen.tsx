import type { LucideIcon } from 'lucide-react-native';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { spacing } from '@/theme';
import { Screen } from './Screen';
import { ScreenHeader } from './ScreenHeader';

interface PlaceholderScreenProps {
  title: string;
  subtitle?: string;
  back?: boolean;
  icon: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
  action?: ComponentProps<typeof EmptyState>['action'];
  /** Which review milestone builds this screen. */
  milestone: string;
}

/** Temporary branded placeholder for screens not built yet. Each one is replaced at its milestone. */
export function PlaceholderScreen({ milestone, title, subtitle, back, icon, emptyTitle, emptyDescription, action }: PlaceholderScreenProps) {
  return (
    <Screen edges={back ? ['top', 'bottom'] : ['top']}>
      <ScreenHeader title={title} subtitle={subtitle} back={back} />
      <View style={styles.body}>
        <EmptyState icon={icon} title={emptyTitle} description={emptyDescription} action={action} />
        <View style={styles.badge}>
          <Badge label={`Placeholder · ${milestone}`} tone="neutral" dot />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, justifyContent: 'center', paddingBottom: spacing.giant },
  badge: { flexDirection: 'row', justifyContent: 'center' },
});

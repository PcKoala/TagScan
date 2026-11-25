import { StyleSheet, View } from 'react-native';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { spacing } from '@/theme';

/** Loading placeholder with the same proportions as ScanListItem. */
export function ScanListItemSkeleton() {
  return (
    <Card padding="md">
      <View style={styles.row}>
        <Skeleton width={52} height={52} borderRadius={16} />
        <View style={styles.main}>
          <Skeleton width="60%" height={14} />
          <Skeleton width="40%" height={11} />
        </View>
        <View style={styles.trailing}>
          <Skeleton width={88} height={14} />
          <Skeleton width={44} height={11} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  main: { flex: 1, gap: spacing.sm },
  trailing: { alignItems: 'flex-end', gap: spacing.sm },
});

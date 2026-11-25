import { Info } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Reveal } from '@/components/motion/Reveal';
import { ScanListItem } from '@/components/scan/ScanListItem';
import { ScanListItemSkeleton } from '@/components/scan/ScanListItemSkeleton';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Text } from '@/components/ui/Text';
import type { ScanRecord } from '@/domain/scan';
import { useResponsive } from '@/hooks/useResponsive';
import { colors, spacing } from '@/theme';
import { EmptyScansCard } from './EmptyScansCard';

interface RecentScansProps {
  scans: ScanRecord[];
  loading: boolean;
  limit?: number;
  onSeeAll: () => void;
  onStartScan: () => void;
  onOpenScan?: (scan: ScanRecord) => void;
}

/** Latest scans on Home, with loading and empty states. Two columns only on wide screens; tablets keep full rows so specs aren't truncated. */
export function RecentScans({ scans, loading, limit = 4, onSeeAll, onStartScan, onOpenScan }: RecentScansProps) {
  const { isWide } = useResponsive();
  const visible = scans.slice(0, limit);
  const isEmpty = !loading && scans.length === 0;

  return (
    <View style={styles.root}>
      <SectionHeader
        title="Recent scans"
        subtitle={isEmpty ? undefined : 'Your latest price checks'}
        actionLabel={isEmpty ? undefined : 'See all'}
        onAction={onSeeAll}
      />

      {isEmpty ? (
        <EmptyScansCard onStart={onStartScan} />
      ) : (
        <>
          <View style={[styles.list, isWide && styles.grid]}>
            {loading
              ? [0, 1, 2].map((i) => (
                  <View key={i} style={isWide && styles.gridItem}>
                    <ScanListItemSkeleton />
                  </View>
                ))
              : visible.map((scan, i) => (
                  <Reveal key={scan.id} index={i + 3} style={isWide && styles.gridItem}>
                    <ScanListItem scan={scan} onPress={onOpenScan ? () => onOpenScan(scan) : undefined} />
                  </Reveal>
                ))}
          </View>
          {!loading && (
            <View style={styles.disclaimer}>
              <Info size={13} color={colors.textSubtle} strokeWidth={2.2} />
              <Text variant="caption" color="textMuted" style={styles.disclaimerText}>
                Prices are reference estimates, not guaranteed selling prices.
              </Text>
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md + 2 },
  list: { gap: spacing.sm + 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  gridItem: { flexGrow: 1, flexBasis: '45%' },
  disclaimer: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2, paddingHorizontal: spacing.xs },
  disclaimerText: { flex: 1 },
});

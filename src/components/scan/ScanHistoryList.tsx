import { LayoutGrid, type LucideIcon } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Reveal } from '@/components/motion/Reveal';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { SwipeToDeleteRow } from '@/components/ui/SwipeToDeleteRow';
import { Text } from '@/components/ui/Text';
import { categoryList, type CategoryId } from '@/domain/categories';
import type { ScanRecord } from '@/domain/scan';
import { useResponsive } from '@/hooks/useResponsive';
import { groupByRecency } from '@/lib/dates';
import { colors, spacing } from '@/theme';
import { categoryIcon } from './CategoryIcon';
import { HistoryListItem } from './HistoryListItem';
import { ScanListItemSkeleton } from './ScanListItemSkeleton';

type Filter = 'all' | CategoryId;

const filterIcon = (f: Filter): LucideIcon => (f === 'all' ? LayoutGrid : categoryIcon(f));

interface ScanHistoryListProps {
  scans: ScanRecord[];
  loading: boolean;
  /** Shown when there are no scans at all (before any filter). */
  emptyState: ReactNode;
  onOpenScan?: (scan: ScanRecord) => void;
  /** Enables swipe-right-to-delete on each row (History only). */
  onDeleteScan?: (scan: ScanRecord) => void;
}

/** Category filter chips plus scans grouped by date. Used by History and Saved. */
export function ScanHistoryList({ scans, loading, emptyState, onOpenScan, onDeleteScan }: ScanHistoryListProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const { gutter } = useResponsive();

  const counts = useMemo(() => {
    const c = { all: scans.length } as Record<Filter, number>;
    categoryList.forEach((cat) => (c[cat.id] = 0));
    scans.forEach((s) => (c[s.identity.categoryId] = (c[s.identity.categoryId] ?? 0) + 1));
    return c;
  }, [scans]);

  const groups = useMemo(() => {
    const filtered = filter === 'all' ? scans : scans.filter((s) => s.identity.categoryId === filter);
    return groupByRecency(filtered, (s) => s.createdAt);
  }, [scans, filter]);

  if (loading) {
    return (
      <View style={styles.list}>
        {[0, 1, 2, 3].map((i) => (
          <ScanListItemSkeleton key={i} />
        ))}
      </View>
    );
  }

  if (scans.length === 0) return <>{emptyState}</>;

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' },
    ...categoryList.map((c) => ({ id: c.id, label: c.label })),
  ];
  let revealIndex = 0;

  return (
    <View style={styles.root}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.filters, { paddingHorizontal: gutter }]}
        // Full-bleed: negative margin lets chips scroll under the screen gutter
        style={[styles.filterScroller, { marginHorizontal: -gutter }]}
        accessibilityRole="radiogroup"
      >
        {filters.map((f) => (
          <Chip
            key={f.id}
            label={`${f.label} · ${counts[f.id]}`}
            icon={filterIcon(f.id)}
            selected={filter === f.id}
            onPress={() => setFilter(f.id)}
          />
        ))}
      </ScrollView>

      {groups.length === 0 ? (
        <EmptyState
          compact
          icon={filterIcon(filter)}
          title={`No ${categoryList.find((c) => c.id === filter)?.label.toLowerCase() ?? ''} yet`}
          description="Scans in this category will show up here."
        />
      ) : (
        groups.map((group) => (
          <View key={group.title} style={styles.group}>
            <Text variant="overline" color="textMuted" uppercase style={styles.groupTitle}>
              {group.title}
            </Text>
            <View style={styles.list}>
              {group.items.map((scan) => (
                <Reveal key={`${filter}-${scan.id}`} index={revealIndex++}>
                  {onDeleteScan ? (
                    <SwipeToDeleteRow onDelete={() => onDeleteScan(scan)}>
                      <HistoryListItem
                        scan={scan}
                        onPress={onOpenScan ? () => onOpenScan(scan) : undefined}
                        onDelete={() => onDeleteScan(scan)}
                      />
                    </SwipeToDeleteRow>
                  ) : (
                    <HistoryListItem scan={scan} onPress={onOpenScan ? () => onOpenScan(scan) : undefined} />
                  )}
                </Reveal>
              ))}
            </View>
          </View>
        ))
      )}

      <Text variant="caption" color="textSubtle" align="center" style={styles.footnote}>
        Prices are reference estimates, not guaranteed selling prices.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xl },
  filterScroller: { flexGrow: 0 },
  filters: { gap: spacing.sm },
  group: { gap: spacing.sm + 2 },
  groupTitle: { paddingHorizontal: spacing.xs, color: colors.textMuted },
  list: { gap: spacing.sm + 2 },
  footnote: { marginTop: spacing.xs },
});

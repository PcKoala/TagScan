import { Bookmark } from 'lucide-react-native';
import { Image, StyleSheet, View } from 'react-native';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { getCategory } from '@/domain/categories';
import type { ScanRecord } from '@/domain/scan';
import { useResponsive } from '@/hooks/useResponsive';
import { formatDate, formatRupiah } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';
import { CategoryTile, categoryIcon } from './CategoryIcon';

const THUMB = 64;

/**
 * Detailed scan row for History and Saved: photo (or category placeholder),
 * name, category, specs, scan date and estimated price.
 */
export function HistoryListItem({
  scan,
  onPress,
  onDelete,
}: {
  scan: ScanRecord;
  onPress?: () => void;
  /** Adds a Delete action for screen readers (sighted users swipe the row). */
  onDelete?: () => void;
}) {
  const category = getCategory(scan.identity.categoryId);
  const specs = category.summarize(scan.identity.specs);
  const photo = scan.photos[0]?.uri;
  const estimate = scan.result?.estimate;
  // Same rule as ScanListItem: price moves under the details when text space is tight
  const { textWidth } = useResponsive();
  const stacked = textWidth < 360;

  return (
    <Card
      padding="md"
      onPress={onPress}
      accessibilityActions={onDelete ? [{ name: 'delete', label: 'Delete' }] : undefined}
      onAccessibilityAction={
        onDelete
          ? (e) => {
              if (e.nativeEvent.actionName === 'delete') onDelete();
            }
          : undefined
      }
      accessibilityLabel={`${scan.identity.name}, ${category.label}, scanned ${formatDate(scan.createdAt)}, estimate ${
        estimate ? formatRupiah(estimate) : 'unavailable'
      }`}
    >
      <View style={styles.row}>
        {photo ? (
          <Image source={{ uri: photo }} style={styles.photo} />
        ) : (
          <CategoryTile identity={scan.identity} size={THUMB} />
        )}

        <View style={styles.main}>
          <View style={styles.titleRow}>
            <Text variant="headline" color="textHeading" numberOfLines={1} style={styles.shrink}>
              {scan.identity.name}
            </Text>
            {scan.saved && <Bookmark size={14} color={colors.primary} fill={colors.primary} />}
          </View>
          {specs ? (
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              {specs}
            </Text>
          ) : null}
          <View style={styles.metaRow}>
            <Badge
              label={category.label}
              tone="brand"
              icon={categoryIcon(scan.identity.categoryId)}
              style={styles.centerSelf}
            />
            <Text variant="caption" color="textSubtle" numberOfLines={1} style={styles.shrink}>
              {formatDate(scan.createdAt)}
            </Text>
          </View>
          {stacked && (
            <Text variant="headline" color="textHeading" tabular style={styles.stackedPrice}>
              {estimate ? formatRupiah(estimate) : '—'}
            </Text>
          )}
        </View>

        {!stacked && (
          <View style={styles.price}>
            <Text variant="caption" color="textMuted">
              Estimate
            </Text>
            <Text variant="headline" color="textHeading" tabular numberOfLines={1}>
              {estimate ? formatRupiah(estimate) : '—'}
            </Text>
          </View>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  photo: { width: THUMB, height: THUMB, borderRadius: radius.md, backgroundColor: colors.surfaceSunken },
  main: { flex: 1, minWidth: 0, gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  shrink: { flexShrink: 1 },
  centerSelf: { alignSelf: 'center' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 3 },
  price: { alignItems: 'flex-end', gap: 1, alignSelf: 'flex-start', paddingTop: 2, flexShrink: 0 },
  stackedPrice: { marginTop: 4 },
});

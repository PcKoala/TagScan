import { Bookmark } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { conditionLabel, getCategory } from '@/domain/categories';
import type { ScanRecord } from '@/domain/scan';
import { useResponsive } from '@/hooks/useResponsive';
import { formatRelative, formatRupiah } from '@/lib/format';
import { colors, spacing } from '@/theme';
import { CategoryTile } from './CategoryIcon';

const THUMB = 48;

interface ScanListItemProps {
  scan: ScanRecord;
  onPress?: () => void;
}

/** One past scan: thumbnail, name, specs, condition, estimate and time. Used on Home and History. */
export function ScanListItem({ scan, onPress }: ScanListItemProps) {
  const category = getCategory(scan.identity.categoryId);
  const specs = category.summarize(scan.identity.specs);
  const condition = conditionLabel(scan.condition.overallCondition);
  const estimate = scan.result?.estimate;
  // When text space is tight (narrow phone or larger iOS text), the price moves under the name
  // instead of squeezing it to a few letters.
  const { textWidth } = useResponsive();
  const stacked = textWidth < 360;
  const priceText = estimate ? formatRupiah(estimate) : '—';

  return (
    <Card
      onPress={onPress}
      padding="md"
      accessibilityLabel={`${scan.identity.name}, ${estimate ? formatRupiah(estimate) : 'no estimate'}`}
    >
      <View style={styles.row}>
        {/* The saved marker sits on the thumbnail so it never takes width from the name */}
        <View>
          <CategoryTile identity={scan.identity} size={THUMB} />
          {scan.saved && (
            <View style={styles.savedMark} accessibilityLabel="Saved">
              <Bookmark size={11} color={colors.textInverse} fill={colors.textInverse} strokeWidth={2} />
            </View>
          )}
        </View>
        <View style={styles.main}>
          <Text variant="headline" color="textHeading" numberOfLines={1} style={styles.name}>
            {scan.identity.name}
          </Text>
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {[specs, condition].filter(Boolean).join(' · ')}
          </Text>
          {stacked && (
            <View style={styles.stackedPrice}>
              <Text variant="headline" color="textHeading" tabular style={styles.price}>
                {priceText}
              </Text>
              <Text variant="caption" color="textSubtle" numberOfLines={1} style={styles.shrink}>
                {formatRelative(scan.createdAt)}
              </Text>
            </View>
          )}
        </View>
        {!stacked && (
          <View style={styles.trailing}>
            <Text variant="headline" color="textHeading" tabular numberOfLines={1} style={styles.price}>
              {priceText}
            </Text>
            <Text variant="caption" color="textSubtle">
              {formatRelative(scan.createdAt)}
            </Text>
          </View>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  main: { flex: 1, minWidth: 0, gap: 2 },
  // 15pt keeps name and price comfortable side by side on 375pt-wide iPhones
  name: { fontSize: 15, lineHeight: 20 },
  price: { fontSize: 15, lineHeight: 20 },
  trailing: { alignItems: 'flex-end', gap: 2, flexShrink: 0 },
  stackedPrice: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: spacing.sm, marginTop: 2 },
  shrink: { flexShrink: 1 },
  savedMark: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 21,
    height: 21,
    borderRadius: 11,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

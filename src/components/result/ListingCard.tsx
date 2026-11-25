import { ExternalLink } from 'lucide-react-native';
import { Image, StyleSheet, View } from 'react-native';
import { CategoryTile } from '@/components/scan/CategoryIcon';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import type { ComparableListing, ProductIdentity } from '@/domain/scan';
import { formatRupiah } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';
import { marketplaceLabel } from './marketplace';

interface ListingCardProps {
  listing: ComparableListing;
  identity: Pick<ProductIdentity, 'categoryId' | 'productType'>;
  onView: () => void;
}

/** One comparable listing: image, name, price, new/used, marketplace and a View listing action. */
export function ListingCard({ listing, identity, onView }: ListingCardProps) {
  const isNew = listing.itemCondition === 'new';
  return (
    <Card padding="md">
      <View style={styles.row}>
        <View>
          {listing.imageUrl ? (
            <Image source={{ uri: listing.imageUrl }} style={styles.image} />
          ) : (
            <CategoryTile identity={identity} size={72} />
          )}
          {listing.simulated && (
            <View style={styles.demoTag}>
              <Text variant="overline" style={styles.demoText}>
                DEMO
              </Text>
            </View>
          )}
        </View>

        <View style={styles.main}>
          <Text variant="calloutMedium" color="textHeading" numberOfLines={2}>
            {listing.title}
          </Text>
          <Text variant="headline" color="textHeading" tabular>
            {formatRupiah(listing.price)}
          </Text>
          <View style={styles.meta}>
            <Badge label={isNew ? 'New' : 'Used'} tone={isNew ? 'success' : 'neutral'} />
            <Text variant="caption" color="textMuted" numberOfLines={1} style={styles.shrink}>
              {marketplaceLabel(listing.marketplace)}
              {listing.location ? ` · ${listing.location}` : ''}
            </Text>
          </View>
        </View>
      </View>
      <Button
        label="View listing"
        size="sm"
        variant="outline"
        icon={ExternalLink}
        iconPosition="trailing"
        onPress={onView}
        fullWidth
        style={styles.view}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  image: { width: 72, height: 72, borderRadius: radius.md, backgroundColor: colors.surfaceSunken },
  demoTag: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    paddingHorizontal: 5,
    borderRadius: 4,
    backgroundColor: 'rgba(16, 42, 86, 0.75)',
  },
  demoText: { color: colors.textInverse, fontSize: 9, lineHeight: 14 },
  main: { flex: 1, gap: 3 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 2 },
  shrink: { flexShrink: 1 },
  view: { marginTop: spacing.md },
});

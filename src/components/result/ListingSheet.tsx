import { ExternalLink, FlaskConical, MapPin, X } from 'lucide-react-native';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CategoryTile } from '@/components/scan/CategoryIcon';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import type { ComparableListing, ProductIdentity } from '@/domain/scan';
import { formatDate, formatRupiah } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';
import { marketplaceLabel } from './marketplace';

interface ListingSheetProps {
  listing: ComparableListing | null;
  identity: Pick<ProductIdentity, 'categoryId' | 'productType'>;
  onClose: () => void;
}

/**
 * Bottom sheet behind "View listing". A real listing (with a URL) can open on
 * the marketplace. A simulated listing explains that no marketplace page
 * exists. We never invent URLs.
 */
export function ListingSheet({ listing, identity, onClose }: ListingSheetProps) {
  const insets = useSafeAreaInsets();
  const isReal = !!listing?.url && !listing.simulated;

  return (
    <Modal visible={!!listing} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close listing details" />
      {listing && (
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.sm }]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text variant="title3" color="textHeading">
              Listing details
            </Text>
            <IconButton icon={X} variant="ghost" accessibilityLabel="Close" onPress={onClose} />
          </View>

          <View style={styles.product}>
            <CategoryTile identity={identity} size={64} />
            <View style={styles.productText}>
              <Text variant="bodyMedium" color="textHeading" numberOfLines={3}>
                {listing.title}
              </Text>
              <Text variant="title3" color="textHeading" tabular>
                {formatRupiah(listing.price)}
              </Text>
            </View>
          </View>

          <View style={styles.badges}>
            <Badge label={listing.itemCondition === 'new' ? 'New' : 'Used'} tone={listing.itemCondition === 'new' ? 'success' : 'neutral'} />
            <Badge label={marketplaceLabel(listing.marketplace)} tone="brand" />
            {listing.location && <Badge label={listing.location} icon={MapPin} />}
          </View>
          <Text variant="caption" color="textMuted">
            Reference date {formatDate(listing.seenAt)}
          </Text>

          {isReal ? (
            <Button
              label={`Open on ${marketplaceLabel(listing.marketplace)}`}
              icon={ExternalLink}
              iconPosition="trailing"
              size="lg"
              fullWidth
              onPress={() => Linking.openURL(listing.url!)}
            />
          ) : (
            <View style={styles.demo}>
              <FlaskConical size={18} color={colors.primaryOnSoft} />
              <View style={styles.demoText}>
                <Text variant="calloutMedium" color="primaryOnSoft">
                  Demo listing: no marketplace page
                </Text>
                <Text variant="caption" color="textSecondary">
                  This listing was generated from TagScan&apos;s demo dataset to show how comparisons will work. It
                  doesn&apos;t exist on {marketplaceLabel(listing.marketplace)}, so there&apos;s nothing to open. Live listings
                  arrive with marketplace integration.
                </Text>
              </View>
            </View>
          )}
          <Button label="Close" variant="secondary" size="lg" fullWidth onPress={onClose} />
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    gap: spacing.lg,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  product: { flexDirection: 'row', gap: spacing.lg, alignItems: 'center' },
  productText: { flex: 1, gap: spacing.xs },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  demo: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceTint,
    borderWidth: 1,
    borderColor: colors.primarySoft,
  },
  demoText: { flex: 1, gap: spacing.xs },
});

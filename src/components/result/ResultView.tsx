import { router } from 'expo-router';
import { Bookmark, BookmarkCheck, Check, Database, FlaskConical, Info } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { BottomActionBar } from '@/components/layout/BottomActionBar';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Reveal } from '@/components/motion/Reveal';
import { CategoryTile, categoryIcon } from '@/components/scan/CategoryIcon';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { Toast, type ToastMessage } from '@/components/ui/Toast';
import { scanRepository } from '@/data/scanRepository';
import { getCategory } from '@/domain/categories';
import type { ComparableListing } from '@/domain/scan';
import { useScan } from '@/hooks/useScans';
import { formatDate } from '@/lib/format';
import { colors, radius, spacing } from '@/theme';
import { ConditionCard } from './ConditionCard';
import { ListingCard } from './ListingCard';
import { ListingSheet } from './ListingSheet';
import { PriceSummaryCard } from './PriceSummaryCard';

interface ResultViewProps {
  id: string;
  /** 'flow': end of a new scan (Done closes the flow). 'view': opened from History, Saved or Home. */
  mode: 'flow' | 'view';
  onDone?: () => void;
}

const confidenceLabel = { high: 'High confidence', medium: 'Medium confidence', low: 'Low confidence' } as const;
const confidenceTone = { high: 'success', medium: 'warning', low: 'danger' } as const;

/**
 * Result ("Price found!"): sections A–E from the brief, using the shared ScanRecord:
 * estimated value, product info, condition, marketplace comparison and data transparency.
 */
export function ResultView({ id, mode, onDone }: ResultViewProps) {
  const { scan, loading } = useScan(id);
  const [openListing, setOpenListing] = useState<ComparableListing | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [saving, setSaving] = useState(false);
  const hideToast = useCallback(() => setToast(null), []);

  if (loading) {
    return (
      <Screen edges={['top', 'bottom']}>
        <ScreenHeader title="Price found!" back />
        <View style={styles.sections}>
          <Skeleton height={220} borderRadius={radius.xl} />
          <Skeleton height={96} borderRadius={radius.lg} />
          <Skeleton height={180} borderRadius={radius.lg} />
        </View>
      </Screen>
    );
  }

  if (!scan || !scan.result) {
    return (
      <Screen edges={['top', 'bottom']}>
        <ScreenHeader title="Result" back />
        <EmptyState icon={Info} title="Result not found" description="This scan may have been removed." />
      </Screen>
    );
  }

  const { result, identity } = scan;
  const category = getCategory(identity.categoryId);
  const photo = scan.photos[0]?.uri;
  const usedCount = result.listings.filter((l) => l.itemCondition !== 'new').length;

  const toggleSave = async () => {
    setSaving(true);
    const outcome = await scanRepository.setSaved(scan.id, !scan.saved);
    setSaving(false);
    setToast({
      id: Date.now(),
      icon: outcome === 'unsaved' ? Bookmark : BookmarkCheck,
      text:
        outcome === 'saved'
          ? 'Saved to your items'
          : outcome === 'already-saved'
            ? 'This item is already in Saved'
            : 'Removed from Saved',
    });
  };

  return (
    <View style={styles.root}>
      <Screen edges={['top']}>
        <ScreenHeader
          title="Price found!"
          subtitle={result.simulated ? 'Estimate based on simulated demo data' : 'Based on comparable listings'}
          back
        />

        <View style={styles.sections}>
          {/* A. Estimated market value */}
          <Reveal index={0}>
            <PriceSummaryCard result={result} />
          </Reveal>

          {/* B. Product info */}
          <Reveal index={1}>
            <Card padding="md">
              <View style={styles.product}>
                {photo ? (
                  <Image source={{ uri: photo }} style={styles.photo} accessibilityLabel="Your item photo" />
                ) : (
                  <CategoryTile identity={identity} size={72} />
                )}
                <View style={styles.productText}>
                  <Text variant="headline" color="textHeading" numberOfLines={2}>
                    {identity.name}
                  </Text>
                  {result.reference && (
                    <Text variant="caption" color="textMuted" numberOfLines={1}>
                      Compared with: {result.reference}
                    </Text>
                  )}
                  <View style={styles.badges}>
                    <Badge
                      label={category.label}
                      tone="brand"
                      icon={categoryIcon(identity.categoryId)}
                    />
                    {scan.submission?.year ? <Badge label={String(scan.submission.year)} /> : null}
                    {scan.submission?.model ? <Badge label={scan.submission.model} /> : null}
                    <Badge label={confidenceLabel[result.confidence]} tone={confidenceTone[result.confidence]} dot />
                    {result.match === 'similar' ? <Badge label="Similar variants" tone="warning" /> : null}
                  </View>
                </View>
              </View>
            </Card>
          </Reveal>

          {result.dataQuality.uncertain && (
            <Card variant="tinted" padding="md">
              <View style={styles.notice}>
                <Info size={18} color={colors.warning} />
                <Text variant="callout" color="textSecondary" style={styles.flex}>
                  {result.match === 'similar'
                    ? 'Based on similar variants of this model, because exact matches were too few. Storage, RAM, year or iBox/ex-inter may differ: check each listing title.'
                    : 'Limited reference data for this item. Treat this estimate as a rough guide.'}
                </Text>
              </View>
            </Card>
          )}

          {/* C. Condition */}
          <Reveal index={2}>
            <ConditionCard scan={scan} />
          </Reveal>

          {/* D. Marketplace comparison */}
          <View style={styles.section}>
            <SectionHeader
              title="Marketplace comparison"
              subtitle={`${usedCount} used listing${usedCount === 1 ? '' : 's'}${
                result.listings.length > usedCount ? ' + new for reference' : ''
              }`}
            />
            {result.simulated && (
              <View style={styles.simRow}>
                <Badge label="Simulated listings" tone="warning" icon={FlaskConical} />
                <Text variant="caption" color="textMuted" style={styles.flex}>
                  Examples for the demo, not real Tokopedia listings.
                </Text>
              </View>
            )}
            {result.listings.length === 0 ? (
              <Card>
                <EmptyState
                  compact
                  icon={Database}
                  title="No listings stored"
                  description="This demo scan only kept its price summary."
                />
              </Card>
            ) : (
              result.listings.map((l, i) => (
                <Reveal key={l.id} index={3 + i}>
                  <ListingCard listing={l} identity={identity} onView={() => setOpenListing(l)} />
                </Reveal>
              ))
            )}
          </View>

          {/* E. Data transparency */}
          <Card variant="outlined">
            <View style={styles.transparency}>
              <Text variant="headline" color="textHeading">
                About this data
              </Text>
              {result.sources.map((s) => (
                <View key={s.label} style={styles.sourceRow}>
                  <Check size={14} color={colors.primary} strokeWidth={2.6} />
                  <Text variant="callout" color="textSecondary" style={styles.flex}>
                    {s.label}
                  </Text>
                  <Text variant="caption" color="textMuted" tabular>
                    {s.listingsUsed} used
                  </Text>
                </View>
              ))}
              <Text variant="caption" color="textMuted">
                Generated {formatDate(result.retrievedAt)}
              </Text>
              {result.dataQuality.notes.map((n) => (
                <Text key={n} variant="caption" color="textMuted">
                  • {n}
                </Text>
              ))}
            </View>
          </Card>
        </View>
      </Screen>

      <BottomActionBar>
        <Button
          label={scan.saved ? 'Saved' : 'Save'}
          icon={scan.saved ? BookmarkCheck : Bookmark}
          variant={scan.saved ? 'secondary' : 'outline'}
          size="lg"
          fullWidth
          loading={saving}
          onPress={toggleSave}
          style={styles.flex}
          accessibilityHint={scan.saved ? 'Removes this item from Saved' : 'Adds this item to your Saved items'}
        />
        {mode === 'flow' && (
          <Button label="Done" icon={Check} size="lg" fullWidth onPress={onDone} style={styles.flex} />
        )}
      </BottomActionBar>

      <Toast message={toast} onHide={hideToast} bottomOffset={120} />
      <ListingSheet listing={openListing} identity={identity} onClose={() => setOpenListing(null)} />
    </View>
  );
}

/** Opens a stored result from History, Saved or Home. */
export const openResult = (id: string) => router.push({ pathname: '/result/[id]', params: { id } });

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  sections: { gap: spacing.xl },
  section: { gap: spacing.md },
  product: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  photo: { width: 72, height: 72, borderRadius: radius.md, backgroundColor: colors.surfaceSunken },
  productText: { flex: 1, gap: spacing.xs },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs + 2, marginTop: 2 },
  notice: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  simRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  transparency: { gap: spacing.sm },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});

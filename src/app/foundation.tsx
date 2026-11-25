/**
 * FOUNDATION PREVIEW (Step 1, kept for reference)
 *
 * The Step 1 screen that showed the design system in TagScan context. The
 * Dashboard replaced it as Home in Step 2. It's still reachable at
 * `/foundation` for design reviews. Nothing in the app links to it.
 */
import { router } from 'expo-router';
import { Bike, Camera, CircleCheck, History, ImageUp, Settings, ShieldAlert, Smartphone, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Logo, LogoMark } from '@/components/brand/Logo';
import { Screen } from '@/components/layout/Screen';
import { InfinityLoader } from '@/components/motion/InfinityLoader';
import { ScanListItem } from '@/components/scan/ScanListItem';
import {
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  GradientFill,
  IconButton,
  Input,
  SectionHeader,
  Skeleton,
  Text,
} from '@/components/ui';
import { categoryList, type CategoryId } from '@/domain/categories';
import { useResponsive } from '@/hooks/useResponsive';
import { useScans } from '@/hooks/useScans';
import { palette, radius, spacing } from '@/theme';

export default function FoundationPreview() {
  const { scans, loading } = useScans();
  const { isTablet } = useResponsive();
  const [category, setCategory] = useState<CategoryId>('vehicles');
  const [accessories, setAccessories] = useState<string[]>(['stnk', 'bpkb']);

  const toggle = (v: string) =>
    setAccessories((cur) => (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]));

  return (
    <Screen edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <Logo size={36} />
        <IconButton icon={Settings} accessibilityLabel="Profile and settings" onPress={() => router.push('/profile')} />
      </View>

      <View style={styles.previewNote}>
        <Badge label="Step 1 · Foundation preview" tone="brand" icon={Sparkles} />
        <Text variant="caption" color="textMuted">
          Components in TagScan context. Reference screen, not part of the app flow.
        </Text>
      </View>

      {/* Hero card: inverse surface, gradient, primary + inverse buttons */}
      <View style={styles.heroShadow}>
      <View style={styles.hero}>
        <GradientFill
          borderRadius={radius.xl}
          from={{ x: 0, y: 0 }}
          to={{ x: 1, y: 1 }}
          stops={[
            { offset: 0, color: palette.navy900 },
            { offset: 0.65, color: palette.navy800 },
            { offset: 1, color: palette.blue700 },
          ]}
        />
        <View style={styles.heroMark}>
          <LogoMark size={110} />
        </View>
        <Text variant="overline" style={{ color: palette.blue300 }} uppercase>
          Scan. Compare. Know.
        </Text>
        <Text variant="title2" color="textInverse" style={styles.heroTitle}>
          {"What's your item worth secondhand?"}
        </Text>
        <Text variant="callout" style={{ color: palette.blue200 }}>
          Snap a photo. TagScan compares it with real listings on Shopee, Tokopedia and more.
        </Text>
        <View style={[styles.heroActions, isTablet && styles.heroActionsTablet]}>
          <Button label="Take photo" icon={Camera} size="lg" onPress={() => router.push('/scan')} style={styles.flex} fullWidth />
          <Button label="Upload" icon={ImageUp} size="lg" variant="inverse" onPress={() => router.push('/scan')} style={styles.flex} fullWidth />
        </View>
      </View>
      </View>

      {/* Scan rows with real mock data */}
      <View style={styles.section}>
        <SectionHeader title="Recent scans" actionLabel="See all" onAction={() => router.push('/history')} />
        <View style={styles.list}>
          {loading
            ? [0, 1].map((i) => <SkeletonRow key={i} />)
            : scans.slice(0, 2).map((s) => <ScanListItem key={s.id} scan={s} />)}
        </View>
        <Text variant="caption" color="textSubtle">
          Loading state:
        </Text>
        <SkeletonRow />
      </View>

      {/* Condition form fragment */}
      <View style={styles.section}>
        <SectionHeader title="Condition form" subtitle="Chips, inputs and the AI pre-fill tag" />
        <Card>
          <View style={styles.formGap}>
            <View style={styles.chips}>
              {categoryList.map((c) => (
                <Chip
                  key={c.id}
                  label={c.label}
                  icon={c.id === 'electronics' ? Smartphone : Bike}
                  selected={category === c.id}
                  onPress={() => setCategory(c.id)}
                />
              ))}
            </View>
            <Input label="Model" aiFilled defaultValue={category === 'vehicles' ? 'Vario 125 CBS ISS' : 'iPhone 13'} />
            <View style={styles.twoCol}>
              <View style={styles.flex}>
                <Input
                  label={category === 'vehicles' ? 'Year' : 'Storage'}
                  defaultValue={category === 'vehicles' ? '2021' : '128 GB'}
                  keyboardType={category === 'vehicles' ? 'number-pad' : 'default'}
                />
              </View>
              <View style={styles.flex}>
                {category === 'vehicles' ? (
                  <Input label="Mileage" suffix="km" placeholder="18.400" keyboardType="number-pad" />
                ) : (
                  <Input label="Battery health" suffix="%" placeholder="86" keyboardType="number-pad" helper="Settings → Battery" />
                )}
              </View>
            </View>
            <View style={styles.formGapSm}>
              <Text variant="captionMedium" color="textSecondary">
                Documents
              </Text>
              <View style={styles.chips}>
                {[
                  ['stnk', 'STNK'],
                  ['bpkb', 'BPKB'],
                  ['tax_paid', 'Tax paid'],
                  ['service_book', 'Service book'],
                ].map(([v, l]) => (
                  <Chip key={v} label={l} size="sm" showCheck selected={accessories.includes(v)} onPress={() => toggle(v)} />
                ))}
              </View>
            </View>
            <Input label="Mileage (error state)" suffix="km" defaultValue="-200" error="Enter a mileage of 0 km or more" />
            <Button label="Confirm details" fullWidth size="lg" />
          </View>
        </Card>
      </View>

      {/* Badges and button variants */}
      <View style={styles.section}>
        <SectionHeader title="Status & actions" />
        <Card>
          <View style={styles.formGap}>
            <View style={styles.chips}>
              <Badge label="High confidence" tone="success" icon={CircleCheck} />
              <Badge label="Limited data" tone="warning" icon={ShieldAlert} />
              <Badge label="Tokopedia" tone="brand" />
              <Badge label="Used · Excellent" tone="neutral" dot />
            </View>
            <Card variant="tinted" padding="md">
              <Text variant="caption" color="primaryOnSoft">
                Price reference only, not a guaranteed selling price. Based on comparable listings retrieved 25 Nov 2026.
              </Text>
            </Card>
            <View style={styles.chips}>
              <Button label="Primary" size="sm" />
              <Button label="Secondary" size="sm" variant="secondary" />
              <Button label="Outline" size="sm" variant="outline" />
              <Button label="Ghost" size="sm" variant="ghost" />
              <Button label="Loading" size="sm" loading />
            </View>
          </View>
        </Card>
      </View>

      {/* Empty state */}
      <View style={styles.section}>
        <SectionHeader title="Empty state" subtitle="Shown when there's no history yet" />
        <Card>
          <EmptyState
            compact
            icon={History}
            title="No scans yet"
            description="Scan your first item to see its secondhand market value."
            action={{ label: 'Start new scan', icon: Camera, onPress: () => router.push('/scan') }}
          />
        </Card>
      </View>

      {/* Signature loader */}
      <View style={styles.section}>
        <SectionHeader title="Infinity scan loader" subtitle="Used on the Scanning screen" />
        <Card>
          <View style={styles.loaderBox}>
            <InfinityLoader width={240} />
          </View>
        </Card>
      </View>

      {/* Palette strip */}
      <View style={styles.section}>
        <SectionHeader title="Blue scale" />
        <View style={styles.swatches}>
          {[palette.blue50, palette.blue100, palette.blue200, palette.blue400, palette.blue600, palette.blue700, palette.navy800, palette.navy900].map(
            (c) => (
              <View key={c} style={[styles.swatch, { backgroundColor: c }]} />
            ),
          )}
        </View>
      </View>
    </Screen>
  );
}

function SkeletonRow() {
  return (
    <Card padding="md">
      <View style={styles.skeletonRow}>
        <Skeleton width={52} height={52} borderRadius={16} />
        <View style={[styles.flex, styles.formGapSm]}>
          <Skeleton width="55%" height={14} />
          <Skeleton width="35%" height={11} />
        </View>
        <Skeleton width={84} height={14} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  previewNote: { gap: spacing.xs + 2, marginBottom: spacing.lg },
  // The shadow sits on an outer wrapper, so overflow: 'hidden' on the inner card can't clip it.
  heroShadow: { borderRadius: radius.xl, boxShadow: '0px 12px 32px rgba(16, 42, 86, 0.22)' },
  hero: { borderRadius: radius.xl, padding: spacing.xxl, gap: spacing.sm, overflow: 'hidden' },
  heroMark: { position: 'absolute', right: -18, top: -14, opacity: 0.12 },
  heroTitle: { maxWidth: 300 },
  heroActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  heroActionsTablet: { maxWidth: 420 },
  section: { marginTop: spacing.xxxl, gap: spacing.md },
  list: { gap: spacing.sm + 2 },
  formGap: { gap: spacing.lg },
  formGapSm: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  twoCol: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  skeletonRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  swatches: { flexDirection: 'row', borderRadius: radius.md, overflow: 'hidden', height: 44 },
  swatch: { flex: 1 },
  loaderBox: { alignItems: 'center', paddingVertical: spacing.lg },
});

import { Camera, ClipboardList, ScanSearch, TrendingUp, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Text } from '@/components/ui/Text';
import { colors, radius, spacing } from '@/theme';

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Camera, title: 'Snap', body: 'Photograph your phone, laptop, motorbike or car.' },
  { icon: ClipboardList, title: 'Describe', body: 'Confirm the details and add its condition.' },
  { icon: TrendingUp, title: 'Compare', body: 'Get a price range from similar listings.' },
];

/** Shown on Home before the first scan: a friendly prompt plus a 3-step "how it works". */
export function EmptyScansCard({ onStart }: { onStart: () => void }) {
  return (
    <Card padding="none" style={styles.card}>
      <EmptyState
        compact
        icon={ScanSearch}
        title="No scans yet"
        description="Scan your first item to see what it's worth on the secondhand market."
        action={{ label: 'Start your first scan', icon: Camera, onPress: onStart }}
      />
      <View style={styles.steps}>
        <Text variant="overline" color="textMuted" uppercase>
          How it works
        </Text>
        {STEPS.map(({ icon: Icon, title, body }, i) => (
          <View key={title} style={styles.step}>
            <View style={styles.stepIcon}>
              <Icon size={16} color={colors.primary} strokeWidth={2.2} />
            </View>
            <View style={styles.stepText}>
              <Text variant="calloutMedium" color="textHeading">
                {`${i + 1}. ${title}`}
              </Text>
              <Text variant="caption" color="textMuted">
                {body}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  steps: {
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.surfaceTint,
    borderTopWidth: 1,
    borderTopColor: colors.primarySoft,
  },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { flex: 1, gap: 1 },
});

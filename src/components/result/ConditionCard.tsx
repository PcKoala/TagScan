import { ClipboardCheck } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { conditionLabel } from '@/domain/categories';
import type { ScanRecord } from '@/domain/scan';
import { colors, radius, spacing } from '@/theme';

const gradeTone: Record<string, BadgeTone> = {
  Excellent: 'success',
  Good: 'brand',
  Fair: 'warning',
  'Needs repair': 'danger',
};

const pct = (impact: number) => `${impact > 0 ? '+' : '−'}${Math.abs(Math.round(impact * 100))}%`;

/**
 * Item Condition: the user's own description and defects, the rule-based
 * grade, and how each factor moves the price. It says plainly that this is
 * not an AI assessment.
 */
export function ConditionCard({ scan }: { scan: ScanRecord }) {
  const summary = scan.result?.conditionSummary;
  const grade = summary?.grade ?? conditionLabel(scan.condition.overallCondition);
  const description = scan.submission?.description;
  const defects = scan.submission?.defects ?? (typeof scan.condition.defects === 'string' ? scan.condition.defects : undefined);

  return (
    <Card>
      <View style={styles.root}>
        <View style={styles.header}>
          <View style={styles.headerIcon}>
            <ClipboardCheck size={18} color={colors.primary} />
          </View>
          <Text variant="headline" color="textHeading" style={styles.flex}>
            Item condition
          </Text>
          <Badge label={grade} tone={gradeTone[grade] ?? 'neutral'} dot style={styles.centerSelf} />
        </View>

        {description && (
          <View style={styles.quote}>
            <Text variant="overline" color="textMuted" uppercase>
              Your description
            </Text>
            <Text variant="callout" color="text">
              {description}
            </Text>
          </View>
        )}
        {defects && (
          <View style={styles.quote}>
            <Text variant="overline" color="textMuted" uppercase>
              Minus / defects
            </Text>
            <Text variant="callout" color="text">
              {defects}
            </Text>
          </View>
        )}

        {summary && (
          <View style={styles.factors}>
            {summary.factors.map((f) => (
              <View key={f.label} style={styles.factor}>
                <Text variant="callout" color="text" style={styles.flex}>
                  {f.label}
                </Text>
                <Text variant="calloutMedium" color={f.impact >= 0 ? 'success' : 'danger'} tabular>
                  {pct(f.impact)}
                </Text>
              </View>
            ))}
            <View style={[styles.factor, styles.total]}>
              <Text variant="calloutMedium" color="textHeading" style={styles.flex}>
                Effect on price
              </Text>
              <Text variant="calloutMedium" color="textHeading" tabular>
                {pct(summary.multiplier - 1)}
              </Text>
            </View>
          </View>
        )}

        <Text variant="caption" color="textMuted">
          {summary?.explanation ?? 'Condition as recorded for this demo scan.'} This summary is based on keywords in your
          own description. It is not an AI or expert inspection.
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySofter,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  centerSelf: { alignSelf: 'center' },
  quote: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSunken,
  },
  factors: { gap: spacing.sm },
  factor: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  total: { borderTopWidth: 1, borderTopColor: colors.borderSubtle, paddingTop: spacing.sm },
});

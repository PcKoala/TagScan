import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { Text } from '@/components/ui/Text';
import { colors, radius, spacing } from '@/theme';

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: number;
  caption: string;
  loading?: boolean;
  onPress?: () => void;
}

/** Dashboard summary tile: icon, big number, label and a short caption. */
export function StatCard({ icon: Icon, label, value, caption, loading, onPress }: StatCardProps) {
  return (
    <Card onPress={onPress} accessibilityLabel={`${label}: ${value}. ${caption}`} style={styles.card}>
      <View style={styles.top}>
        <View style={styles.iconTile}>
          <Icon size={18} color={colors.primary} strokeWidth={2.2} />
        </View>
        {onPress && <ChevronRight size={18} color={colors.textSubtle} strokeWidth={2} />}
      </View>
      <View style={styles.body}>
        {loading ? (
          <Skeleton width={44} height={30} borderRadius={radius.xs} />
        ) : (
          <Text variant="title1" color="textHeading" tabular>
            {value}
          </Text>
        )}
        <Text variant="calloutMedium" color="text">
          {label}
        </Text>
        <Text variant="caption" color="textMuted" numberOfLines={2}>
          {caption}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySofter,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { gap: 2 },
});

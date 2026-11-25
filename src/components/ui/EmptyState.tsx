import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, palette, spacing } from '@/theme';
import { Button, type ButtonProps } from './Button';
import { Text } from './Text';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: Pick<ButtonProps, 'label' | 'onPress' | 'icon' | 'variant'>;
  compact?: boolean;
}

/**
 * Friendly empty state. The icon sits inside TagScan's scanning-frame corners
 * (the logo motif), so even empty screens look branded.
 */
export function EmptyState({ icon: Icon, title, description, action, compact }: EmptyStateProps) {
  const frame = compact ? 72 : 96;
  return (
    <View style={[styles.root, compact && styles.compact]}>
      <View style={{ width: frame, height: frame, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={frame} height={frame} viewBox="0 0 96 96" style={StyleSheet.absoluteFill}>
          {[
            'M6 26V16a10 10 0 0 1 10-10h10',
            'M70 6h10a10 10 0 0 1 10 10v10',
            'M90 70v10a10 10 0 0 1-10 10H70',
            'M26 90H16A10 10 0 0 1 6 80V70',
          ].map((d) => (
            <Path key={d} d={d} stroke={palette.blue300} strokeWidth={4} strokeLinecap="round" fill="none" />
          ))}
        </Svg>
        <View style={[styles.iconTile, compact && styles.iconTileCompact]}>
          <Icon size={compact ? 22 : 28} color={colors.primary} strokeWidth={1.9} />
        </View>
      </View>
      <View style={styles.copy}>
        <Text variant={compact ? 'headline' : 'title3'} color="textHeading" align="center">
          {title}
        </Text>
        <Text variant="callout" color="textMuted" align="center" style={styles.description}>
          {description}
        </Text>
      </View>
      {action && <Button size="md" {...action} style={styles.action} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: spacing.xl, paddingVertical: spacing.xxxl, paddingHorizontal: spacing.xl },
  compact: { gap: spacing.lg, paddingVertical: spacing.xxl },
  iconTile: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: colors.primarySofter,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconTileCompact: { width: 42, height: 42, borderRadius: 14 },
  copy: { gap: spacing.xs + 2, alignItems: 'center' },
  description: { maxWidth: 300 },
  action: { alignSelf: 'center' },
});

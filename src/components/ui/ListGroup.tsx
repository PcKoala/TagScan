import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { colors, palette, radius, spacing } from '@/theme';
import { Card } from './Card';
import { Text } from './Text';

/** A titled group of settings rows inside one card, with hairline dividers between rows. */
export function ListGroup({ title, children, footer }: { title?: string; children: ReactNode; footer?: string }) {
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={styles.group}>
      {title && (
        <Text variant="overline" color="textMuted" uppercase style={styles.groupTitle}>
          {title}
        </Text>
      )}
      <Card padding="none">
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={styles.divider} />}
            {row}
          </Fragment>
        ))}
      </Card>
      {footer && (
        <Text variant="caption" color="textMuted" style={styles.groupTitle}>
          {footer}
        </Text>
      )}
    </View>
  );
}

interface ListRowProps {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  /** Value text on the right, e.g. a count or version. */
  value?: string;
  onPress?: () => void;
  /** Shows a switch instead of a chevron. */
  toggle?: { value: boolean; onChange: (v: boolean) => void };
  tone?: 'default' | 'danger';
  /** Extra content under the row, e.g. option chips. */
  children?: ReactNode;
}

export function ListRow({ icon: Icon, title, subtitle, value, onPress, toggle, tone = 'default', children }: ListRowProps) {
  const danger = tone === 'danger';
  const body = (
    <>
      <View style={styles.row}>
        <View style={[styles.iconTile, danger && styles.iconTileDanger]}>
          <Icon size={18} color={danger ? colors.danger : colors.primary} strokeWidth={2.1} />
        </View>
        <View style={styles.text}>
          <Text variant="bodyMedium" color={danger ? 'danger' : 'text'}>
            {title}
          </Text>
          {subtitle && (
            <Text variant="caption" color="textMuted">
              {subtitle}
            </Text>
          )}
        </View>
        {value && (
          <Text variant="callout" color="textMuted" tabular>
            {value}
          </Text>
        )}
        {toggle && (
          <Switch
            value={toggle.value}
            onValueChange={toggle.onChange}
            trackColor={{ false: palette.slate200, true: palette.blue600 }}
            thumbColor={palette.white}
            ios_backgroundColor={palette.slate200}
            accessibilityLabel={title}
          />
        )}
        {onPress && !toggle && <ChevronRight size={18} color={colors.textSubtle} strokeWidth={2} />}
      </View>
      {children && <View style={styles.extra}>{children}</View>}
    </>
  );

  if (onPress && !toggle) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={value ? `${title}, ${value}` : title}
        style={({ pressed }) => pressed && styles.pressed}
      >
        {body}
      </Pressable>
    );
  }
  return <View>{body}</View>;
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  groupTitle: { paddingHorizontal: spacing.xs },
  divider: { height: 1, backgroundColor: colors.borderSubtle, marginLeft: spacing.lg + 36 + spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 60,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySofter,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconTileDanger: { backgroundColor: colors.dangerSoft },
  text: { flex: 1, gap: 1 },
  extra: { paddingLeft: spacing.lg + 36 + spacing.md, paddingRight: spacing.lg, paddingBottom: spacing.lg },
  pressed: { backgroundColor: colors.surfaceSunken },
});

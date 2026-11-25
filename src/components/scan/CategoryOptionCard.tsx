import { Check } from 'lucide-react-native';
import { createElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import type { CategoryConfig } from '@/domain/categories';
import { colors, palette, radius, shadows, spacing } from '@/theme';
import { categoryIcon } from './CategoryIcon';

interface CategoryOptionCardProps {
  category: CategoryConfig;
  selected: boolean;
  onPress: () => void;
}

/**
 * One selectable category on Choose Category. The whole card is the tap
 * target. It shows the icon, title, short description and example
 * subcategories, and a radio mark for the selected state.
 */
export function CategoryOptionCard({ category, selected, onPress }: CategoryOptionCardProps) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.985}
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={`${category.label}. ${category.tagline}`}
      style={[styles.card, selected ? styles.cardSelected : styles.cardIdle]}
    >
      <View style={styles.header}>
        <View style={[styles.iconTile, selected && styles.iconTileSelected]}>
          {createElement(categoryIcon(category.id), {
            size: 24,
            color: selected ? colors.textInverse : colors.primary,
            strokeWidth: 2,
          })}
        </View>
        <View style={styles.titles}>
          <Text variant="title3" color="textHeading">
            {category.label}
          </Text>
          <Text variant="callout" color="textMuted">
            {category.tagline}
          </Text>
        </View>
        <View style={[styles.radio, selected && styles.radioSelected]}>
          {selected && <Check size={14} color={colors.textInverse} strokeWidth={3} />}
        </View>
      </View>

      <View style={styles.examples}>
        {category.productTypes.map((t) => (
          <View key={t.value} style={[styles.example, selected && styles.exampleSelected]}>
            <Text variant="captionMedium" color={selected ? 'primaryOnSoft' : 'textSecondary'}>
              {t.label}
            </Text>
          </View>
        ))}
      </View>
    </PressableScale>
  );
}

const ICON = 48;
const RADIO = 24;

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md + 2,
    borderWidth: 1.5,
  },
  cardIdle: { backgroundColor: colors.surface, borderColor: colors.borderSubtle, boxShadow: shadows.sm },
  cardSelected: {
    backgroundColor: colors.surfaceTint,
    borderColor: colors.primary,
    boxShadow: '0px 6px 18px rgba(37, 99, 235, 0.14)',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconTile: {
    width: ICON,
    height: ICON,
    borderRadius: radius.md,
    backgroundColor: colors.primarySofter,
    borderWidth: 1,
    borderColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconTileSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  titles: { flex: 1, minWidth: 0, gap: 2 },
  radio: {
    width: RADIO,
    height: RADIO,
    borderRadius: RADIO / 2,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  examples: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs + 2 },
  example: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSunken,
  },
  exampleSelected: { backgroundColor: palette.white },
});

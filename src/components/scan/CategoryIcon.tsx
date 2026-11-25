import {
  Bike,
  Camera,
  Car,
  Gem,
  Laptop,
  Package,
  Refrigerator,
  Shirt,
  Smartphone,
  Sofa,
  Tablet,
  type LucideIcon,
} from 'lucide-react-native';
import { createElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { getCategory, type CategoryConfig, type CategoryId } from '@/domain/categories';
import type { ProductIdentity } from '@/domain/scan';
import { colors, radius } from '@/theme';

/** Config icon names → icon components. A new category only needs an entry here if it uses a new icon. */
const configIcons: Record<CategoryConfig['icon'], LucideIcon> = {
  smartphone: Smartphone,
  bike: Bike,
  package: Package,
};

const byProductType: Record<string, LucideIcon> = {
  smartphone: Smartphone,
  laptop: Laptop,
  camera: Camera,
  tablet: Tablet,
  motorcycle: Bike,
  bicycle: Bike,
  car: Car,
  fashion: Shirt,
  furniture: Sofa,
  home_appliance: Refrigerator,
  collectible: Gem,
};

/** The icon for a whole category (filters, badges, Choose Category). */
export const categoryIcon = (id: CategoryId): LucideIcon => configIcons[getCategory(id).icon];

/** The most specific icon for an item: its product type if known, otherwise its category. */
export const iconFor = (identity: Pick<ProductIdentity, 'categoryId' | 'productType'>): LucideIcon =>
  byProductType[identity.productType] ?? categoryIcon(identity.categoryId);

/** Pale-blue product tile, used as the thumbnail when there is no photo. */
export function CategoryTile({
  identity,
  size = 52,
}: {
  identity: Pick<ProductIdentity, 'categoryId' | 'productType'>;
  size?: number;
}) {
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.3 }]}>
      {createElement(iconFor(identity), { size: size * 0.44, color: colors.primary, strokeWidth: 1.8 })}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    backgroundColor: colors.primarySofter,
    borderWidth: 1,
    borderColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
});

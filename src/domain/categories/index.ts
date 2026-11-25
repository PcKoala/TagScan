import { electronics } from './electronics';
import { other } from './other';
import { vehicles } from './vehicles';
import type { CategoryConfig, CategoryId } from './types';

/** Category registry. To add a category: create a config and register it here. */
export const categories: Record<CategoryId, CategoryConfig> = {
  electronics,
  vehicles,
  other,
};

export const categoryList: CategoryConfig[] = Object.values(categories);

export const getCategory = (id: CategoryId): CategoryConfig => categories[id];

export * from './types';
export { conditionLabel } from './shared';

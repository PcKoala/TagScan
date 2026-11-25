import { sharedConditionSection } from './shared';
import type { CategoryConfig } from './types';

/**
 * Other Items: a generic category for everything that isn't electronics or a
 * vehicle. It uses the shared condition fields plus a couple of common ones
 * (brand, original packaging). It can later be split into its own categories
 * (e.g. Fashion) by adding config files. Nothing in the flow changes.
 */
export const other: CategoryConfig = {
  id: 'other',
  label: 'Other Items',
  description: 'Fashion, furniture, appliances, collectibles and more',
  tagline: 'Fashion, furniture, appliances and collectibles',
  icon: 'package',
  productTypes: [
    { value: 'fashion', label: 'Fashion' },
    { value: 'furniture', label: 'Furniture' },
    { value: 'home_appliance', label: 'Home appliances' },
    { value: 'collectible', label: 'Collectibles' },
    { value: 'other_goods', label: 'Other secondhand goods' },
  ],
  itemForm: {
    descriptionPlaceholder: 'e.g. Uniqlo down jacket, navy, size M',
    modelPlaceholder: 'e.g. IKEA Poäng, Sharp AQUOS 43"',
    extraFields: [
      { key: 'brand', label: 'Brand', type: 'text', placeholder: 'e.g. IKEA, Uniqlo, Sharp' },
      {
        key: 'packaging',
        label: 'Original box / tags',
        type: 'select',
        options: [
          { value: 'yes', label: 'Included' },
          { value: 'no', label: 'Not included' },
        ],
      },
    ],
    defectsPlaceholder: 'e.g. Small stain on the sleeve, slight fading. Or write “No defects”.',
    defectShortcuts: ['No defects', 'Minor wear', 'Stains', 'Scratches', 'Missing parts'],
  },
  identity: {
    id: 'identity',
    title: 'Item details',
    fields: [
      { key: 'brand', label: 'Brand', type: 'text' },
      { key: 'model', label: 'Model / name', type: 'text' },
    ],
  },
  condition: [sharedConditionSection],
  research: {
    matchKeys: ['brand', 'model', 'overallCondition'],
    summary: 'Listings are matched on the item type and brand, then adjusted for the condition you describe.',
    preferredMarketplaces: ['tokopedia', 'shopee', 'facebook'],
  },
  summarize: (s) => [s.brand, s.year].filter(Boolean).join(' · '),
};

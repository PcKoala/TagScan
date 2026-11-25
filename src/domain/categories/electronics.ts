import { sharedConditionSection } from './shared';
import type { CategoryConfig } from './types';

const hasBattery = (v: Record<string, unknown>) =>
  ['smartphone', 'tablet', 'laptop', 'smartwatch', 'headphones'].includes(String(v.productType));

const hasScreen = (v: Record<string, unknown>) =>
  ['smartphone', 'tablet', 'laptop', 'smartwatch', 'camera', 'monitor'].includes(String(v.productType));

export const electronics: CategoryConfig = {
  id: 'electronics',
  label: 'Electronics',
  description: 'Phones, laptops, tablets, cameras, audio and more',
  tagline: 'Phones, laptops, cameras and other gadgets',
  icon: 'smartphone',
  productTypes: [
    { value: 'smartphone', label: 'Smartphones' },
    { value: 'laptop', label: 'Laptops' },
    { value: 'camera', label: 'Cameras' },
    { value: 'tablet', label: 'Tablets' },
    { value: 'gadget', label: 'Other gadgets' },
  ],
  itemForm: {
    descriptionPlaceholder: 'e.g. Apple iPhone 13, Midnight, 128GB',
    modelPlaceholder: 'e.g. iPhone 13 Pro Max, Canon EOS R50',
    extraFields: [
      { key: 'storage', label: 'Storage / specs', type: 'text', placeholder: 'e.g. 128 GB, 8/256 GB' },
      {
        key: 'batteryHealth',
        label: 'Battery health',
        type: 'percent',
        unit: '%',
        min: 0,
        max: 100,
        placeholder: 'e.g. 86',
        helper: 'For phones, tablets and laptops',
      },
    ],
    defectsPlaceholder: 'e.g. Light scratches on the screen, battery health 84%. Or write “No defects”.',
    defectShortcuts: ['No defects', 'Screen scratches', 'Battery health below 85%', 'Minor body dents', 'Broken button'],
  },
  identity: {
    id: 'identity',
    title: 'Product details',
    description: 'Recognized from your photo. Check them and correct anything that’s off.',
    fields: [
      { key: 'brand', label: 'Brand', type: 'text', required: true, aiPrefill: true },
      { key: 'model', label: 'Model', type: 'text', required: true, aiPrefill: true },
      {
        key: 'storage',
        label: 'Storage / specs',
        type: 'text',
        placeholder: 'e.g. 128 GB, 8 GB RAM',
        aiPrefill: true,
      },
      { key: 'color', label: 'Color', type: 'text', aiPrefill: true },
    ],
  },
  condition: [
    sharedConditionSection,
    {
      id: 'electronics',
      title: 'Device details',
      fields: [
        {
          key: 'batteryHealth',
          label: 'Battery health',
          type: 'percent',
          unit: '%',
          min: 0,
          max: 100,
          helper: 'On iPhone: Settings → Battery → Battery Health',
          visibleWhen: hasBattery,
        },
        {
          key: 'screenCondition',
          label: 'Screen condition',
          type: 'select',
          visibleWhen: hasScreen,
          options: [
            { value: 'flawless', label: 'Flawless' },
            { value: 'micro_scratches', label: 'Micro-scratches' },
            { value: 'visible_scratches', label: 'Visible scratches' },
            { value: 'cracked', label: 'Cracked' },
            { value: 'replaced', label: 'Replaced' },
          ],
        },
        {
          key: 'functionalIssues',
          label: 'Functional issues',
          type: 'multiselect',
          options: [
            { value: 'none', label: 'None' },
            { value: 'face_id', label: 'Face ID / fingerprint' },
            { value: 'camera', label: 'Camera' },
            { value: 'speaker', label: 'Speaker / mic' },
            { value: 'buttons', label: 'Buttons' },
            { value: 'charging', label: 'Charging port' },
            { value: 'connectivity', label: 'Wi-Fi / signal' },
          ],
        },
        {
          key: 'accessories',
          label: 'Included accessories',
          type: 'multiselect',
          options: [
            { value: 'box', label: 'Original box' },
            { value: 'charger', label: 'Charger' },
            { value: 'cable', label: 'Cable' },
            { value: 'case', label: 'Case' },
            { value: 'receipt', label: 'Receipt / warranty' },
          ],
        },
      ],
    },
  ],
  research: {
    matchKeys: ['brand', 'model', 'storage', 'overallCondition'],
    summary:
      'Listings are matched on the exact model and storage, then adjusted for condition and battery health.',
    preferredMarketplaces: ['tokopedia', 'shopee', 'facebook'],
  },
  summarize: (s) =>
    [s.storage, s.batteryHealth != null ? `Battery ${s.batteryHealth}%` : null]
      .filter(Boolean)
      .join(' · '),
};

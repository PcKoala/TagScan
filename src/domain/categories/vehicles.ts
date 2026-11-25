import { formatNumber } from '@/lib/format';
import { sharedConditionSection } from './shared';
import type { CategoryConfig } from './types';

const currentYear = new Date().getFullYear();

export const vehicles: CategoryConfig = {
  id: 'vehicles',
  label: 'Vehicles',
  description: 'Cars, motorcycles and bicycles',
  tagline: 'Cars, motorcycles, bicycles and more',
  icon: 'bike',
  productTypes: [
    { value: 'car', label: 'Cars' },
    { value: 'motorcycle', label: 'Motorcycles' },
    { value: 'bicycle', label: 'Bicycles' },
    { value: 'other_vehicle', label: 'Other vehicles' },
  ],
  itemForm: {
    descriptionPlaceholder: 'e.g. Honda Vario 125 CBS, matte black',
    modelPlaceholder: 'e.g. Vario 125 CBS ISS, Avanza 1.3 G',
    extraFields: [
      { key: 'mileage', label: 'Mileage', type: 'number', unit: 'km', placeholder: 'e.g. 18400', helper: 'From the odometer' },
    ],
    defectsPlaceholder: 'e.g. Small scratch on the side panel, tires need replacing. Or write “No defects”.',
    defectShortcuts: ['No defects', 'Minor scratches', 'Repainted', 'Engine needs service', 'Modified'],
  },
  identity: {
    id: 'identity',
    title: 'Vehicle details',
    description: 'Recognized from your photo. Add the year and mileage from your documents.',
    fields: [
      { key: 'brand', label: 'Brand', type: 'text', required: true, aiPrefill: true },
      { key: 'model', label: 'Model', type: 'text', required: true, aiPrefill: true },
      {
        key: 'year',
        label: 'Year',
        type: 'number',
        required: true,
        min: 1980,
        max: currentYear + 1,
        placeholder: String(currentYear - 3),
      },
      {
        key: 'mileage',
        label: 'Mileage',
        type: 'number',
        unit: 'km',
        required: true,
        placeholder: 'e.g. 18400',
      },
    ],
  },
  condition: [
    sharedConditionSection,
    {
      id: 'vehicle',
      title: 'Vehicle condition',
      fields: [
        {
          key: 'engineCondition',
          label: 'Engine condition',
          type: 'select',
          required: true,
          options: [
            { value: 'excellent', label: 'Smooth, serviced' },
            { value: 'good', label: 'Good' },
            { value: 'needs_service', label: 'Needs service' },
            { value: 'problematic', label: 'Has problems' },
          ],
        },
        {
          key: 'physicalCondition',
          label: 'Body / physical condition',
          type: 'select',
          options: [
            { value: 'mint', label: 'Mint' },
            { value: 'minor_scratches', label: 'Minor scratches' },
            { value: 'dents', label: 'Dents' },
            { value: 'repainted', label: 'Repainted' },
            { value: 'accident', label: 'Accident history' },
          ],
        },
        {
          key: 'modifications',
          label: 'Modification history',
          type: 'select',
          options: [
            { value: 'stock', label: 'Fully stock' },
            { value: 'light', label: 'Light mods' },
            { value: 'heavy', label: 'Heavy mods' },
          ],
        },
        {
          key: 'documents',
          label: 'Documents',
          type: 'multiselect',
          options: [
            { value: 'stnk', label: 'STNK' },
            { value: 'bpkb', label: 'BPKB' },
            { value: 'tax_paid', label: 'Tax paid' },
            { value: 'service_book', label: 'Service book' },
          ],
        },
      ],
    },
  ],
  research: {
    matchKeys: ['brand', 'model', 'year', 'overallCondition'],
    bands: [{ key: 'mileage', tolerance: 10000, unit: 'km' }],
    summary:
      'Listings are matched on model and year, kept within a similar mileage band, then adjusted for engine and body condition.',
    preferredMarketplaces: ['olx', 'facebook', 'tokopedia'],
  },
  summarize: (s) =>
    [s.year, typeof s.mileage === 'number' ? `${formatNumber(s.mileage)} km` : null]
      .filter(Boolean)
      .join(' · '),
};

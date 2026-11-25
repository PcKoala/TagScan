import type { FieldOption, FormSection } from './types';

export const overallConditionOptions: FieldOption[] = [
  { value: 'like_new', label: 'Like new' },
  { value: 'excellent', label: 'Excellent' },
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'poor', label: 'Needs repair' },
];

/** Condition fields every category asks for (from the brief). */
export const sharedConditionSection: FormSection = {
  id: 'general',
  title: 'General condition',
  description: 'Applies to every item. Be honest: it makes the estimate more accurate.',
  fields: [
    {
      key: 'usageDuration',
      label: 'Age / usage duration',
      type: 'select',
      required: true,
      options: [
        { value: 'lt_6m', label: '< 6 months' },
        { value: '6_12m', label: '6–12 months' },
        { value: '1_2y', label: '1–2 years' },
        { value: '2_4y', label: '2–4 years' },
        { value: 'gt_4y', label: '4+ years' },
      ],
    },
    {
      key: 'overallCondition',
      label: 'Overall condition',
      type: 'select',
      required: true,
      options: overallConditionOptions,
    },
    {
      key: 'functionalCondition',
      label: 'Functional condition',
      type: 'select',
      required: true,
      options: [
        { value: 'fully_working', label: 'Fully working' },
        { value: 'minor_issues', label: 'Minor issues' },
        { value: 'major_issues', label: 'Major issues' },
        { value: 'not_working', label: 'Not working' },
      ],
    },
    {
      key: 'missingParts',
      label: 'Missing accessories or components',
      type: 'textarea',
      placeholder: 'e.g. original box, charger, spare key',
    },
    {
      key: 'defects',
      label: 'Defects, scratches or damage',
      type: 'textarea',
      placeholder: 'Describe any visible wear or damage',
    },
  ],
};

export const conditionLabel = (value: unknown): string =>
  overallConditionOptions.find((o) => o.value === value)?.label ?? 'Unknown';

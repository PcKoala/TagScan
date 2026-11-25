/**
 * Category-driven architecture.
 *
 * A category is pure configuration: which identity fields the AI recognizes,
 * which condition fields the user fills in, and how marketplace research
 * matches listings. The condition form, the research step and the result
 * screen all read these configs. Nothing is hard-coded per category, so a new
 * category is one new config file registered in `./index.ts`.
 */

export type CategoryId = 'electronics' | 'vehicles' | 'other';

export type FieldType =
  | 'text'
  | 'number'
  | 'select' // one choice from options, rendered as chips
  | 'multiselect' // several choices, rendered as chips
  | 'percent' // e.g. battery health
  | 'textarea';

export interface FieldOption {
  value: string;
  label: string;
}

export interface FormField {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  helper?: string;
  /** Unit shown as a suffix in the input, e.g. "km" or "%". */
  unit?: string;
  options?: FieldOption[];
  min?: number;
  max?: number;
  /** True when the AI can pre-fill it from the photo. The user can still edit it. */
  aiPrefill?: boolean;
  /** Show the field only when the predicate passes, e.g. battery health only for phones and laptops. */
  visibleWhen?: (values: Record<string, unknown>) => boolean;
}

export interface FormSection {
  id: string;
  title: string;
  description?: string;
  fields: FormField[];
}

/** How marketplace research finds comparable listings for this category. */
export interface ResearchStrategy {
  /** Field keys a listing must match closely, in priority order. */
  matchKeys: string[];
  /** Numeric fields compared within bands, e.g. mileage within ±10,000 km. */
  bands?: { key: string; tolerance: number; unit: string }[];
  /** Short plain-language explanation shown in the result's analysis section. */
  summary: string;
  /** Marketplaces to search first for this category. */
  preferredMarketplaces: MarketplaceId[];
}

export type MarketplaceId = 'shopee' | 'tokopedia' | 'olx' | 'facebook' | 'other';

/**
 * The Item Description step for a category. The base fields (description,
 * year, model, minus/defects) are shared by every category. Each category
 * adds its own optional `extraFields`, plus copy that fits its items.
 */
export interface ItemFormConfig {
  descriptionPlaceholder: string;
  modelPlaceholder: string;
  /** Optional category-specific fields, stored in `ItemSubmission.extras` by key. */
  extraFields: FormField[];
  defectsPlaceholder: string;
  /** Optional quick-add phrases for the defects field. Users can always type freely. */
  defectShortcuts: string[];
}

export interface CategoryConfig {
  id: CategoryId;
  label: string;
  /** Short description shown when picking or confirming a category. */
  description: string;
  /** One-line pitch on the Choose Category card. */
  tagline: string;
  /** Lucide icon name; mapped to a component in the UI layer. */
  icon: 'smartphone' | 'bike' | 'package';
  /** Subcategories, shown as examples on the Choose Category card and used for matching. */
  productTypes: FieldOption[];
  /** Fields and copy for the Item Description step. */
  itemForm: ItemFormConfig;
  /** Fields that identify the product (AI pre-fills, user confirms). */
  identity: FormSection;
  /** Condition sections: shared fields first, then category-specific ones. */
  condition: FormSection[];
  research: ResearchStrategy;
  /**
   * One-line spec summary for cards and history rows,
   * e.g. "128 GB · Battery 87%" or "2021 · 18.400 km".
   */
  summarize: (specs: Record<string, unknown>) => string;
}

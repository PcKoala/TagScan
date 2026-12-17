import type { CategoryId, MarketplaceId } from './categories';

/**
 * ScanRecord: one item's journey through TagScan.
 *
 * The record moves through the pipeline below. Each future screen reads and
 * writes one part of it, so real AI and backend services can replace the mocks
 * without changing the UI:
 *
 *   photos → identity (AI recognition) → condition (user form)
 *          → result (marketplace research + pricing) → saved / history
 */
export type ScanStatus =
  | 'draft' // photos added, nothing processed yet
  | 'recognizing' // AI is identifying the product
  | 'awaiting_condition' // identity ready, user is filling the form
  | 'researching' // searching marketplaces
  | 'completed'
  | 'failed';

export interface ScanPhoto {
  id: string;
  uri: string;
  /** The first photo is the main reference for recognition. */
  isPrimary: boolean;
}

/** What AI recognition produced, after the user confirmed or corrected it. */
export interface ProductIdentity {
  categoryId: CategoryId;
  productType: string;
  name: string;
  brand: string;
  model: string;
  /** Category-specific specs, keyed by the config's field keys (storage, year, mileage…). */
  specs: Record<string, string | number>;
  /** Recognition confidence, 0–1. Undefined if the user entered the details by hand. */
  confidence?: number;
  /** True if the user changed anything the AI suggested. */
  userEdited?: boolean;
}

export type ConditionValue = string | number | string[] | null;

export interface ComparableListing {
  id: string;
  title: string;
  marketplace: MarketplaceId;
  price: number;
  /** Condition as stated by the seller, if any. */
  condition?: string;
  /** New or used, when known. */
  itemCondition?: 'new' | 'used';
  imageUrl?: string;
  /**
   * Direct link to the real source listing. Undefined for simulated listings:
   * we never invent marketplace URLs.
   */
  url?: string;
  /** True for demo or mock listings that don't exist on the marketplace. */
  simulated?: boolean;
  location?: string;
  /** When the listing was seen (ISO date). */
  seenAt: string;
  /** How closely it matches the user's item, 0–1. */
  matchScore: number;
  /** Specific differences from the user's item, e.g. "Higher mileage". */
  differences?: string[];
}

export interface DataSource {
  marketplace: MarketplaceId;
  label: string;
  url?: string;
  listingsFound: number;
  listingsUsed: number;
}

export type Confidence = 'low' | 'medium' | 'high';

/** One factor from the user's defect description and how it moves the price. */
export interface ConditionFactor {
  label: string;
  /** Price effect as a fraction, e.g. -0.05 for −5%. */
  impact: number;
}

/**
 * Condition summary for the result screen. Derived from the user's own words
 * with simple keyword rules. It is NOT an AI assessment.
 */
export interface ConditionSummary {
  /** e.g. "Excellent", "Good", "Fair", "Needs repair" */
  grade: string;
  factors: ConditionFactor[];
  /** Combined multiplier applied to the market price, e.g. 0.92. */
  multiplier: number;
  explanation: string;
}

/** What the user chose and typed in the scan flow (Choose Category + Item Description). */
export interface ItemSubmission {
  /** Picked by the user on Choose Category. Never guessed. */
  categoryId: CategoryId;
  description: string;
  model?: string;
  year?: number;
  defects: string;
  /** Category-specific optional fields (e.g. storage, battery health, mileage), keyed by field key. */
  extras?: Record<string, string | number>;
}

/** Price result. Always a reference estimate, never a guaranteed selling price. */
export interface PriceResult {
  currency: 'IDR';
  /** Headline estimate (midpoint of the expected range). */
  estimate: number;
  range: { min: number; max: number };
  /** Average asking price of comparable used listings. */
  average: number;
  /** Suggested price to list at, for a reasonably quick sale. */
  recommended: number;
  /** True when listings and prices come from TagScan's demo dataset, not a live marketplace. */
  simulated?: boolean;
  /** Reference product the estimate is based on, e.g. "Apple iPhone 13 (128 GB)". */
  reference?: string;
  conditionSummary?: ConditionSummary;
  confidence: Confidence;
  /** similar: too few listings of the exact variant, so other variants of the same model were used. Absent on older scans. */
  match?: 'exact' | 'similar';
  listings: ComparableListing[];
  analysis: {
    /** Why these listings were chosen. */
    selection: string;
    /** How condition affects the price. */
    conditionImpact: string;
    /** How the user's item differs from the listings. */
    differences: string[];
  };
  sources: DataSource[];
  retrievedAt: string;
  /** Transparency: what was missing or uncertain. */
  dataQuality: {
    uncertain: boolean;
    notes: string[];
  };
}

export interface ScanRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: ScanStatus;
  photos: ScanPhoto[];
  identity: ProductIdentity;
  condition: Record<string, ConditionValue>;
  /** The user's own description and defects (scans made with the Item Description form). */
  submission?: ItemSubmission;
  result?: PriceResult;
  saved: boolean;
}

export interface ScanStats {
  totalScans: number;
  savedItems: number;
  /** Scans in the last 30 days. */
  recentScans: number;
}

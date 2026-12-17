import { getCategory, type MarketplaceId } from '@/domain/categories';
import type { ComparableListing, ConditionSummary, ItemSubmission, PriceResult, ScanPhoto, ScanRecord } from '@/domain/scan';
import { assessCondition } from './conditionRules';
import { priceStats, roundPrice, type MarketListing, type MarketMatch } from './priceStats';

/**
 * Turns real marketplace listings (found by the analyze-scan function) into a
 * price reference. There is no demo catalog: with too few listings there is no
 * estimate. Condition adjustments stay rule-based.
 */
export interface EstimateInput {
  id: string;
  submission: ItemSubmission;
  photos: ScanPhoto[];
  /** `match` defaults to exact. */
  market: { listings: MarketListing[]; retrievedAt: string; match?: MarketMatch };
}

// ── Estimation ───────────────────────────────────────────────────────────────

/** Typical yearly distance, used to judge whether stated mileage is low or high for the vehicle's age. */
const KM_PER_YEAR: Record<string, number> = { motorcycle: 8_000, car: 12_000 };

function adjustForMileage(
  summary: ConditionSummary,
  mileage: unknown,
  productType: string,
  year: number | undefined,
): ConditionSummary {
  const perYear = KM_PER_YEAR[productType];
  if (typeof mileage !== 'number' || !perYear || !year) return summary;
  const expected = Math.max(1, new Date().getFullYear() - year) * perYear;
  const ratio = mileage / expected;
  const factor =
    ratio < 0.7
      ? { label: 'Lower mileage than typical', impact: 0.03 }
      : ratio > 1.5
        ? { label: 'Much higher mileage than typical', impact: -0.08 }
        : ratio > 1.2
          ? { label: 'Higher mileage than typical', impact: -0.04 }
          : null;
  if (!factor) return summary;
  const factors = summary.factors.filter((f) => f.label !== 'Minor wear (general)');
  const multiplier = Math.max(0.55, summary.multiplier * (1 + factor.impact));
  return { ...summary, factors: [...factors, factor], multiplier };
}

const storageGb = (text: string): number | undefined => {
  const m = /\b(\d{2,4})\s?(gb|tb)\b/.exec(text.toLowerCase());
  if (!m) return undefined;
  return m[2] === 'tb' ? Number(m[1]) * 1024 : Number(m[1]);
};

const marketplaceOf = (url: string): MarketplaceId =>
  url.includes('tokopedia.') ? 'tokopedia' : url.includes('shopee.') ? 'shopee' : url.includes('olx.') ? 'olx' : 'other';

const SOURCE_LABEL: Record<MarketplaceId, string> = {
  tokopedia: 'Tokopedia',
  shopee: 'Shopee',
  olx: 'OLX',
  facebook: 'Facebook Marketplace',
  other: 'Other shops',
};

/** Null when there aren't enough real listings to quote a price. */
export function estimatePrice(input: EstimateInput): ScanRecord | null {
  const { submission, market } = input;
  const stats = priceStats(market.listings);
  if (!stats) return null;

  const extras = submission.extras ?? {};
  const categoryId = submission.categoryId; // the user's choice, never inferred
  const isVehicle = categoryId === 'vehicles';
  const name = submission.model?.trim() || submission.description.trim().split('\n')[0].slice(0, 48);
  const productType = categoryId === 'vehicles' ? 'other_vehicle' : categoryId === 'electronics' ? 'gadget' : 'other_goods';
  const motorType = /\b(motor|vario|beat|scoopy|nmax|aerox|pcx)\b/i.test(`${submission.description} ${name}`);

  // Condition: the defects text, plus a stated battery health and mileage when given
  const battery = typeof extras.batteryHealth === 'number' ? ` battery health ${extras.batteryHealth}%` : '';
  const condition = adjustForMileage(
    assessCondition(submission.defects + battery),
    extras.mileage,
    isVehicle ? (motorType ? 'motorcycle' : 'car') : productType,
    submission.year,
  );

  const average = roundPrice(stats.median);
  const estimate = roundPrice(average * condition.multiplier);
  const range = { min: roundPrice(stats.low * condition.multiplier), max: roundPrice(stats.high * condition.multiplier) };

  const listings: ComparableListing[] = market.listings.map((l, i) => ({
    id: `market_${i}`,
    title: l.title,
    marketplace: marketplaceOf(l.url),
    price: l.price,
    itemCondition: 'used',
    condition: 'Used',
    url: l.url,
    ...(typeof l.imageUrl === 'string' && l.imageUrl.startsWith('https://') ? { imageUrl: l.imageUrl } : {}),
    seenAt: market.retrievedAt,
    matchScore: 1,
  }));

  const counts = new Map<MarketplaceId, number>();
  for (const l of listings) counts.set(l.marketplace, (counts.get(l.marketplace) ?? 0) + 1);

  const notes = ['Based on asking prices found online, not completed sales. Listings may already be sold.'];
  if (isVehicle && !submission.year) notes.push('Year not provided, so listings from different years are mixed.');
  const similar = market.match === 'similar';
  if (similar) {
    notes.push(
      isVehicle
        ? 'Too few listings for your exact item, so similar listings of the same model (for example other years) were used.'
        : 'Too few listings for your exact variant, so the same model with other storage, RAM, year or iBox/ex-inter was used. Check each listing title.',
    );
  }
  // Similar variants are a rougher reference, so confidence is always low.
  const confidence = similar ? 'low' : listings.length >= 10 ? 'high' : listings.length >= 5 ? 'medium' : 'low';

  const result: PriceResult = {
    currency: 'IDR',
    simulated: false,
    estimate,
    range,
    average,
    recommended: roundPrice(estimate * 0.98),
    conditionSummary: condition,
    confidence,
    match: similar ? 'similar' : 'exact',
    listings,
    analysis: {
      selection: similar
        ? 'Used listings of the same model found by web search on Indonesian marketplaces; variants may differ.'
        : 'Used listings found by web search on Indonesian marketplaces.',
      conditionImpact: condition.explanation,
      differences: similar ? ['Some listings may be a different storage, RAM, year or iBox/ex-inter variant than yours.'] : [],
    },
    sources: [...counts].map(([marketplace, n]) => ({
      marketplace,
      label: SOURCE_LABEL[marketplace],
      listingsFound: n,
      listingsUsed: n,
    })),
    retrievedAt: market.retrievedAt,
    dataQuality: { uncertain: confidence === 'low', notes },
  };

  const specs: Record<string, string | number> = {};
  const gb = storageGb([submission.description, submission.model, extras.storage].filter(Boolean).join(' '));
  if (gb) specs.storage = gb >= 1024 ? `${gb / 1024} TB` : `${gb} GB`;
  else if (typeof extras.storage === 'string') specs.storage = extras.storage;
  if (submission.year) specs.year = submission.year;
  for (const key of ['batteryHealth', 'mileage', 'brand'] as const) {
    const v = extras[key];
    if (v !== undefined) specs[key] = v;
  }

  const nowIso = new Date().toISOString();
  // Make sure the category exists.
  getCategory(categoryId);
  return {
    id: input.id,
    createdAt: nowIso,
    updatedAt: nowIso,
    status: 'completed',
    photos: input.photos,
    identity: { categoryId, productType, name, brand: '', model: submission.model?.trim() ?? '', specs, userEdited: true },
    condition: { overallCondition: gradeToConditionValue(condition), defects: submission.defects },
    submission,
    result,
    saved: false,
  };
}

/** Maps the rule-based grade onto the shared overall-condition values used by list rows. */
const gradeToConditionValue = ({ grade }: ConditionSummary) =>
  ({ Excellent: 'excellent', Good: 'good', Fair: 'fair', 'Needs repair': 'poor' })[grade] ?? 'good';

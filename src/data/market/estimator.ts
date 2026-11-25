import { getCategory, type CategoryId, type MarketplaceId } from '@/domain/categories';
import type { ComparableListing, ConditionSummary, ItemSubmission, PriceResult, ScanPhoto, ScanRecord } from '@/domain/scan';
import { categoryBaselines, genericBaselines, referenceCatalog, type CategoryBaseline, type ReferenceProduct } from './catalog';
import { assessCondition } from './conditionRules';

/**
 * PriceEstimator: the boundary between the scan flow and "market research".
 *
 * Phase 01 uses `mockPriceEstimator`: it matches the user's text against a
 * small demo catalog and generates SIMULATED Tokopedia-style listings around a
 * reference price. A later phase implements the same interface with real AI
 * recognition and live marketplace data. The Scanning and Result screens
 * won't change.
 */
export interface EstimateInput {
  id: string;
  submission: ItemSubmission;
  photos: ScanPhoto[];
}

export interface PriceEstimator {
  estimate(input: EstimateInput): Promise<ScanRecord>;
}

// ── Text matching ────────────────────────────────────────────────────────────

/** Lowercase, keep letters/digits, and split letter-digit joins ("iphone13" → "iphone 13"). */
const normalize = (s: string) =>
  ` ${s
    .toLowerCase()
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;

const hasPhrase = (haystack: string, phrase: string) => haystack.includes(normalize(phrase));

/** Best catalog match within the user's chosen category (other categories are never considered). */
function matchProduct(text: string, categoryId: CategoryId): ReferenceProduct | undefined {
  let best: { product: ReferenceProduct; score: number } | undefined;
  for (const product of referenceCatalog) {
    if (product.categoryId !== categoryId) continue;
    const hit = product.match.find((p) => hasPhrase(text, p));
    if (!hit) continue;
    if (product.exclude?.some((x) => hasPhrase(text, x))) continue;
    const score = normalize(hit).length;
    if (!best || score > best.score) best = { product, score };
  }
  return best?.product;
}

function matchBaseline(text: string, categoryId: CategoryId): CategoryBaseline {
  return (
    categoryBaselines.find((b) => b.categoryId === categoryId && b.keywords.some((k) => hasPhrase(text, k))) ??
    genericBaselines[categoryId]
  );
}

// ── Deterministic pseudo-randomness (same input → same demo listings) ────────

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const roundPrice = (n: number) => {
  const step = n < 1_000_000 ? 10_000 : n < 10_000_000 ? 50_000 : n < 50_000_000 ? 100_000 : 500_000;
  return Math.round(n / step) * step;
};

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

const LOCATIONS = ['Jakarta Selatan', 'Bandung', 'Surabaya', 'Tangerang', 'Bekasi', 'Depok', 'Yogyakarta', 'Semarang', 'Medan'];
const USED_SUFFIXES = ['Second Mulus Fullset', 'Bekas Normal Like New', 'Second Original Lengkap', 'Bekas Kondisi Bagus', 'Second Siap Pakai'];
const VEHICLE_SUFFIXES = ['Surat Lengkap Pajak Hidup', 'Mulus Terawat', 'Tangan Pertama', 'Siap Pakai', 'Kondisi Istimewa'];

const storageGb = (text: string): number | undefined => {
  const m = /\b(\d{2,4})\s?(gb|tb)\b/.exec(text.toLowerCase());
  if (!m) return undefined;
  return m[2] === 'tb' ? Number(m[1]) * 1024 : Number(m[1]);
};

function buildResult(input: EstimateInput) {
  const { submission } = input;
  const extras = submission.extras ?? {};
  // The category is the user's choice from Choose Category. It is never inferred.
  const categoryId = submission.categoryId;
  const rawText = [submission.description, submission.model, extras.storage, extras.brand].filter(Boolean).join(' ');
  const text = normalize(rawText);
  const product = matchProduct(text, categoryId);
  const baseline = product ? undefined : matchBaseline(text, categoryId);
  const isVehicle = categoryId === 'vehicles';
  const notes: string[] = ['Simulated demo data: prices and listings are illustrative, not live marketplace results.'];

  // 1. Reference price, adjusted for storage (electronics) or year (vehicles)
  let reference = product?.usedPrice ?? baseline!.usedPrice;
  const refYear = product?.referenceYear ?? baseline?.referenceYear;
  if (isVehicle && refYear) {
    if (submission.year) {
      const years = submission.year - refYear;
      reference *= Math.pow(years >= 0 ? 1.07 : 0.92, Math.abs(years));
    } else {
      notes.push(`Year not provided: assumed a ${refYear} model.`);
    }
  }
  const gb = storageGb(rawText);
  if (!isVehicle && gb && product?.baseStorageGb && gb !== product.baseStorageGb) {
    reference *= 1 + Math.log2(gb / product.baseStorageGb) * 0.08;
  }
  if (!product) {
    notes.push(
      `Limited reference data: this item isn't in TagScan's demo catalog yet, so the estimate uses a general "${baseline!.label.toLowerCase()}" baseline and may be far off.`,
    );
  }

  // 2. Simulated comparable listings (Tokopedia first)
  const rand = seeded(hash(text + (submission.year ?? '')));
  const name = product?.name ?? submission.model?.trim() ?? submission.description.trim().slice(0, 40);
  // A storage size the user typed (e.g. 256GB) wins over the catalog's reference variant.
  const variant = gb && product?.baseStorageGb ? `${gb}GB` : product?.variant;
  const marketplaces: MarketplaceId[] = isVehicle
    ? ['tokopedia', 'tokopedia', 'tokopedia', 'olx', 'tokopedia']
    : ['tokopedia', 'tokopedia', 'shopee', 'tokopedia', 'tokopedia'];
  const suffixes = isVehicle ? VEHICLE_SUFFIXES : USED_SUFFIXES;
  const now = Date.now();

  const usedListings: ComparableListing[] = marketplaces.map((marketplace, i) => {
    const price = roundPrice(reference * (0.88 + rand() * 0.26));
    const yearLabel = isVehicle ? ` ${submission.year ?? refYear ?? ''}` : '';
    return {
      id: `demo_${i}`,
      title: `${name}${variant && !isVehicle ? ` ${variant}` : ''}${yearLabel} ${suffixes[i % suffixes.length]}`.replace(/\s+/g, ' '),
      marketplace,
      price,
      itemCondition: 'used',
      condition: 'Used',
      location: LOCATIONS[Math.floor(rand() * LOCATIONS.length)],
      seenAt: new Date(now - Math.floor(rand() * 72) * 3_600_000).toISOString(),
      matchScore: product ? 0.78 + rand() * 0.2 : 0.4 + rand() * 0.2,
      simulated: true,
    };
  });

  const newListing: ComparableListing[] =
    product?.newPrice && !isVehicle
      ? [
          {
            id: 'demo_new',
            title: `${name}${variant ? ` ${variant}` : ''} Baru Garansi Resmi`,
            marketplace: 'tokopedia',
            price: product.newPrice,
            itemCondition: 'new',
            condition: 'New',
            location: 'Jakarta Pusat',
            seenAt: new Date(now - 5 * 3_600_000).toISOString(),
            matchScore: 0.7,
            simulated: true,
          },
        ]
      : [];

  // 3. Prices
  // Condition: the defects text, plus a stated battery health and mileage when given
  const battery = typeof extras.batteryHealth === 'number' ? ` battery health ${extras.batteryHealth}%` : '';
  const baseCondition = assessCondition(submission.defects + battery);
  const condition = adjustForMileage(
    baseCondition,
    extras.mileage,
    product?.productType ?? baseline!.productType,
    submission.year ?? refYear,
  );
  const average = roundPrice(usedListings.reduce((s, l) => s + l.price, 0) / usedListings.length);
  const estimate = roundPrice(average * condition.multiplier);
  const range = { min: roundPrice(estimate * 0.94), max: roundPrice(estimate * 1.05) };
  const recommended = roundPrice(estimate * 0.98);

  const listings = [...usedListings.sort((a, b) => b.matchScore - a.matchScore), ...newListing];
  const tokopediaCount = listings.filter((l) => l.marketplace === 'tokopedia').length;

  const result: PriceResult = {
    currency: 'IDR',
    simulated: true,
    reference: product
      ? [product.name.startsWith(product.brand) ? '' : product.brand, product.name, variant].filter(Boolean).join(' ')
      : baseline!.label,
    estimate,
    range,
    average,
    recommended,
    conditionSummary: condition,
    confidence: product ? (isVehicle && !submission.year ? 'medium' : 'high') : 'low',
    listings,
    analysis: {
      selection: product
        ? `Demo listings for the ${product.name}${isVehicle ? ' around the same model year' : ' in a similar variant'}, mostly from Tokopedia. New units are shown for reference but not used in the average.`
        : 'No close match in the demo catalog, so these listings are generic examples for the category.',
      conditionImpact: condition.explanation,
      differences: [],
    },
    sources: [
      { marketplace: 'tokopedia', label: 'Tokopedia (simulated)', listingsFound: tokopediaCount, listingsUsed: tokopediaCount - newListing.length },
      ...(isVehicle
        ? [{ marketplace: 'olx' as const, label: 'OLX (simulated)', listingsFound: 1, listingsUsed: 1 }]
        : [{ marketplace: 'shopee' as const, label: 'Shopee (simulated)', listingsFound: 1, listingsUsed: 1 }]),
    ],
    retrievedAt: new Date().toISOString(),
    dataQuality: { uncertain: !product, notes },
  };

  return { result, product, baseline, categoryId, gb };
}

export const mockPriceEstimator: PriceEstimator = {
  async estimate(input) {
    const { result, product, baseline, categoryId, gb } = buildResult(input);
    const { submission } = input;
    const nowIso = new Date().toISOString();
    const specs: Record<string, string | number> = {};
    if (gb) specs.storage = gb >= 1024 ? `${gb / 1024} TB` : `${gb} GB`;
    else if (typeof submission.extras?.storage === 'string') specs.storage = submission.extras.storage;
    if (submission.year) specs.year = submission.year;
    for (const key of ['batteryHealth', 'mileage', 'brand'] as const) {
      const v = submission.extras?.[key];
      if (v !== undefined) specs[key] = v;
    }

    const record: ScanRecord = {
      id: input.id,
      createdAt: nowIso,
      updatedAt: nowIso,
      status: 'completed',
      photos: input.photos,
      identity: {
        categoryId,
        productType: product?.productType ?? baseline!.productType,
        name: product?.name ?? (submission.model?.trim() || submission.description.trim().split('\n')[0].slice(0, 48)),
        brand: product?.brand ?? '',
        model: submission.model?.trim() || product?.name || '',
        specs,
        userEdited: true,
      },
      condition: {
        overallCondition: gradeToConditionValue(result.conditionSummary!.grade),
        defects: submission.defects,
      },
      submission,
      result,
      saved: false,
    };
    // Make sure the category exists (guards against catalog typos).
    getCategory(record.identity.categoryId);
    return record;
  },
};

/** Maps the rule-based grade onto the shared overall-condition values used by list rows. */
const gradeToConditionValue = (grade: string) =>
  ({ Excellent: 'excellent', Good: 'good', Fair: 'fair', 'Needs repair': 'poor' })[grade] ?? 'good';

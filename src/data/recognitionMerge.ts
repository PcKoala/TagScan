import type { ItemSubmission, ScanRecord } from '@/domain/scan';

/**
 * Pure rules for combining Gemini's photo recognition with the user's input and
 * the (still simulated) price estimate. No React / Supabase imports, so it can
 * be unit-tested directly.
 *
 *   • The category is the user's choice. Recognition never changes it.
 *   • What the user typed wins over what Gemini guessed (model, year).
 *   • Recognition only counts when it's confident enough and matches the category.
 *   • Everything is labelled: AI-identified item, simulated prices.
 */

export interface Recognition {
  matchesCategory: boolean;
  productType: string;
  brand: string;
  name: string;
  model: string;
  year: string;
  storage: string;
  color: string;
  visibleCondition: string;
  /** 0–1 */
  confidence: number;
}

/** Below this, the photo identification isn't used for the item's name. */
export const MIN_CONFIDENCE = 0.5;

export const isUsable = (r: Recognition | null | undefined): boolean =>
  !!r && r.matchesCategory && r.confidence >= MIN_CONFIDENCE && r.name.trim() !== '';

/**
 * The text the mock estimator matches against: the user's words plus what the
 * photo showed, so a photo of an iPhone finds the iPhone reference price even
 * if the description is vague. Only used for estimating; the stored submission
 * stays exactly what the user entered.
 */
export function enrichForEstimate(submission: ItemSubmission, r: Recognition | null): ItemSubmission {
  if (!r || !isUsable(r)) return submission;
  const recognized = [r.brand, r.name, r.model].filter(Boolean).join(' ');
  const extras = { ...(submission.extras ?? {}) };
  if (r.storage && extras.storage === undefined) extras.storage = r.storage;
  if (r.brand && extras.brand === undefined) extras.brand = r.brand;
  return {
    ...submission,
    description: [submission.description, recognized].filter((s) => s.trim()).join(' '),
    extras,
  };
}

const pct = (n: number) => `${Math.round(n * 100)}%`;

/**
 * Applies recognition to the estimated record. `original` is the user's own
 * submission, restored on the record. `unavailable` explains a skipped step.
 */
export function applyRecognition(
  record: ScanRecord,
  original: ItemSubmission,
  r: Recognition | null,
  unavailable?: string,
): ScanRecord {
  const result = record.result;
  const notes = [...(result?.dataQuality.notes ?? [])];
  let uncertain = result?.dataQuality.uncertain ?? false;
  let identity = record.identity;

  if (r && isUsable(r)) {
    const userModel = original.model?.trim();
    const specs = { ...identity.specs };
    if (r.storage && specs.storage === undefined) specs.storage = r.storage;
    if (r.color && specs.color === undefined) specs.color = r.color;
    if (!original.year && /^\d{4}$/.test(r.year)) specs.year = Number(r.year);
    identity = {
      ...identity,
      categoryId: original.categoryId, // never changed by recognition
      productType: r.productType || identity.productType,
      name: r.name,
      brand: r.brand || identity.brand,
      model: userModel || r.model || identity.model,
      specs,
      confidence: r.confidence,
      userEdited: !!userModel,
    };
    notes.unshift(`Item identified from your photo by Gemini AI (confidence ${pct(r.confidence)}).`);
    if (r.visibleCondition) notes.push(`Visible in the photo (AI): ${r.visibleCondition}`);
    if (r.confidence < 0.75) uncertain = true;
  } else if (r && !r.matchesCategory) {
    notes.unshift('The photo may not match the category you chose, so it was identified from your description only.');
    uncertain = true;
  } else if (r) {
    notes.unshift(`Gemini AI wasn’t sure what the photo shows (confidence ${pct(r.confidence)}), so your description was used.`);
    uncertain = true;
  } else if (unavailable) {
    notes.unshift(unavailable);
  }

  return {
    ...record,
    identity,
    submission: original,
    result: result ? { ...result, dataQuality: { uncertain, notes } } : result,
  };
}

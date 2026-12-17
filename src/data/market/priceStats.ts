import type { ItemSubmission } from '@/domain/scan';
import type { Recognition } from '../recognitionMerge';

/** Pure price and query rules (no React / Supabase), so they can be tested directly. */
export interface MarketListing {
  title: string;
  price: number;
  url: string;
  /** Photo from the listing's own page, https only; absent when it can't be tied to this listing. */
  imageUrl?: string;
  /** Same model but possibly another storage, RAM, year or iBox/ex-inter (second, looser search step). */
  similar?: boolean;
}

/** exact: listings of the item's own variant; similar: other variants of the same model were used. */
export type MarketMatch = 'exact' | 'similar';

export const MIN_LISTINGS = 3;

export const roundPrice = (n: number) => {
  const step = n < 1_000_000 ? 10_000 : n < 10_000_000 ? 50_000 : n < 50_000_000 ? 100_000 : 500_000;
  return Math.round(n / step) * step;
};

/** Median and the middle half of the prices; null if there are too few. */
export function priceStats(listings: MarketListing[]) {
  if (listings.length < MIN_LISTINGS) return null;
  const p = listings.map((l) => l.price).sort((a, b) => a - b);
  const at = (q: number) => {
    const i = (p.length - 1) * q;
    return p[Math.floor(i)] + (p[Math.ceil(i)] - p[Math.floor(i)]) * (i - Math.floor(i));
  };
  return { median: at(0.5), low: at(0.25), high: at(0.75) };
}

/** Lowercase letters and digits only, so "GF65" and "GF 65" compare equal. */
const squashed = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Joins parts, skipping one already contained in the text so far (ignoring spacing and
 * punctuation) and replacing the text so far when a part contains all of it.
 */
function joinUnique(parts: unknown[]): string {
  let words: string[] = [];
  for (const part of parts) {
    const t = String(part ?? '').trim();
    const so = squashed(words.join(' '));
    if (!squashed(t) || so.includes(squashed(t))) continue;
    words = so && squashed(t).includes(so) ? [t] : [...words, t];
  }
  return words.join(' ');
}

/** Brand + product name / model, without storage or year. */
export function modelQuery(submission: ItemSubmission, recognition: Recognition | null): string {
  const typed = submission.model?.trim();
  const core = recognition
    ? joinUnique([recognition.name, typed || recognition.model])
    : joinUnique([typed || submission.description.trim().split('\n')[0].slice(0, 80)]);
  const brand = String(submission.extras?.brand ?? recognition?.brand ?? '').trim();
  return joinUnique([brand && !squashed(core).includes(squashed(brand)) ? brand : '', core]).slice(0, 80);
}

/**
 * What to search for: brand + the recognised product or the user's own words, plus storage.
 * The year is added for vehicles and other goods, not for electronics (listings rarely state it).
 */
export function itemQuery(submission: ItemSubmission, recognition: Recognition | null): string {
  const storage = submission.extras?.storage ?? recognition?.storage ?? '';
  const year = submission.categoryId === 'electronics' ? '' : (submission.year ?? '');
  return joinUnique([modelQuery(submission, recognition), storage, year]).slice(0, 120);
}

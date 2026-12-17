import type { ItemSubmission } from '@/domain/scan';
import type { Recognition } from '../recognitionMerge';

/** Pure price and query rules (no React / Supabase), so they can be tested directly. */
export interface MarketListing {
  title: string;
  price: number;
  url: string;
  /** Photo from the listing's own page, https only; absent when it can't be tied to this listing. */
  imageUrl?: string;
}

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

/** What to search for: the recognised product if usable, else the user's own words, plus storage and year. */
export function itemQuery(submission: ItemSubmission, recognition: Recognition | null): string {
  const typed = submission.model?.trim();
  const base = recognition
    ? [recognition.name, typed ?? recognition.model]
    : [typed, typed ? '' : submission.description.trim().split('\n')[0].slice(0, 80)];
  const words: string[] = [];
  for (const part of [...base, String(submission.extras?.storage ?? recognition?.storage ?? ''), String(submission.year ?? '')]) {
    const t = part?.trim();
    if (t && !words.join(' ').toLowerCase().includes(t.toLowerCase())) words.push(t);
  }
  return words.join(' ').slice(0, 120);
}

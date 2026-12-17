import { FunctionsHttpError } from '@supabase/supabase-js';
import type { ItemSubmission } from '@/domain/scan';
import { supabase } from '@/lib/supabase';
import { ScanSaveError } from '../supabaseScanRepository';
import type { MarketListing, MarketMatch } from './priceStats';

/** Real marketplace listings from the analyze-scan function. API keys stay on the server. */
export async function researchMarket(item: string, categoryId: ItemSubmission['categoryId'], modelQuery = '') {
  const { data, error } = await supabase.functions.invoke('analyze-scan', {
    body: { action: 'research', item, model_query: modelQuery, category_id: categoryId },
  });
  if (error || !data?.ok) {
    const body = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
    throw new ScanSaveError(body?.error ?? 'internal', body?.message ?? 'Couldn’t search prices. Check your connection and try again.');
  }
  const match: MarketMatch = data.match === 'similar' ? 'similar' : 'exact';
  return { listings: data.listings as MarketListing[], match, retrievedAt: data.retrieved_at as string };
}

import { FunctionsHttpError } from '@supabase/supabase-js';
import type { ItemSubmission } from '@/domain/scan';
import { supabase } from '@/lib/supabase';
import { ScanSaveError } from '../supabaseScanRepository';
import type { MarketListing } from './priceStats';

/** Real marketplace listings from the analyze-scan function. API keys stay on the server. */
export async function researchMarket(item: string, categoryId: ItemSubmission['categoryId']) {
  const { data, error } = await supabase.functions.invoke('analyze-scan', {
    body: { action: 'research', item, category_id: categoryId },
  });
  if (error || !data?.ok) {
    const body = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null;
    throw new ScanSaveError(body?.error ?? 'internal', body?.message ?? 'Couldn’t search prices. Check your connection and try again.');
  }
  return { listings: data.listings as MarketListing[], retrievedAt: data.retrieved_at as string };
}

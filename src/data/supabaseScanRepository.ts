import { FunctionsHttpError } from '@supabase/supabase-js';
import type { ConditionValue, ItemSubmission, PriceResult, ProductIdentity, ScanRecord, ScanStats } from '@/domain/scan';
import { supabase } from '@/lib/supabase';
import { uploadScanPhotos } from '@/lib/uploadScanPhotos';
import type { DeletedScan, SaveOutcome, ScanRepository } from './localScanStore';

/**
 * Scans in Supabase (Step 2). Same interface as before, so screens don't change.
 *
 *   read      public.scans through RLS, also filtered by the owner's id
 *   stats     scan_stats()  (counts only auth.uid()'s visible, priced scans)
 *   create    upload photos → analyze-scan Edge Function (claim_scan + finish_scan)
 *   save/del  update saved / deleted_at (the only columns clients may change)
 *
 * The app's record id is the scan's client_ref (= ScanDraft.id), unique per user.
 * Guests (no owner) read nothing and can't write.
 */

const COLUMNS =
  'client_ref, category_id, description, model, year, defects, extras, photo_paths, status, identity, result, saved, created_at, updated_at';
const SIGNED_URL_SECONDS = 60 * 60;
const emptyStats: ScanStats = { totalScans: 0, savedItems: 0, recentScans: 0 };

interface ScanRow {
  client_ref: string;
  category_id: ItemSubmission['categoryId'];
  description: string;
  model: string | null;
  year: number | null;
  defects: string;
  extras: Record<string, string | number>;
  photo_paths: string[];
  status: string;
  identity: (ProductIdentity & { condition?: Record<string, ConditionValue> }) | null;
  result: PriceResult | null;
  saved: boolean;
  created_at: string;
  updated_at: string;
}

/** A readable error for the Scanning screen. */
export class ScanSaveError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

const requestId = () => `req_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

export function createSupabaseScanRepository() {
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  let owner: string | null = null;

  // Signed photo URLs, reused until shortly before they expire.
  const urlCache = new Map<string, { url: string; expires: number }>();
  const signUrls = async (paths: string[]) => {
    const now = Date.now();
    const missing = paths.filter((p) => (urlCache.get(p)?.expires ?? 0) < now + 5 * 60_000);
    if (missing.length) {
      const { data } = await supabase.storage.from('scan-photos').createSignedUrls(missing, SIGNED_URL_SECONDS);
      for (const item of data ?? []) {
        if (item.path && item.signedUrl) urlCache.set(item.path, { url: item.signedUrl, expires: now + SIGNED_URL_SECONDS * 1000 });
      }
    }
    return (p: string) => urlCache.get(p)?.url ?? '';
  };

  const toRecord = (row: ScanRow, urlFor: (p: string) => string): ScanRecord => {
    const { condition, ...identity } = row.identity ?? ({} as NonNullable<ScanRow['identity']>);
    return {
      id: row.client_ref,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      status: 'completed',
      photos: row.photo_paths.map((path, i) => ({
        id: path.split('/').pop()?.replace(/\.jpg$/, '') ?? `photo_${i}`,
        uri: urlFor(path),
        isPrimary: i === 0,
      })),
      identity: identity as ProductIdentity,
      condition: condition ?? {},
      submission: {
        categoryId: row.category_id,
        description: row.description,
        model: row.model ?? undefined,
        year: row.year ?? undefined,
        defects: row.defects,
        extras: row.extras,
      },
      result: row.result ?? undefined,
      saved: row.saved,
    };
  };

  /** Rows for the current owner; empty if the owner changed meanwhile (stale). */
  const fetchRows = async (clientRef?: string): Promise<ScanRecord[]> => {
    const uid = owner;
    if (!uid) return [];
    let query = supabase
      .from('scans')
      .select(COLUMNS)
      .eq('user_id', uid) // defense in depth; RLS already limits rows to auth.uid()
      .is('deleted_at', null)
      .not('result', 'is', null)
      .order('created_at', { ascending: false });
    if (clientRef) query = query.eq('client_ref', clientRef);
    const { data, error } = await query.returns<ScanRow[]>();
    if (error) throw error;
    if (owner !== uid) return [];
    const urlFor = await signUrls(data.flatMap((r) => r.photo_paths));
    return data.map((r) => toRecord(r, urlFor));
  };

  const requireOwner = () => {
    if (!owner) throw new ScanSaveError('unauthorized', 'Sign in to save scans.');
    return owner;
  };

  const repository: ScanRepository = {
    list: () => fetchRows(),
    get: async (id) => (await fetchRows(id))[0],
    stats: async () => {
      const uid = owner;
      if (!uid) return emptyStats;
      const { data, error } = await supabase.rpc('scan_stats');
      if (error) throw error;
      if (owner !== uid) return emptyStats;
      const row = (Array.isArray(data) ? data[0] : data) as
        | { total_scans: number; saved_items: number; recent_scans: number }
        | undefined;
      return {
        totalScans: Number(row?.total_scans ?? 0),
        savedItems: Number(row?.saved_items ?? 0),
        recentScans: Number(row?.recent_scans ?? 0),
      };
    },

    // Create (or re-run) a scan on the server.
    upsert: async (record) => {
      const uid = requireOwner();
      if (!record.submission || !record.result) throw new ScanSaveError('invalid_input', 'The scan is incomplete.');
      const photoPaths = await uploadScanPhotos(uid, record.id, record.photos);
      const { error } = await supabase.functions.invoke('analyze-scan', {
        body: {
          client_ref: record.id,
          request_id: requestId(),
          submission: record.submission,
          photo_paths: photoPaths,
          identity: record.identity,
          condition: record.condition,
          result: record.result,
        },
      });
      if (error) {
        let code = 'internal';
        let message = 'Couldn’t save your scan. Check your connection and try again.';
        if (error instanceof FunctionsHttpError) {
          const body = await error.context.json().catch(() => null);
          if (body?.error) code = body.error;
          if (body?.message) message = body.message;
        }
        throw new ScanSaveError(code, message);
      }
      notify();
    },

    setSaved: async (id, saved): Promise<SaveOutcome> => {
      const uid = requireOwner();
      const { data, error } = await supabase
        .from('scans')
        .update({ saved })
        .eq('user_id', uid)
        .eq('client_ref', id)
        .select('saved')
        .maybeSingle();
      // The DB's unique "one saved copy per item" index.
      if (error?.code === '23505') return 'already-saved';
      if (error) throw error;
      if (!data) return 'unsaved';
      notify();
      return saved ? 'saved' : 'unsaved';
    },

    remove: async (id): Promise<DeletedScan | undefined> => {
      const uid = requireOwner();
      const record = (await fetchRows(id))[0];
      if (!record) return undefined;
      // The server clock sets the time (trigger); only switching it on matters.
      const { error } = await supabase
        .from('scans')
        .update({ deleted_at: new Date().toISOString() })
        .eq('user_id', uid)
        .eq('client_ref', id);
      if (error) throw error;
      notify();
      return { record };
    },

    restore: async ({ record }) => {
      const uid = requireOwner();
      const { error } = await supabase.from('scans').update({ deleted_at: null }).eq('user_id', uid).eq('client_ref', record.id);
      if (error) throw error;
      notify();
    },

    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  const setOwner = (userId: string | null) => {
    if (userId === owner) return;
    owner = userId;
    urlCache.clear(); // never reuse another user's signed URLs
    notify();
  };

  return { repository, setOwner };
}

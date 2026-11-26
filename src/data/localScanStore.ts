import type { ScanRecord, ScanStats } from '@/domain/scan';

/**
 * Per-user, on-device scan storage (Step 1 of scan ownership).
 *
 * Pure logic with an injected key-value store, so it can be unit-tested without
 * React Native. `scanRepository.ts` wires it to AsyncStorage.
 *
 *   owner = user id  → that user's own store, key `tagscan.scans.v2.<userId>`
 *   owner = null     → guest: always empty, writes refused
 *
 * Accounts never share a key, and there is no seed/demo data: every account
 * starts empty. This is still device-only mock storage, not Supabase.
 */

export type SaveOutcome = 'saved' | 'already-saved' | 'unsaved';

/** What `remove` hands back, so `restore` can put the record back exactly as it was. */
export interface DeletedScan {
  record: ScanRecord;
}

export interface ScanRepository {
  list(): Promise<ScanRecord[]>;
  get(id: string): Promise<ScanRecord | undefined>;
  stats(): Promise<ScanStats>;
  /** Insert or replace a scan by id (re-running the same scan never duplicates it). */
  upsert(record: ScanRecord): Promise<void>;
  /** Save or unsave. Saving an item that matches one already saved returns 'already-saved'. */
  setSaved(id: string, saved: boolean): Promise<SaveOutcome>;
  /** Delete a scan (from History, and so from Saved too). Returns undefined if it's already gone. */
  remove(id: string): Promise<DeletedScan | undefined>;
  /** Undo a `remove`. Idempotent: restoring twice never duplicates the record. */
  restore(deleted: DeletedScan): Promise<void>;
  /** Called after any change (or owner switch), so screens can refresh. */
  subscribe(listener: () => void): () => void;
}

/** The slice of AsyncStorage this needs. */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export const scanStorageKey = (userId: string) => `tagscan.scans.v2.${userId}`;

/** The old single shared key (Phase 01). Never read: ownership can't be proven. */
export const LEGACY_SHARED_SCANS_KEY = 'tagscan.scans.v1';

/**
 * Deletes the legacy shared scans key, and only that key. Removing a missing
 * key does nothing, so it is safe on every start; it never throws (failures
 * are reported, then simply retried on the next start).
 */
export async function removeLegacySharedScans(
  kv: Pick<KeyValueStore, 'getItem'> & { removeItem(key: string): Promise<void> },
): Promise<'removed' | 'absent' | 'failed'> {
  try {
    if ((await kv.getItem(LEGACY_SHARED_SCANS_KEY)) === null) return 'absent';
    await kv.removeItem(LEGACY_SHARED_SCANS_KEY);
    return 'removed';
  } catch {
    return 'failed';
  }
}

const THIRTY_DAYS = 30 * 24 * 3_600_000;
const emptyStats: ScanStats = { totalScans: 0, savedItems: 0, recentScans: 0 };

/** Two scans describe the same item if their name, model, year and defects match. */
const fingerprint = (r: ScanRecord) =>
  [r.identity.name, r.identity.model, r.submission?.year ?? r.identity.specs.year, r.submission?.defects]
    .map((v) => String(v ?? '').trim().toLowerCase())
    .join('|');

interface UserStore {
  list(): Promise<ScanRecord[]>;
  upsert(record: ScanRecord): Promise<void>;
  setSaved(id: string, saved: boolean): Promise<SaveOutcome>;
  remove(id: string): Promise<DeletedScan | undefined>;
  restore(deleted: DeletedScan): Promise<void>;
}

/** One user's scans, persisted under that user's own key. */
function createUserStore(kv: KeyValueStore, key: string, onChange: () => void): UserStore {
  let scans: ScanRecord[] = [];
  const ready: Promise<void> = kv
    .getItem(key)
    .then((raw) => {
      const parsed = raw ? (JSON.parse(raw) as { scans?: ScanRecord[] }) : null;
      if (Array.isArray(parsed?.scans)) scans = parsed.scans;
    })
    .catch(() => {
      // Unreadable storage: start empty rather than crash.
    });

  const persist = async () => {
    await kv.setItem(key, JSON.stringify({ scans })).catch(() => {});
    onChange();
  };
  const sorted = () => [...scans].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    list: async () => {
      await ready;
      return sorted();
    },
    upsert: async (record) => {
      await ready;
      scans = [record, ...scans.filter((r) => r.id !== record.id)];
      await persist();
    },
    setSaved: async (id, saved) => {
      await ready;
      const target = scans.find((r) => r.id === id);
      if (!target) return 'unsaved';
      if (saved) {
        // Duplicate guard: the same item (same details and defects) is already saved.
        if (target.saved || scans.some((r) => r.id !== id && r.saved && fingerprint(r) === fingerprint(target))) {
          return 'already-saved';
        }
      }
      scans = scans.map((r) => (r.id === id ? { ...r, saved, updatedAt: new Date().toISOString() } : r));
      await persist();
      return saved ? 'saved' : 'unsaved';
    },
    remove: async (id) => {
      await ready;
      const record = scans.find((r) => r.id === id);
      if (!record) return undefined;
      scans = scans.filter((r) => r.id !== id);
      await persist();
      return { record };
    },
    restore: async ({ record }) => {
      await ready;
      scans = [record, ...scans.filter((r) => r.id !== record.id)]; // keyed by id: never a second copy
      await persist();
    },
  };
}

/**
 * The repository the screens use. It follows the current owner: every call goes
 * to the signed-in user's store, guests get nothing. A read that started for one
 * owner and finishes after a switch returns empty (the switch triggers a reload).
 */
export function createOwnedScanRepository(kv: KeyValueStore, options: { latencyMs?: number } = {}) {
  const latency = options.latencyMs ?? 0;
  const wait = <T,>(value: T) =>
    latency > 0 ? new Promise<T>((resolve) => setTimeout(() => resolve(value), latency)) : Promise.resolve(value);

  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());

  let owner: string | null = null;
  let store: UserStore | null = null;

  const requireStore = () => {
    if (!store) throw new Error('Sign in to save scans.');
    return store;
  };

  /** Reads for the owner at call time; stale if the owner changed meanwhile. */
  const read = async (): Promise<ScanRecord[]> => {
    const s = store;
    if (!s) return [];
    const records = await s.list();
    return s === store ? records : [];
  };

  const repository: ScanRepository = {
    list: async () => wait(await read()),
    get: async (id) => (await read()).find((r) => r.id === id),
    stats: async () => {
      if (!store) return emptyStats;
      const records = await read();
      return wait({
        totalScans: records.length,
        savedItems: records.filter((r) => r.saved).length,
        recentScans: records.filter((r) => Date.now() - Date.parse(r.createdAt) < THIRTY_DAYS).length,
      });
    },
    // async, so a guest write is a rejected promise, never a synchronous throw.
    upsert: async (record) => requireStore().upsert(record),
    setSaved: async (id, saved) => requireStore().setSaved(id, saved),
    remove: async (id) => requireStore().remove(id),
    restore: async (deleted) => requireStore().restore(deleted),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  /** Point the repository at a user (or null for a guest). Screens reload. */
  const setOwner = (userId: string | null) => {
    if (userId === owner) return;
    owner = userId;
    store = userId ? createUserStore(kv, scanStorageKey(userId), notify) : null;
    notify();
  };

  return { repository, setOwner, getOwner: () => owner };
}

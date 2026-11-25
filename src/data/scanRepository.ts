import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ScanRecord, ScanStats } from '@/domain/scan';
import { mockScans } from './mockScans';

/**
 * Data access boundary. Screens talk only to this interface. Phase 01 has a
 * local implementation: the seed demo history plus your own completed scans
 * and saved flags, kept on the device with AsyncStorage. A later phase swaps in
 * a backend (e.g. Supabase) with the same shape.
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
  /**
   * Delete a scan (from History, and so from Saved too: saved is a flag on the
   * same record). Persisted at once. Returns undefined if it's already gone.
   */
  remove(id: string): Promise<DeletedScan | undefined>;
  /** Undo a `remove`. Idempotent: restoring twice never duplicates the record. */
  restore(deleted: DeletedScan): Promise<void>;
  /** Called after any change, so screens can refresh. Returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
}

const THIRTY_DAYS = 30 * 24 * 3_600_000;
const STORAGE_KEY = 'tagscan.scans.v1';

/** Fake network latency, so loading skeletons show the way they will with a real backend. */
const MOCK_LATENCY_MS = 600;
const wait = <T,>(value: T, ms = MOCK_LATENCY_MS) =>
  new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

interface PersistedState {
  /** Scans you completed on this device. */
  userScans: ScanRecord[];
  /** Saved flags you changed on seed demo scans. */
  savedOverrides: Record<string, boolean>;
  /** Seed demo scans you deleted (your own scans are removed from `userScans` instead). */
  deletedSeedIds: string[];
}

/** Two scans describe the same item if their name, model, year and defects match. */
const fingerprint = (r: ScanRecord) =>
  [r.identity.name, r.identity.model, r.submission?.year ?? r.identity.specs.year, r.submission?.defects]
    .map((v) => String(v ?? '').trim().toLowerCase())
    .join('|');

export const createLocalScanRepository = (seed: ScanRecord[]): ScanRepository => {
  // Older stored data has no `deletedSeedIds`; the spread on load keeps this default.
  let state: PersistedState = { userScans: [], savedOverrides: {}, deletedSeedIds: [] };
  const seedIds = new Set(seed.map((r) => r.id));
  const listeners = new Set<() => void>();

  const ready: Promise<void> = AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      if (raw) state = { ...state, ...(JSON.parse(raw) as PersistedState) };
    })
    .catch(() => {
      // Unreadable storage: start fresh rather than crash.
    });

  const persist = async () => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
    listeners.forEach((l) => l());
  };

  const all = (): ScanRecord[] =>
    [
      ...state.userScans,
      ...seed
        .filter((r) => !state.deletedSeedIds.includes(r.id))
        .map((r) => (r.id in state.savedOverrides ? { ...r, saved: state.savedOverrides[r.id] } : r)),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    list: async () => {
      await ready;
      return wait(all());
    },
    get: async (id) => {
      await ready;
      return all().find((r) => r.id === id);
    },
    stats: async () => {
      await ready;
      const records = all();
      return wait({
        totalScans: records.length,
        savedItems: records.filter((r) => r.saved).length,
        recentScans: records.filter((r) => Date.now() - Date.parse(r.createdAt) < THIRTY_DAYS).length,
      });
    },
    upsert: async (record) => {
      await ready;
      const others = state.userScans.filter((r) => r.id !== record.id);
      state = { ...state, userScans: [record, ...others] };
      await persist();
    },
    setSaved: async (id, saved) => {
      await ready;
      const records = all();
      const target = records.find((r) => r.id === id);
      if (!target) return 'unsaved';

      if (saved) {
        // Duplicate guard: the same item (same details and defects) is already saved.
        const twin = records.find((r) => r.id !== id && r.saved && fingerprint(r) === fingerprint(target));
        if (twin) return 'already-saved';
        if (target.saved) return 'already-saved';
      }

      if (state.userScans.some((r) => r.id === id)) {
        state = {
          ...state,
          userScans: state.userScans.map((r) => (r.id === id ? { ...r, saved, updatedAt: new Date().toISOString() } : r)),
        };
      } else {
        state = { ...state, savedOverrides: { ...state.savedOverrides, [id]: saved } };
      }
      await persist();
      return saved ? 'saved' : 'unsaved';
    },
    remove: async (id) => {
      await ready;
      const record = all().find((r) => r.id === id);
      if (!record) return undefined; // already deleted
      if (seedIds.has(id)) {
        // Saved override stays, so Undo brings the seed scan back with its saved state.
        state = { ...state, deletedSeedIds: [...state.deletedSeedIds, id] };
      } else {
        state = { ...state, userScans: state.userScans.filter((r) => r.id !== id) };
      }
      await persist();
      return { record };
    },
    restore: async ({ record }) => {
      await ready;
      if (seedIds.has(record.id)) {
        state = { ...state, deletedSeedIds: state.deletedSeedIds.filter((d) => d !== record.id) };
      } else {
        // Keyed by id: replaces any copy instead of adding a second one.
        state = { ...state, userScans: [record, ...state.userScans.filter((r) => r.id !== record.id)] };
      }
      await persist();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

/** Set to `true` to preview the empty states (no seed history). */
export const MOCK_EMPTY = false;

export const scanRepository: ScanRepository = createLocalScanRepository(MOCK_EMPTY ? [] : mockScans);

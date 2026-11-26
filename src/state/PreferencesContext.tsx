import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { profileRepository } from '@/data/profileRepository';
import {
  defaultSyncedPreferences,
  mergePatches,
  migrationPatch,
  type SyncedPreferences,
} from '@/data/profileSync';
import { useAuth } from './AuthContext';

/**
 * User preferences: display name, notifications, default category.
 *
 *   Guest      saved on this device (AsyncStorage), exactly as before.
 *   Signed in  saved in the account (public.profiles), so they follow the user
 *              across devices. The last-known copy is cached per user so the
 *              app starts offline; edits show at once and are written in the
 *              background. A failed write is kept and retried (next edit, app
 *              back in the foreground, or Retry).
 *
 * First sign-in (once per account): guest values are copied into the account,
 * only for fields the account still has at their defaults.
 */
export type Preferences = SyncedPreferences;

export const defaultPreferences: Preferences = defaultSyncedPreferences;

/** 'local' = guest. 'error' = the last sync failed (edits are kept and retried). */
export type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';

const GUEST_KEY = 'tagscan.preferences.v1';
const cacheKey = (uid: string) => `tagscan.profile.v1.${uid}`;
const pendingKey = (uid: string) => `tagscan.profile.pending.v1.${uid}`;

interface PreferencesContextValue {
  preferences: Preferences;
  /** False until preferences have been read (guest: storage; account: cache or server). */
  ready: boolean;
  update: (patch: Partial<Preferences>) => void;
  /** Guest: clears this device. Signed in: resets the account (all devices). */
  reset: () => void;
  syncStatus: SyncStatus;
  /** Changes each time a sync fails, so screens can show one message per failure. */
  syncFailure: number;
  retrySync: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

const readJson = async <T,>(key: string): Promise<T | null> => {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null; // corrupt or unreadable: ignore
  }
};
const writeJson = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});
const remove = (key: string) => AsyncStorage.removeItem(key).catch(() => {});

/** Keeps only known fields, so old stored data (e.g. a local email) is ignored. */
const pick = (p: Partial<Preferences> | null): Partial<Preferences> => {
  const out: Partial<Preferences> = {};
  if (typeof p?.displayName === 'string') out.displayName = p.displayName;
  if (typeof p?.notifications === 'boolean') out.notifications = p.notifications;
  if (typeof p?.defaultCategory === 'string') out.defaultCategory = p.defaultCategory;
  return out;
};

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.id ?? null;

  // ── Guest preferences (this device) ───────────────────────────────────────
  const [guest, setGuest] = useState<Preferences>(defaultPreferences);
  const [guestReady, setGuestReady] = useState(false);
  const guestRef = useRef(guest);

  useEffect(() => {
    readJson<Partial<Preferences>>(GUEST_KEY).then((stored) => {
      const next = { ...defaultPreferences, ...pick(stored) };
      guestRef.current = next;
      setGuest(next);
      setGuestReady(true);
    });
  }, []);

  // ── Account preferences (public.profiles) ─────────────────────────────────
  // Keyed by user id, so a sign-out or account switch never shows stale values.
  const [account, setAccount] = useState<{ uid: string; prefs: Preferences } | null>(null);
  const [status, setSyncStatus] = useState<SyncStatus>('synced');
  const [syncFailure, setSyncFailure] = useState(0);
  const uidRef = useRef(uid);
  const pendingRef = useRef<Partial<Preferences> | null>(null);
  const migratedRef = useRef(false);
  const runningRef = useRef(false);
  const againRef = useRef(false);

  /** One round trip: send queued edits (or fetch), then the one-time migration. */
  const syncOnce = useCallback(async (id: string) => {
    const sending = pendingRef.current;
    let server = sending ? await profileRepository.update(id, sending) : await profileRepository.get(id);
    if (uidRef.current !== id) return; // signed out / switched meanwhile
    if (sending && pendingRef.current === sending) {
      pendingRef.current = null; // nothing newer was queued while sending
      remove(pendingKey(id));
    }

    if (!migratedRef.current) {
      if (await profileRepository.isMigrated()) {
        migratedRef.current = true;
      } else {
        // Account values that aren't default win; queued edits count as set.
        const base = { ...server, ...(pendingRef.current ?? {}) };
        const patch = migrationPatch(base, guestRef.current);
        if (Object.keys(patch).length) server = await profileRepository.update(id, patch);
        await profileRepository.markMigrated(); // after the copy, so a failure retries it
        migratedRef.current = true;
      }
    }
    if (uidRef.current !== id) return;

    const shown = { ...server, ...(pendingRef.current ?? {}) };
    setAccount({ uid: id, prefs: shown });
    writeJson(cacheKey(id), shown);
  }, []);

  /** Runs syncs one at a time; a request during a sync runs once more after it. */
  const requestSyncRef = useRef<() => void>(() => {});
  const requestSync = useCallback(() => {
    const id = uidRef.current;
    if (!id) return;
    if (runningRef.current) {
      againRef.current = true;
      return;
    }
    runningRef.current = true;
    setSyncStatus('syncing');
    (async () => {
      try {
        do {
          againRef.current = false;
          await syncOnce(id);
        } while (againRef.current && uidRef.current === id);
        if (uidRef.current === id) setSyncStatus('synced');
      } catch {
        if (uidRef.current === id) {
          setSyncStatus('error');
          setSyncFailure((n) => n + 1);
          // Nothing cached and nothing fetched: show defaults plus local edits.
          setAccount((prev) =>
            prev?.uid === id ? prev : { uid: id, prefs: { ...defaultPreferences, ...(pendingRef.current ?? {}) } },
          );
        }
      } finally {
        runningRef.current = false;
        // A request queued for another account (fast sign-out / sign-in) runs now.
        if (againRef.current) requestSyncRef.current();
      }
    })();
  }, [syncOnce]);
  useEffect(() => {
    requestSyncRef.current = requestSync;
  }, [requestSync]);

  // Sign in / out / switch account.
  useEffect(() => {
    const previous = uidRef.current;
    uidRef.current = uid;
    if (previous && previous !== uid) remove(cacheKey(previous)); // don't keep a signed-out user's name around
    pendingRef.current = null;
    migratedRef.current = false;

    if (!uid || !guestReady) return; // the migration needs the guest values

    let active = true;
    Promise.all([readJson<Partial<Preferences>>(cacheKey(uid)), readJson<Partial<Preferences>>(pendingKey(uid))]).then(
      ([cached, pending]) => {
        if (!active || uidRef.current !== uid) return;
        // Unsaved edits from an earlier run, plus any made while reading.
        if (pending) pendingRef.current = mergePatches(pick(pending), pendingRef.current ?? {});
        if (cached) setAccount({ uid, prefs: { ...defaultPreferences, ...pick(cached), ...(pendingRef.current ?? {}) } });
        requestSync();
      },
    );
    return () => {
      active = false;
    };
  }, [uid, guestReady, requestSync]);

  // Back in the foreground: pick up changes from other devices, retry failures.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && uidRef.current) requestSync();
    });
    return () => sub.remove();
  }, [requestSync]);

  // ── Public API ────────────────────────────────────────────────────────────
  const update = useCallback(
    (patch: Partial<Preferences>) => {
      const id = uidRef.current;
      if (!id) {
        setGuest((prev) => {
          const next = { ...prev, ...patch };
          guestRef.current = next;
          writeJson(GUEST_KEY, next);
          return next;
        });
        return;
      }
      pendingRef.current = mergePatches(pendingRef.current, patch);
      writeJson(pendingKey(id), pendingRef.current);
      setAccount((prev) => {
        const next = { ...(prev?.uid === id ? prev.prefs : defaultPreferences), ...patch };
        writeJson(cacheKey(id), next);
        return { uid: id, prefs: next };
      });
      requestSync();
    },
    [requestSync],
  );

  const reset = useCallback(() => {
    if (uidRef.current) {
      update(defaultPreferences); // written to the account, so every device gets it
      return;
    }
    guestRef.current = defaultPreferences;
    setGuest(defaultPreferences);
    remove(GUEST_KEY);
  }, [update]);

  const accountPrefs = uid && account?.uid === uid ? account.prefs : null;
  const syncStatus: SyncStatus = uid ? status : 'local';
  const preferences = uid ? (accountPrefs ?? defaultPreferences) : guest;
  const ready = uid ? accountPrefs !== null || syncStatus === 'error' : guestReady;

  const value = useMemo(
    () => ({ preferences, ready, update, reset, syncStatus, syncFailure, retrySync: requestSync }),
    [preferences, ready, update, reset, syncStatus, syncFailure, requestSync],
  );

  return <PreferencesContext value={value}>{children}</PreferencesContext>;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = use(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used inside PreferencesProvider');
  return ctx;
}

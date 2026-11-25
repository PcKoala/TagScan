import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CategoryId } from '@/domain/categories';

/**
 * Local user preferences, saved on the device with AsyncStorage.
 * There's no account or sync yet. A later phase can back this with the user's
 * profile without changing screens.
 */
export interface Preferences {
  displayName: string;
  email: string;
  notifications: boolean;
  /** Category the condition form starts with. 'ask' means the user picks every time. */
  defaultCategory: CategoryId | 'ask';
}

export const defaultPreferences: Preferences = {
  displayName: '',
  email: '',
  notifications: true,
  defaultCategory: 'ask',
};

const STORAGE_KEY = 'tagscan.preferences.v1';

interface PreferencesContextValue {
  preferences: Preferences;
  /** False until saved preferences have been read from storage. */
  ready: boolean;
  update: (patch: Partial<Preferences>) => void;
  reset: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setPreferences({ ...defaultPreferences, ...(JSON.parse(raw) as Partial<Preferences>) });
      })
      .catch(() => {
        // Corrupt or unreadable storage: keep the defaults.
      })
      .finally(() => setReady(true));
  }, []);

  const persist = useCallback((next: Preferences) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const update = useCallback(
    (patch: Partial<Preferences>) =>
      setPreferences((prev) => {
        const next = { ...prev, ...patch };
        persist(next);
        return next;
      }),
    [persist],
  );

  const reset = useCallback(() => {
    setPreferences(defaultPreferences);
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  }, []);

  const value = useMemo(() => ({ preferences, ready, update, reset }), [preferences, ready, update, reset]);

  return <PreferencesContext value={value}>{children}</PreferencesContext>;
}

export function usePreferences(): PreferencesContextValue {
  const ctx = use(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used inside PreferencesProvider');
  return ctx;
}

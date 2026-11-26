import type { CategoryId } from '@/domain/categories';

/**
 * Pure rules for syncing preferences with `public.profiles`. No React, no
 * Supabase, no imports with side effects, so it can be unit-tested directly.
 */

/** The preferences that live in the account (one column each). */
export interface SyncedPreferences {
  displayName: string;
  notifications: boolean;
  /** 'ask' in the app = null in the database. */
  defaultCategory: CategoryId | 'ask';
}

/** Columns a signed-in user may update (matches the column grants). */
export interface ProfileRow {
  display_name: string;
  default_category: CategoryId | null;
  notifications_enabled: boolean;
}

export const PROFILE_COLUMNS = 'display_name, default_category, notifications_enabled';

/** Same as the column defaults in the profiles table. */
export const defaultSyncedPreferences: SyncedPreferences = {
  displayName: '',
  notifications: true,
  defaultCategory: 'ask',
};

/** Matches the profiles.display_name check (≤ 60 characters). */
export const MAX_DISPLAY_NAME = 60;

export const fromRow = (row: ProfileRow): SyncedPreferences => ({
  displayName: row.display_name ?? '',
  notifications: row.notifications_enabled ?? true,
  defaultCategory: row.default_category ?? 'ask',
});

/** Only the fields present in the patch become columns. */
export function toRow(patch: Partial<SyncedPreferences>): Partial<ProfileRow> {
  const row: Partial<ProfileRow> = {};
  if (patch.displayName !== undefined) row.display_name = patch.displayName.trim().slice(0, MAX_DISPLAY_NAME);
  if (patch.notifications !== undefined) row.notifications_enabled = patch.notifications;
  if (patch.defaultCategory !== undefined) row.default_category = patch.defaultCategory === 'ask' ? null : patch.defaultCategory;
  return row;
}

const KEYS = ['displayName', 'notifications', 'defaultCategory'] as const;

const isDefault = (p: SyncedPreferences, k: (typeof KEYS)[number]) =>
  k === 'displayName' ? p.displayName.trim() === '' : p[k] === defaultSyncedPreferences[k];

/**
 * First sign-in: copy guest values into the account, but only where the
 * account still has the default and the guest changed it. Account values that
 * aren't default always win.
 */
export function migrationPatch(account: SyncedPreferences, guest: SyncedPreferences): Partial<SyncedPreferences> {
  const patch: Partial<SyncedPreferences> = {};
  for (const k of KEYS) {
    if (isDefault(account, k) && !isDefault(guest, k)) {
      (patch as Record<string, unknown>)[k] = k === 'displayName' ? guest.displayName.trim() : guest[k];
    }
  }
  return patch;
}

/** Merges queued (unsaved) edits, later ones winning. */
export const mergePatches = (
  a: Partial<SyncedPreferences> | null,
  b: Partial<SyncedPreferences>,
): Partial<SyncedPreferences> => ({ ...(a ?? {}), ...b });

/** user_metadata flag: set once the guest → account copy has been done. */
export const MIGRATION_FLAG = 'tagscan_prefs_migrated';

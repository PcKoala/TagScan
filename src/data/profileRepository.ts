import { supabase } from '@/lib/supabase';
import {
  fromRow,
  MIGRATION_FLAG,
  PROFILE_COLUMNS,
  toRow,
  type ProfileRow,
  type SyncedPreferences,
} from './profileSync';

/**
 * The signed-in user's profile in Supabase (`public.profiles`).
 *
 * RLS limits every call to the caller's own row, and the column grants allow
 * updating only display_name, default_category and notifications_enabled.
 * The row itself is created by the on_auth_user_created trigger.
 */
export interface ProfileRepository {
  get(userId: string): Promise<SyncedPreferences>;
  /** Saves the given fields and returns the stored values. */
  update(userId: string, patch: Partial<SyncedPreferences>): Promise<SyncedPreferences>;
  /** True once the one-time guest → account copy has run for this account. */
  isMigrated(): Promise<boolean>;
  markMigrated(): Promise<void>;
}

export const profileRepository: ProfileRepository = {
  async get(userId) {
    const { data, error } = await supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).single<ProfileRow>();
    if (error) throw error;
    return fromRow(data);
  },

  async update(userId, patch) {
    const { data, error } = await supabase
      .from('profiles')
      .update(toRow(patch))
      .eq('id', userId)
      .select(PROFILE_COLUMNS)
      .single<ProfileRow>(); // 0 rows (not yours / missing) is an error too
    if (error) throw error;
    return fromRow(data);
  },

  // Stored on the auth user (user_metadata), so it's per account, not per
  // device, and needs no schema change. Not security relevant.
  async isMigrated() {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    return data.user?.user_metadata?.[MIGRATION_FLAG] === true;
  },

  async markMigrated() {
    const { error } = await supabase.auth.updateUser({ data: { [MIGRATION_FLAG]: true } });
    if (error) throw error;
  },
};

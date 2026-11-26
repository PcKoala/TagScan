import AsyncStorage from '@react-native-async-storage/async-storage';
import { removeLegacySharedScans } from './localScanStore';
import { createSupabaseScanRepository } from './supabaseScanRepository';

/**
 * Data access boundary. Screens talk only to `scanRepository`.
 *
 * Step 2 (now): scans live in Supabase (public.scans + the scan-photos bucket),
 * owned by the signed-in user. Guests read nothing. Scans are created only by
 * the analyze-scan Edge Function. The earlier device-only stores are no longer
 * read (cloud history starts empty).
 */
export type { DeletedScan, SaveOutcome, ScanRepository } from './localScanStore';
export { ScanSaveError } from './supabaseScanRepository';

const cloud = createSupabaseScanRepository();

export const scanRepository = cloud.repository;

/** Called by the root layout whenever the signed-in user changes (null = guest). */
export const setScanOwner = cloud.setOwner;

// One-time cleanup (approved): delete the old shared Phase 01 scans key, whose
// ownership can't be verified. Only that exact key; runs once per app start,
// never blocks startup, and is a no-op once the key is gone.
removeLegacySharedScans(AsyncStorage).then((outcome) => {
  if (__DEV__ && outcome !== 'absent') console.info(`[scans] legacy shared key: ${outcome}`);
});

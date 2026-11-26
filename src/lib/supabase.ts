import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, processLock } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

/**
 * The one Supabase client for the app.
 *
 * Uses only the project URL and the PUBLISHABLE key (safe to ship: RLS protects
 * every row). Never put the service_role / secret key or AI keys in the app.
 * Guests have no session, so their requests run as `anon`, which has no access
 * to any TagScan table, function or Storage path.
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error(
    'Supabase is not configured. Copy .env.example to .env.local, fill in EXPO_PUBLIC_SUPABASE_URL and ' +
      'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, then restart Expo.',
  );
}

export const supabase = createClient(url, key, {
  auth: {
    storage: AsyncStorage, // the session survives app restarts
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false, // native app: no OAuth redirect in a URL
    lock: processLock,
  },
});

// Refresh the token only while the app is in the foreground (Supabase's React
// Native guidance). The browser handles this itself on web.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

// Per-weight imports, so only the 4 weights we use are bundled (not all 18).
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AnimatedSplash } from '@/components/brand/AnimatedSplash';
import { setScanOwner } from '@/data/scanRepository';
import { AuthProvider, useAuth } from '@/state/AuthContext';
import { PreferencesProvider } from '@/state/PreferencesContext';
import { ScanDraftProvider, useScanDraft } from '@/state/ScanDraftContext';
import { StyleSheet } from 'react-native';
import { colors, motion } from '@/theme';

SplashScreen.preventAutoHideAsync();

export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  // useFonts works in Expo Go. Each key becomes the fontFamily name used in typography tokens.
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });

  if (!loaded && !error) return null;

  return (
    // Gesture root for swipe interactions (History swipe-to-delete).
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <AuthProvider>
          <PreferencesProvider>
            {/* At the root, so Home's Upload can fill the draft before the scan stack opens */}
            <ScanDraftProvider>
              <StatusBar style="dark" />
              <RootStack />
            </ScanDraftProvider>
          </PreferencesProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Login on demand: Home and the tabs are public (History, Saved and Profile show
 * a guest state). The scan flow and stored results need a session, and the
 * sign-in modal is only reachable while signed out. Stack.Protected enforces
 * this for every way in, including deep links and direct router calls.
 */
function RootStack() {
  const { session, ready, pendingHref, setPendingHref } = useAuth();
  const { reset: resetDraft } = useScanDraft();
  const signedIn = !!session;
  const userId = session?.user.id ?? null;

  // Scans belong to the signed-in user: point the repository at their own store
  // (guests: none). A layout effect, so it runs before any screen's first load.
  useLayoutEffect(() => {
    setScanOwner(userId);
  }, [userId]);
  // The animated intro plays over Home on every cold start, then unmounts.
  const [introDone, setIntroDone] = useState(false);

  useEffect(() => {
    // The native splash (same blue, same tiny logo) hands over to the animated
    // intro once the saved session is known, so the first screen never flickers.
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  // After sign-in, continue to where the guest was going. The guard removes the
  // sign-in modal in the same update, so navigate on the next tick.
  useEffect(() => {
    if (!signedIn || !pendingHref) return;
    const t = setTimeout(() => {
      setPendingHref(null);
      router.push(pendingHref);
    }, 0);
    return () => clearTimeout(t);
  }, [signedIn, pendingHref, setPendingHref]);

  // Signed out (by the user or an expired session): drop any half-finished scan.
  // Only on the signed-in → signed-out transition (resetDraft changes identity
  // with every draft edit, so it's read through a ref).
  const resetDraftRef = useRef(resetDraft);
  useEffect(() => {
    resetDraftRef.current = resetDraft;
  });
  const wasSignedIn = useRef(signedIn);
  useEffect(() => {
    if (wasSignedIn.current && !signedIn) resetDraftRef.current();
    wasSignedIn.current = signedIn;
  }, [signedIn]);

  if (!ready) return null;

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          // Forward navigation is a push/slide (native default on iOS, matched on Android).
          animation: 'slide_from_right',
          animationDuration: motion.duration.slow,
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Protected guard={signedIn}>
          {/* The scan flow opens as its own modal stack: camera / upload → review → details → … */}
          <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="result/[id]" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="auth" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack.Protected>
        <Stack.Screen name="foundation" />
      </Stack>
      {!introDone && <AnimatedSplash onFinish={() => setIntroDone(true)} />}
    </>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });

// Per-weight imports, so only the 4 weights we use are bundled (not all 18).
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AnimatedSplash } from '@/components/brand/AnimatedSplash';
import { PreferencesProvider } from '@/state/PreferencesContext';
import { ScanDraftProvider } from '@/state/ScanDraftContext';
import { StyleSheet } from 'react-native';
import { colors, motion } from '@/theme';

SplashScreen.preventAutoHideAsync();

export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  // useFonts works in Expo Go. Each key becomes the fontFamily name used in typography tokens.
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  // The animated intro plays over Home on every cold start, then unmounts.
  const [introDone, setIntroDone] = useState(false);

  useEffect(() => {
    // The native splash (same blue, same tiny logo) hands over to the animated intro.
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    // Gesture root for swipe interactions (History swipe-to-delete).
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <PreferencesProvider>
          {/* At the root, so Home's Upload can fill the draft before the scan stack opens */}
          <ScanDraftProvider>
            <StatusBar style="dark" />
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
              {/* The scan flow opens as its own modal stack: camera / upload → review → details → … */}
              <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
              <Stack.Screen name="saved" />
              <Stack.Screen name="result/[id]" />
              <Stack.Screen name="foundation" />
            </Stack>
            {!introDone && <AnimatedSplash onFinish={() => setIntroDone(true)} />}
          </ScanDraftProvider>
        </PreferencesProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });

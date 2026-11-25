import { Tabs } from 'expo-router/js-tabs';
import { BottomNav } from '@/components/navigation/BottomNav';
import { colors } from '@/theme';

/**
 * Tab shell. Only Home, History and Profile are tabs. The center Scan button
 * in BottomNav opens the `/scan` modal stack, and Saved is a pushed screen.
 */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <BottomNav {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'fade', // tab switches fade (brief §3)
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="history" options={{ title: 'History' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}

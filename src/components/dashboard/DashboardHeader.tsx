import { router } from 'expo-router';
import { Settings } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Logo } from '@/components/brand/Logo';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { usePreferences } from '@/state/PreferencesContext';
import { spacing } from '@/theme';

const greeting = (hour: number) =>
  hour < 5 ? 'Good evening' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

/** Top of Home: logo, settings gear (opens Profile & Settings), and the welcome copy. */
export function DashboardHeader() {
  const { preferences } = usePreferences();
  const firstName = preferences.displayName.trim().split(/\s+/)[0];
  const hello = greeting(new Date().getHours());

  return (
    <View style={styles.root}>
      <View style={styles.bar}>
        <Logo size={36} />
        <IconButton
          icon={Settings}
          accessibilityLabel="Profile and settings"
          onPress={() => router.push('/profile')}
        />
      </View>
      <View style={styles.welcome}>
        <Text variant="title1" color="textHeading" accessibilityRole="header">
          {firstName ? `${hello}, ${firstName}` : hello}
        </Text>
        <Text variant="body" color="textMuted" style={styles.description}>
          See what your secondhand items are worth, based on real marketplace listings.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xxl, paddingTop: spacing.sm },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  welcome: { gap: spacing.xs + 2 },
  description: { maxWidth: 420 },
});

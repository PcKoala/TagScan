import Constants from 'expo-constants';
import { router } from 'expo-router';
import {
  AtSign,
  Bell,
  Bookmark,
  History,
  Info,
  LayoutGrid,
  LogIn,
  LogOut,
  RotateCcw,
  ShieldCheck,
  CloudOff,
  Sparkles,
  UserPlus,
  type LucideIcon,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { LogoMark } from '@/components/brand/Logo';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { ProfileCard } from '@/components/profile/ProfileCard';
import { categoryIcon } from '@/components/scan/CategoryIcon';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { Text } from '@/components/ui/Text';
import { Toast, type ToastMessage } from '@/components/ui/Toast';
import { categoryList } from '@/domain/categories';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { useScans } from '@/hooks/useScans';
import { useAuth } from '@/state/AuthContext';
import { usePreferences, type Preferences } from '@/state/PreferencesContext';
import { colors, spacing } from '@/theme';

// Built from the category registry, so new categories appear here automatically
const CATEGORY_OPTIONS: { value: Preferences['defaultCategory']; label: string; icon: LucideIcon }[] = [
  { value: 'ask', label: 'Ask each time', icon: Sparkles },
  ...categoryList.map((c) => ({ value: c.id, label: c.label, icon: categoryIcon(c.id) })),
];

/**
 * Profile & Settings: one screen (approved). The Home gear icon opens it too.
 * Preferences are saved on the device (PreferencesContext → AsyncStorage).
 * Guests get a sign-in card; signed-in users get their account and Sign out.
 */
export default function ProfileScreen() {
  const { preferences, update, reset, syncFailure, retrySync } = usePreferences();
  const { stats, loading } = useScans();
  const { user, signOut } = useAuth();
  const { openAuth } = useRequireAuth();
  const version = Constants.expoConfig?.version ?? '1.0.0';

  // One message per failed sync. Edits are kept and retried, so this is a notice, not an error screen.
  const [dismissedFailure, setDismissedFailure] = useState(0);
  const toast = useMemo<ToastMessage | null>(
    () =>
      user && syncFailure > dismissedFailure
        ? {
            id: syncFailure,
            text: 'Couldn’t save to your account. We’ll retry.',
            icon: CloudOff,
            action: { label: 'Retry', onPress: retrySync },
          }
        : null,
    [user, syncFailure, dismissedFailure, retrySync],
  );

  const confirmReset = () =>
    Alert.alert(
      'Reset preferences?',
      user
        ? 'Your name, default category and notification setting will be reset on all your devices.'
        : 'Your name and settings on this device will be cleared.',
      [
      { text: 'Cancel', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: reset },
      ],
    );

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'You can keep exploring TagScan as a guest. Sign in again to scan.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.navigate('/'); // back to Guest Home
        },
      },
    ]);

  const showEstimateInfo = () =>
    Alert.alert(
      'About price estimates',
      'TagScan compares your item with similar secondhand listings from marketplaces such as Shopee, Tokopedia and OLX. Estimates are price references, not guaranteed selling prices. TagScan is not a marketplace and never buys or sells items.',
    );

  return (
    <View style={styles.root}>
      <Screen>
        <ScreenHeader title="Profile" subtitle="Your details and app settings" />

        <View style={styles.sections}>
          {user ? (
            <ProfileCard />
          ) : (
            <Card padding="xl">
              <View style={styles.guest}>
                <LogoMark size={44} />
                <Text variant="title3" color="textHeading">
                  You’re browsing as a guest
                </Text>
                <Text variant="callout" color="textMuted">
                  Sign in or create a free account to scan items and keep your price checks.
                </Text>
                <View style={styles.guestActions}>
                  <Button label="Sign in" icon={LogIn} fullWidth onPress={() => openAuth('profile')} style={styles.flex} />
                  <Button
                    label="Create account"
                    icon={UserPlus}
                    variant="outline"
                    fullWidth
                    onPress={() => openAuth('profile', 'sign-up')}
                    style={styles.flex}
                  />
                </View>
              </View>
            </Card>
          )}

          <ListGroup title="Preferences">
            <ListRow
              icon={Bell}
              title="Notifications"
              subtitle={preferences.notifications ? 'Tips and price-check updates' : 'Off'}
              toggle={{ value: preferences.notifications, onChange: (v) => update({ notifications: v }) }}
            />
            <ListRow icon={LayoutGrid} title="Default category" subtitle="Pre-selected on Choose Category when you start a scan">
              <View style={styles.chips} accessibilityRole="radiogroup">
                {CATEGORY_OPTIONS.map((o) => (
                  <Chip
                    key={o.value}
                    size="sm"
                    label={o.label}
                    icon={o.icon}
                    selected={preferences.defaultCategory === o.value}
                    onPress={() => update({ defaultCategory: o.value })}
                  />
                ))}
              </View>
            </ListRow>
          </ListGroup>

          {user && (
            <ListGroup
              title="Your items"
              footer="Your scans are kept on this device for your account only. They aren’t synced to the cloud yet."
            >
              <ListRow
                icon={Bookmark}
                title="Saved items"
                value={loading ? '…' : String(stats.savedItems)}
                onPress={() => router.push('/saved')}
              />
              <ListRow
                icon={History}
                title="Scan history"
                value={loading ? '…' : String(stats.totalScans)}
                onPress={() => router.push('/history')}
              />
            </ListGroup>
          )}

          {user && (
            <ListGroup title="Account">
              <ListRow icon={AtSign} title="Signed in as" subtitle={user.email ?? 'Your account'} />
              <ListRow icon={LogOut} title="Sign out" tone="danger" onPress={confirmSignOut} />
            </ListGroup>
          )}

          <ListGroup
            title="About"
            footer={
              user
                ? 'Your name and preferences are saved to your account.'
                : 'Your name and preferences are stored on this device.'
            }
          >
            <ListRow icon={ShieldCheck} title="How estimates work" onPress={showEstimateInfo} />
            <ListRow icon={Info} title="Version" value={`${version} · Phase 01`} />
            <ListRow icon={RotateCcw} title="Reset preferences" tone="danger" onPress={confirmReset} />
          </ListGroup>

          <View style={styles.brand}>
            <LogoMark size={44} />
            <Text variant="captionMedium" color="textMuted">
              TagScan · Scan. Compare. Know.
            </Text>
          </View>
        </View>
      </Screen>
      <Toast message={toast} onHide={() => setDismissedFailure(syncFailure)} duration={5000} bottomOffset={spacing.xxl + spacing.sm} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  sections: { gap: spacing.xxl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  brand: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm },
  guest: { alignItems: 'flex-start', gap: spacing.sm },
  guestActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md, alignSelf: 'stretch' },
  flex: { flex: 1 },
});

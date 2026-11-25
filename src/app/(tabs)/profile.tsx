import Constants from 'expo-constants';
import { router } from 'expo-router';
import {
  Bell,
  Bookmark,
  History,
  Info,
  LayoutGrid,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react-native';
import { Alert, StyleSheet, View } from 'react-native';
import { LogoMark } from '@/components/brand/Logo';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { ProfileCard } from '@/components/profile/ProfileCard';
import { categoryIcon } from '@/components/scan/CategoryIcon';
import { Chip } from '@/components/ui/Chip';
import { ListGroup, ListRow } from '@/components/ui/ListGroup';
import { Text } from '@/components/ui/Text';
import { categoryList } from '@/domain/categories';
import { useScans } from '@/hooks/useScans';
import { usePreferences, type Preferences } from '@/state/PreferencesContext';
import { spacing } from '@/theme';

// Built from the category registry, so new categories appear here automatically
const CATEGORY_OPTIONS: { value: Preferences['defaultCategory']; label: string; icon: LucideIcon }[] = [
  { value: 'ask', label: 'Ask each time', icon: Sparkles },
  ...categoryList.map((c) => ({ value: c.id, label: c.label, icon: categoryIcon(c.id) })),
];

/**
 * Profile & Settings: one screen (approved). The Home gear icon opens it too.
 * Everything is saved on the device (PreferencesContext → AsyncStorage).
 */
export default function ProfileScreen() {
  const { preferences, update, reset } = usePreferences();
  const { stats, loading } = useScans();
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const confirmReset = () =>
    Alert.alert('Reset preferences?', 'Your name, email and settings on this device will be cleared.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: reset },
    ]);

  const showEstimateInfo = () =>
    Alert.alert(
      'About price estimates',
      'TagScan compares your item with similar secondhand listings from marketplaces such as Shopee, Tokopedia and OLX. Estimates are price references, not guaranteed selling prices. TagScan is not a marketplace and never buys or sells items.',
    );

  return (
    <Screen>
      <ScreenHeader title="Profile" subtitle="Your details and app settings" />

      <View style={styles.sections}>
        <ProfileCard />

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

        <ListGroup title="Your items">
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

        <ListGroup title="About" footer="Your details stay on this device. Accounts and sync will come in a later update.">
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
  );
}

const styles = StyleSheet.create({
  sections: { gap: spacing.xxl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  brand: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm },
});

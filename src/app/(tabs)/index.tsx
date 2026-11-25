import { router } from 'expo-router';
import { Bookmark, ScanLine } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { RecentScans } from '@/components/dashboard/RecentScans';
import { ScanHeroCard } from '@/components/dashboard/ScanHeroCard';
import { StatCard } from '@/components/dashboard/StatCard';
import { Screen } from '@/components/layout/Screen';
import { Reveal } from '@/components/motion/Reveal';
import { openResult } from '@/components/result/ResultView';
import { useScans } from '@/hooks/useScans';
import { formatRelative } from '@/lib/format';
import { useScanDraft } from '@/state/ScanDraftContext';
import { spacing } from '@/theme';

/**
 * Home / Dashboard (Step 2, Concept A "Clean Blue").
 *
 * Layout from top to bottom:
 *   header (logo, gear) → welcome → scan hero → summary cards → recent scans
 *
 * Every scan entry point opens the `/scan` stack on Choose Category.
 * Take photo continues to the camera. Upload continues to the photo library.
 */
export default function HomeScreen() {
  const { scans, stats, loading } = useScans();
  const { reset } = useScanDraft();
  // Every new scan starts from a clean draft and goes through Choose Category first.
  const startScan = () => {
    reset();
    router.push('/scan');
  };
  const upload = () => {
    reset();
    router.push({ pathname: '/scan', params: { mode: 'gallery' } });
  };

  const lastScan = scans[0];
  const totalCaption = lastScan ? `Last scan ${formatRelative(lastScan.createdAt).toLowerCase()}` : 'No scans yet';
  const savedCaption = stats.savedItems > 0 ? 'Items you’re tracking' : 'Save results to track them';

  return (
    <Screen>
      <View style={styles.stack}>
        <Reveal index={0}>
          <DashboardHeader />
        </Reveal>

        <Reveal index={1}>
          <ScanHeroCard onTakePhoto={startScan} onUpload={upload} />
        </Reveal>

        <Reveal index={2} style={styles.stats}>
          <StatCard
            icon={ScanLine}
            label="Total scans"
            value={stats.totalScans}
            caption={totalCaption}
            loading={loading}
            onPress={() => router.push('/history')}
          />
          <StatCard
            icon={Bookmark}
            label="Saved items"
            value={stats.savedItems}
            caption={savedCaption}
            loading={loading}
            onPress={() => router.push('/saved')}
          />
        </Reveal>

        <View style={styles.recent}>
          <RecentScans
            scans={scans}
            loading={loading}
            onSeeAll={() => router.push('/history')}
            onStartScan={startScan}
            onOpenScan={(s) => openResult(s.id)}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.xl },
  stats: { flexDirection: 'row', gap: spacing.md },
  recent: { marginTop: spacing.md },
});

import { router } from 'expo-router';
import { Bookmark, LogIn, ScanLine } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { RecentScans } from '@/components/dashboard/RecentScans';
import { ScanHeroCard } from '@/components/dashboard/ScanHeroCard';
import { StatCard } from '@/components/dashboard/StatCard';
import { Screen } from '@/components/layout/Screen';
import { Reveal } from '@/components/motion/Reveal';
import { openResult } from '@/components/result/ResultView';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { useRequireAuth } from '@/hooks/useRequireAuth';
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
 *
 * Guests see the same screen, but scanning asks them to sign in first (and then
 * continues), and the personal stats / recent scans are replaced by a prompt.
 */
export default function HomeScreen() {
  const { scans, stats, loading } = useScans();
  const { reset } = useScanDraft();
  const { requireAuth, openAuth, signedIn } = useRequireAuth();
  // Every new scan starts from a clean draft and goes through Choose Category first.
  const startScan = () => {
    reset();
    requireAuth('/scan', 'scan');
  };
  const upload = () => {
    reset();
    requireAuth({ pathname: '/scan', params: { mode: 'gallery' } }, 'scan');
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

        {!signedIn && (
          <Reveal index={2}>
            <Card>
              <EmptyState
                compact
                icon={LogIn}
                title="Sign in to see your scans"
                description="Your price checks and saved items appear here once you’re signed in."
                action={{ label: 'Sign in', icon: LogIn, variant: 'secondary', onPress: () => openAuth('profile') }}
              />
            </Card>
          </Reveal>
        )}

        {signedIn && (
          <>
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
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.xl },
  stats: { flexDirection: 'row', gap: spacing.md },
  recent: { marginTop: spacing.md },
});

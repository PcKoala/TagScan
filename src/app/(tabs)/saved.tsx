import { router } from 'expo-router';
import { Bookmark, History, LogIn } from 'lucide-react-native';
import { useMemo } from 'react';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { openResult } from '@/components/result/ResultView';
import { ScanHistoryList } from '@/components/scan/ScanHistoryList';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { useScans } from '@/hooks/useScans';

/**
 * Saved scans: the same list as History, filtered to saved items. A tab next to Scan.
 * Guests see a sign-in prompt instead.
 */
export default function SavedScreen() {
  const { scans, loading } = useScans();
  const saved = useMemo(() => scans.filter((s) => s.saved), [scans]);
  const { openAuth, signedIn } = useRequireAuth();

  if (!signedIn) {
    return (
      <Screen>
        <ScreenHeader title="Saved" />
        <Card>
          <EmptyState
            icon={Bookmark}
            title="Sign in to see saved items"
            description="Save a price result to keep an eye on it here."
            action={{ label: 'Sign in', icon: LogIn, onPress: () => openAuth('saved') }}
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader
        title="Saved"
        subtitle={loading ? 'Loading…' : saved.length ? `${saved.length} items you're keeping an eye on` : undefined}
      />
      <ScanHistoryList
        scans={saved}
        loading={loading}
        onOpenScan={(s) => openResult(s.id)}
        emptyState={
          <Card>
            <EmptyState
              icon={Bookmark}
              title="Nothing saved yet"
              description="Save a price result to track it here."
              action={{ label: 'Browse history', icon: History, variant: 'secondary', onPress: () => router.push('/history') }}
            />
          </Card>
        }
      />
    </Screen>
  );
}

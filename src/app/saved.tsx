import { router } from 'expo-router';
import { Bookmark, History } from 'lucide-react-native';
import { useMemo } from 'react';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { openResult } from '@/components/result/ResultView';
import { ScanHistoryList } from '@/components/scan/ScanHistoryList';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { useScans } from '@/hooks/useScans';

/** Saved scans: the same list as History, filtered to saved items. It's a pushed screen, not a tab. */
export default function SavedScreen() {
  const { scans, loading } = useScans();
  const saved = useMemo(() => scans.filter((s) => s.saved), [scans]);

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader
        back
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

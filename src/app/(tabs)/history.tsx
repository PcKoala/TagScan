import { History, LogIn, ScanLine, Trash2 } from 'lucide-react-native';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { openResult } from '@/components/result/ResultView';
import { ScanHistoryList } from '@/components/scan/ScanHistoryList';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Toast, type ToastMessage } from '@/components/ui/Toast';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { UNDO_WINDOW_MS, useScanDeletion } from '@/hooks/useScanDeletion';
import { useScans } from '@/hooks/useScans';
import { useScanDraft } from '@/state/ScanDraftContext';
import { colors, spacing } from '@/theme';

/**
 * Every past scan from the repository, filterable by category and grouped by
 * date. Swipe a card right to delete it (also removes it from Saved), with a
 * 5-second Undo.
 *
 * Guests see a sign-in prompt instead (personal data needs an account). The
 * list is this user's own on-device store: it isn't synced to Supabase yet.
 */
export default function HistoryScreen() {
  const { scans, loading } = useScans();
  const { reset } = useScanDraft();
  const { visible, remove, undo, dismiss, pending } = useScanDeletion(scans);
  const { requireAuth, openAuth, signedIn } = useRequireAuth();

  // Counts follow the visible list, so they update the moment an item is deleted or restored.
  const total = visible.length;
  const saved = useMemo(() => visible.filter((s) => s.saved).length, [visible]);
  const subtitle = loading
    ? 'Loading your price checks…'
    : total === 0
      ? 'Your price checks will appear here'
      : `${total} price checks · ${saved} saved`;

  // One snackbar per delete; a new delete replaces it (the earlier one is then final).
  const toast = useMemo<ToastMessage | null>(
    () =>
      pending
        ? { id: pending.key, text: 'Item deleted', icon: Trash2, action: { label: 'Undo', onPress: undo } }
        : null,
    [pending, undo],
  );

  if (!signedIn) {
    return (
      <Screen>
        <ScreenHeader title="History" subtitle="Your price checks will appear here" />
        <Card>
          <EmptyState
            icon={History}
            title="Sign in to see your history"
            description="Every item you price is kept in your history, so you can come back and compare later."
            action={{ label: 'Sign in', icon: LogIn, onPress: () => openAuth('history') }}
          />
        </Card>
      </Screen>
    );
  }

  return (
    <View style={styles.root}>
      <Screen>
        <ScreenHeader title="History" subtitle={subtitle} />
        <View style={styles.body}>
          <ScanHistoryList
            scans={visible}
            loading={loading}
            onOpenScan={(s) => openResult(s.id)}
            onDeleteScan={remove}
            emptyState={
              <Card>
                <EmptyState
                  icon={History}
                  title="No scans yet"
                  description="Every item you price is saved here, so you can come back and compare later."
                  action={{ label: 'Start a scan', icon: ScanLine, onPress: () => {
                      reset();
                      requireAuth('/scan', 'scan');
                    },
                  }}
                />
              </Card>
            }
          />
        </View>
      </Screen>
      {/* Lifted clear of the raised Scan button in the bottom nav */}
      <Toast message={toast} onHide={dismiss} duration={UNDO_WINDOW_MS} bottomOffset={spacing.xxl + spacing.sm} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  body: { paddingBottom: spacing.lg },
});

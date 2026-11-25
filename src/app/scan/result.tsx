import { router, useLocalSearchParams } from 'expo-router';
import { ResultView } from '@/components/result/ResultView';
import { useScanDraft } from '@/state/ScanDraftContext';

/** Scan step 5: Result at the end of a new scan. Done closes the scan flow and starts a fresh draft. */
export default function ScanResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { reset } = useScanDraft();

  return (
    <ResultView
      id={id}
      mode="flow"
      onDone={() => {
        reset();
        router.dismissAll();
      }}
    />
  );
}

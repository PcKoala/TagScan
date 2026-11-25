import { useLocalSearchParams } from 'expo-router';
import { ResultView } from '@/components/result/ResultView';

/** A stored result, opened from History, Saved or Home. */
export default function StoredResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ResultView id={id} mode="view" />;
}

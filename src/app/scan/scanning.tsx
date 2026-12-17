import { router } from 'expo-router';
import { Check, RotateCcw, Sparkles } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Screen } from '@/components/layout/Screen';
import { InfinityLoader } from '@/components/motion/InfinityLoader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { estimatePrice } from '@/data/market/estimator';
import { itemQuery } from '@/data/market/priceStats';
import { researchMarket } from '@/data/market/research';
import { recognizeItem } from '@/data/recognition';
import { applyRecognition, isUsable } from '@/data/recognitionMerge';
import { scanRepository, ScanSaveError } from '@/data/scanRepository';
import { useAuth } from '@/state/AuthContext';
import { useScanDraft } from '@/state/ScanDraftContext';
import { colors, radius, spacing } from '@/theme';

/** Stage messages and the progress percentage at which each one ends. */
const STAGES = [
  { until: 15, text: 'Identifying your item...' },
  { until: 35, text: 'Analyzing item specifications...' },
  { until: 55, text: 'Evaluating item condition...' },
  { until: 80, text: 'Comparing marketplace prices...' },
  { until: 100, text: 'Preparing your estimated value...' },
];

/** Gentle ease: quick start, slower finish. Feels like real work without fake stalls. */
const ease = (t: number) => 1 - Math.pow(1 - t, 1.7);

/**
 * Scan step 4: Scanning.
 * Uploads the photos, has Gemini (server-side, in analyze-scan) identify the
 * item and search real marketplace listings, while showing staged progress
 * (at least ~5.5–7.5 s; a fresh search can take longer). Then it
 * saves the scan to the user's account (photos to Storage, the row through the
 * analyze-scan Edge Function) and replaces itself with the Result screen.
 * If saving fails, it says why and offers Try again.
 * If recognition is unavailable the scan still completes from the description.
 * With too few listings there is no estimate (no made-up prices).
 */
export default function ScanningScreen() {
  const draft = useScanDraft();
  const { user } = useAuth();
  const userIdRef = useRef(user?.id);
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const draftRef = useRef(draft);

  useEffect(() => {
    const { id, submission, photos } = draftRef.current;
    if (!submission) {
      router.back();
      return;
    }

    let cancelled = false;
    let frame = 0;
    const duration = 5500 + Math.random() * 2000;
    const start = Date.now();

    // The estimate and the minimum display time run in parallel. The scan is
    // stored only when the run completes, so Cancel never leaves a half entry in History.
    const work = (async () => {
      const userId = userIdRef.current;
      if (!userId) throw new ScanSaveError('unauthorized', 'Sign in to scan.');
      const { recognition, unavailable } = await recognizeItem({ userId, clientRef: id, photos, submission });
      const item = itemQuery(submission, isUsable(recognition) ? recognition : null);
      const market = await researchMarket(item, submission.categoryId);
      const estimated = estimatePrice({ id, submission, photos, market });
      if (!estimated) {
        throw new ScanSaveError('no_data', 'Not enough real listings for this item. Add the exact model, then scan again.');
      }
      return applyRecognition(estimated, submission, recognition, unavailable);
    })();
    work.catch(() => {}); // handled below once the progress finishes

    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      setPercent((prev) => Math.max(prev, Math.round(ease(t) * 100)));
      if (t < 1) frame = requestAnimationFrame(tick);
      else
        work
          .then(async (record) => {
            if (cancelled) return;
            await scanRepository.upsert(record);
            if (!cancelled) router.replace({ pathname: '/scan/result', params: { id: record.id } });
          })
          .catch((e: unknown) => {
            if (cancelled) return;
            setError(
              e instanceof ScanSaveError ? e.message : 'Couldn’t save your scan. Check your connection and try again.',
            );
          });
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [attempt]);

  const retry = () => {
    setError(null);
    setPercent(0);
    setAttempt((n) => n + 1);
  };

  const stageIndex = STAGES.findIndex((s) => percent < s.until || s.until === 100);
  const stage = STAGES[Math.max(0, stageIndex)];

  return (
    <Screen edges={['top', 'bottom']} scroll={false} contentStyle={styles.column}>
      <View style={styles.top}>
        <Badge label="AI photo recognition · live price search" tone="neutral" icon={Sparkles} />
      </View>

      <View style={styles.center}>
        <InfinityLoader width={240} />
        <View style={styles.readout} accessibilityLiveRegion="polite">
          <Text variant="display" color="textHeading" tabular align="center" accessibilityLabel={`${percent} percent`}>
            {percent}
            <Text variant="title2" color="textMuted">
              %
            </Text>
          </Text>
          <Text variant="headline" color="primary" align="center">
            {stage.text}
          </Text>
        </View>

        <View style={styles.steps}>
          {STAGES.map((s, i) => {
            const done = percent >= s.until;
            const active = !done && i === stageIndex;
            return (
              <View key={s.text} style={styles.step}>
                <View style={[styles.dot, done && styles.dotDone, active && styles.dotActive]}>
                  {done && <Check size={11} color={colors.textInverse} strokeWidth={3.2} />}
                </View>
                <Text variant="callout" color={done ? 'text' : active ? 'textHeading' : 'textSubtle'}>
                  {s.text.replace('...', '')}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.bottom}>
        <Text variant="caption" color="textMuted" align="center" style={styles.disclaimer}>
          Gemini AI identifies your item from the photo. Prices come from listings found online right now. A first search can take up to a minute.
        </Text>
        {error && (
          <View style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
            <Text variant="calloutMedium" color="danger" align="center">
              {error}
            </Text>
            <Button label="Try again" icon={RotateCcw} onPress={retry} />
          </View>
        )}
        <Button label="Cancel" variant="ghost" onPress={() => router.back()} style={styles.cancel} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  column: { justifyContent: 'space-between', paddingVertical: spacing.lg },
  top: { flexDirection: 'row', justifyContent: 'center', paddingTop: spacing.sm },
  center: { alignItems: 'center', gap: spacing.xxl },
  readout: { alignItems: 'center', gap: spacing.xs },
  steps: {
    alignSelf: 'stretch',
    maxWidth: 320,
    marginHorizontal: 'auto',
    width: '100%',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  dotActive: { borderColor: colors.primary, borderWidth: 5 },
  bottom: { alignItems: 'center', gap: spacing.sm },
  disclaimer: { maxWidth: 320 },
  error: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.dangerSoft,
    maxWidth: 360,
  },
  cancel: { alignSelf: 'center' },
});

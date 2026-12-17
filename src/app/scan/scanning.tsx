import { router } from 'expo-router';
import { Check, RotateCcw, Sparkles, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Screen } from '@/components/layout/Screen';
import { InfinityLoader } from '@/components/motion/InfinityLoader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { estimatePrice } from '@/data/market/estimator';
import { itemQuery, modelQuery } from '@/data/market/priceStats';
import { researchMarket } from '@/data/market/research';
import { recognizeItem } from '@/data/recognition';
import { applyRecognition, isUsable } from '@/data/recognitionMerge';
import { scanRepository, ScanSaveError } from '@/data/scanRepository';
import { useAuth } from '@/state/AuthContext';
import { useScanDraft } from '@/state/ScanDraftContext';
import { colors, radius, spacing } from '@/theme';

/**
 * One stage per call the screen can actually observe. `end` is the percentage
 * reached when that call finishes; `tau` (ms) sets how fast the number creeps
 * while it runs. It never reaches `end` before the call is done.
 */
const STEPS = [
  { end: 30, tau: 4_000, text: 'Uploading and identifying your item' }, // recognizeItem (upload + Gemini)
  { end: 85, tau: 12_000, text: 'Searching marketplace prices' }, // researchMarket
  { end: 90, tau: 300, text: 'Calculating your estimate' }, // estimatePrice
  { end: 100, tau: 2_000, text: 'Saving your scan' }, // scanRepository.upsert
] as const;

const startOf = (i: number) => (i === 0 ? 0 : STEPS[i - 1].end);

/** Percentage while step `i` has run for `ms`: eases toward 90% of its span and stays below its end. */
function creep(i: number, ms: number) {
  const from = startOf(i);
  const to = STEPS[i].end;
  return Math.min(to - 1, Math.floor(from + (to - from) * 0.9 * (1 - Math.exp(-ms / STEPS[i].tau))));
}

type Status = 'running' | 'failed' | 'done';

/**
 * Scan step 4: Scanning.
 * Runs the real steps in order: upload + Gemini recognition (analyze-scan),
 * the live price search, the estimate, then saving the scan to the user's
 * account. Progress follows those steps: a stage is ticked only when its call
 * has finished, and 100% shows only after the save succeeded. On an error the
 * progress freezes at the failed stage, which is marked, and Try again starts
 * over from 0. Cancel before the save never leaves a half entry in History.
 * If recognition is unavailable the scan still completes from the description.
 * With too few listings there is no estimate (no made-up prices).
 */
export default function ScanningScreen() {
  const draft = useScanDraft();
  const { user } = useAuth();
  const userIdRef = useRef(user?.id);
  const [percent, setPercent] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [status, setStatus] = useState<Status>('running');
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
    let leave: ReturnType<typeof setTimeout> | undefined;
    let step = 0;
    let stepStart = Date.now();

    const tick = () => {
      setPercent((p) => Math.max(p, creep(step, Date.now() - stepStart)));
      frame = requestAnimationFrame(tick);
    };
    /** Marks step `step` finished and starts step `next`. */
    const advance = (next: number) => {
      setPercent((p) => Math.max(p, STEPS[step].end));
      step = next;
      stepStart = Date.now();
      setStepIndex(next);
    };
    frame = requestAnimationFrame(tick);

    (async () => {
      const userId = userIdRef.current;
      if (!userId) throw new ScanSaveError('unauthorized', 'Sign in to scan.');

      const { recognition, unavailable } = await recognizeItem({ userId, clientRef: id, photos, submission });
      if (cancelled) return;
      advance(1);

      const usable = isUsable(recognition) ? recognition : null;
      const market = await researchMarket(itemQuery(submission, usable), submission.categoryId, modelQuery(submission, usable));
      if (cancelled) return;
      advance(2);

      const estimated = estimatePrice({ id, submission, photos, market });
      if (!estimated) {
        throw new ScanSaveError('no_data', 'Not enough real listings for this item. Add the exact model, then scan again.');
      }
      const record = applyRecognition(estimated, submission, recognition, unavailable);
      advance(3);

      // Stored only now, so Cancel during the earlier steps leaves nothing in History.
      await scanRepository.upsert(record);
      if (cancelled) return;
      cancelAnimationFrame(frame);
      setPercent(100);
      setStatus('done');
      // A short beat so the finished state is visible before the Result screen.
      leave = setTimeout(() => router.replace({ pathname: '/scan/result', params: { id: record.id } }), 350);
    })().catch((e: unknown) => {
      if (cancelled) return;
      cancelAnimationFrame(frame); // freeze where it stopped
      setStatus('failed');
      setError(e instanceof ScanSaveError ? e.message : 'Couldn’t save your scan. Check your connection and try again.');
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      clearTimeout(leave);
    };
  }, [attempt]);

  const retry = () => {
    setError(null);
    setPercent(0);
    setStepIndex(0);
    setStatus('running');
    setAttempt((n) => n + 1);
  };

  const current = STEPS[stepIndex];
  const headline = status === 'done' ? 'Done' : status === 'failed' ? `Stopped: ${current.text.toLowerCase()}` : `${current.text}...`;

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
          <Text variant="headline" color={status === 'failed' ? 'danger' : 'primary'} align="center">
            {headline}
          </Text>
        </View>

        <View style={styles.steps}>
          {STEPS.map((s, i) => {
            const done = status === 'done' || i < stepIndex;
            const failed = status === 'failed' && i === stepIndex;
            const active = status === 'running' && i === stepIndex;
            const state = done ? 'done' : failed ? 'failed' : active ? 'in progress' : 'waiting';
            return (
              <View key={s.text} style={styles.step} accessible accessibilityLabel={`${s.text}, ${state}`}>
                <View style={[styles.dot, done && styles.dotDone, active && styles.dotActive, failed && styles.dotFailed]}>
                  {done && <Check size={11} color={colors.textInverse} strokeWidth={3.2} />}
                  {failed && <X size={11} color={colors.textInverse} strokeWidth={3.2} />}
                </View>
                <Text variant="callout" color={failed ? 'danger' : done ? 'text' : active ? 'textHeading' : 'textSubtle'} style={styles.stepText}>
                  {s.text}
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
  stepText: { flexShrink: 1 },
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
  dotFailed: { backgroundColor: colors.danger, borderColor: colors.danger },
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

import { router } from 'expo-router';
import { Check, FlaskConical } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Screen } from '@/components/layout/Screen';
import { InfinityLoader } from '@/components/motion/InfinityLoader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { mockPriceEstimator } from '@/data/market/estimator';
import { scanRepository } from '@/data/scanRepository';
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
 * Scan step 4: Scanning (SIMULATED).
 * Runs the mock estimator while showing ~5.5–7.5 s of staged progress, then
 * stores the scan in History and replaces itself with the Result screen.
 * No AI model or live marketplace is called in this phase, and the screen says so.
 */
export default function ScanningScreen() {
  const draft = useScanDraft();
  const [percent, setPercent] = useState(0);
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
    const work = mockPriceEstimator.estimate({ id, submission, photos });

    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      setPercent((prev) => Math.max(prev, Math.round(ease(t) * 100)));
      if (t < 1) frame = requestAnimationFrame(tick);
      else
        work.then(async (record) => {
          if (cancelled) return;
          await scanRepository.upsert(record);
          if (!cancelled) router.replace({ pathname: '/scan/result', params: { id: record.id } });
        });
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, []);

  const stageIndex = STAGES.findIndex((s) => percent < s.until || s.until === 100);
  const stage = STAGES[Math.max(0, stageIndex)];

  return (
    <Screen edges={['top', 'bottom']} scroll={false} contentStyle={styles.column}>
      <View style={styles.top}>
        <Badge label="Demo mode · simulated data" tone="neutral" icon={FlaskConical} />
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
          This is a simulated analysis using TagScan demo data. No live marketplace or AI service is used yet.
        </Text>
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
  cancel: { alignSelf: 'center' },
});

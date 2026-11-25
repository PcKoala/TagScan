import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { GradientFill } from '@/components/ui/GradientFill';
import { Text } from '@/components/ui/Text';
import type { PriceResult } from '@/domain/scan';
import { useResponsive } from '@/hooks/useResponsive';
import { formatRupiah } from '@/lib/format';
import { motion, palette, radius, spacing } from '@/theme';

const COUNT_MS = 900;

/**
 * Dense card: text may grow with iOS text size, but only up to 1.2×, so
 * the prices stay inside the card.
 */
const MAX_TEXT_SCALE = 1.2;

/** Animates a number from 0 to `to` (brief §3 "price reveal"). Instant when reduce motion is on. */
function useCountUp(to: number) {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reduced) return;
    let frame = 0;
    const start = Date.now();
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / COUNT_MS);
      setValue(Math.round(to * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, reduced]);
  return reduced ? to : value;
}

/**
 * The navy "Price found" card, top to bottom:
 *   1. Estimated market value: the range, as the focal point
 *   2. Range bar with Low / Average / High
 *   3. Average market price and Recommended selling price, as two full-width
 *      rows (label left, amount right), so long amounts can't collide at any width
 *   4. Disclaimer
 * Height comes from content only. Nothing is absolutely positioned except the bar fill and marker inside the track.
 */
export function PriceSummaryCard({ result }: { result: PriceResult }) {
  const { textWidth } = useResponsive();
  const min = useCountUp(result.range.min);
  const max = useCountUp(result.range.max);
  const fill = useSharedValue(0);

  useEffect(() => {
    fill.set(withDelay(motion.duration.slow, withTiming(1, motion.timing(motion.duration.slow * 2))));
  }, [fill]);

  // Range size steps down on narrow screens (iPhone SE, Display Zoom) instead of overflowing
  const rangeSize = textWidth < 360 ? 25 : textWidth < 400 ? 28 : 30;
  // Under 360pt, labels sit above their amounts so long labels never break mid-word
  const stackRows = textWidth < 360;
  const rangeStyle = { fontSize: rangeSize, lineHeight: Math.round(rangeSize * 1.22), letterSpacing: -rangeSize * 0.025 };

  // Where the range sits on a scale from 15% below to 15% above the average (so the average marker is centered)
  const lo = result.average * 0.85;
  const hi = result.average * 1.15;
  const pos = (v: number) => Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  const left = pos(result.range.min);
  const right = pos(result.range.max);
  const avgPos = pos(result.average);

  const bar = useAnimatedStyle(() => ({
    left: `${left * 100}%`,
    width: `${(right - left) * 100 * fill.value}%`,
  }));

  return (
    <View style={styles.shadow}>
      <View style={styles.card}>
        <GradientFill
          borderRadius={radius.xl}
          from={{ x: 0, y: 0 }}
          to={{ x: 1, y: 1 }}
          stops={[
            { offset: 0, color: palette.navy900 },
            { offset: 0.6, color: palette.navy800 },
            { offset: 1, color: palette.blue700 },
          ]}
        />

        {/* 1. Estimated market value */}
        <View
          style={styles.rangeBlock}
          accessible
          accessibilityLabel={`Estimated market value ${formatRupiah(result.range.min)} to ${formatRupiah(result.range.max)}`}
        >
          <Text variant="overline" uppercase style={styles.eyebrow} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
            Estimated market value
          </Text>
          {/* Low and high each on their own line on phones, side by side when there's room */}
          <View style={styles.range}>
            <Text
              variant="title1"
              color="textInverse"
              tabular
              style={rangeStyle}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              maxFontSizeMultiplier={MAX_TEXT_SCALE}
            >
              {formatRupiah(min)}
            </Text>
            <Text
              variant="title1"
              color="textInverse"
              tabular
              style={rangeStyle}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              maxFontSizeMultiplier={MAX_TEXT_SCALE}
            >
              <Text variant="title1" tabular style={[rangeStyle, styles.dash]} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
                {'– '}
              </Text>
              {formatRupiah(max)}
            </Text>
          </View>
        </View>

        {/* 2. Range bar */}
        <View style={styles.scale} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.track}>
            <Animated.View style={[styles.fill, bar]} />
            <View style={[styles.avgMark, { left: `${avgPos * 100}%` }]} />
          </View>
          <View style={styles.scaleLabels}>
            <Text variant="caption" style={[styles.scaleLabel, styles.alignLeft]} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
              Low
            </Text>
            <Text variant="caption" style={[styles.scaleLabel, styles.alignCenter]} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
              Average
            </Text>
            <Text variant="caption" style={[styles.scaleLabel, styles.alignRight]} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
              High
            </Text>
          </View>
        </View>

        {/* 3. Average market price and Recommended selling price */}
        <View style={styles.rows}>
          <View style={[styles.row, stackRows && styles.rowStacked]}>
            <Text variant="callout" style={styles.rowLabel} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
              Average market price
            </Text>
            <Text variant="headline" color="textInverse" tabular style={styles.rowValue} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
              {formatRupiah(result.average)}
            </Text>
          </View>
          <View style={[styles.row, styles.rowHighlight, stackRows && styles.rowStacked]}>
            <Text variant="calloutMedium" style={styles.rowLabelStrong} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
              Recommended selling price
            </Text>
            <Text variant="headline" color="primary" tabular style={styles.rowValue} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
              {formatRupiah(result.recommended)}
            </Text>
          </View>
        </View>

        {/* 4. Disclaimer */}
        <Text variant="caption" style={styles.disclaimer} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
          A reference, not a guaranteed selling price.
        </Text>
      </View>
    </View>
  );
}

const ROW_RADIUS = radius.md;

const styles = StyleSheet.create({
  shadow: { borderRadius: radius.xl, boxShadow: '0px 14px 36px rgba(16, 42, 86, 0.24)' },
  // Solid navy under the gradient, so white text never sits on a light background before the gradient is measured
  card: { borderRadius: radius.xl, overflow: 'hidden', padding: spacing.xl, gap: spacing.lg, backgroundColor: palette.navy900 },

  rangeBlock: { gap: spacing.xs + 2 },
  eyebrow: { color: palette.blue300 },
  range: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.sm },
  dash: { color: palette.blue300 },

  scale: { gap: spacing.xs + 2 },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.14)' },
  fill: { position: 'absolute', top: 0, bottom: 0, borderRadius: 4, backgroundColor: palette.blue400 },
  avgMark: {
    position: 'absolute',
    top: -3,
    width: 3,
    height: 14,
    marginLeft: -1.5,
    borderRadius: 2,
    backgroundColor: palette.white,
  },
  // Three equal columns, so Low / Average / High line up with the track's start, middle and end
  scaleLabels: { flexDirection: 'row' },
  scaleLabel: { flex: 1, color: palette.blue300, fontSize: 11, lineHeight: 14 },
  alignLeft: { textAlign: 'left' },
  alignCenter: { textAlign: 'center' },
  alignRight: { textAlign: 'right' },

  rows: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg - 2,
    paddingVertical: spacing.md,
    borderRadius: ROW_RADIUS,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  rowHighlight: { backgroundColor: palette.white, borderColor: palette.white },
  rowStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 2 },
  // Labels wrap if needed. Amounts never shrink or wrap.
  rowLabel: { flexShrink: 1, flexGrow: 1, minWidth: 0, color: palette.blue200 },
  rowLabelStrong: { flexShrink: 1, flexGrow: 1, minWidth: 0, color: palette.slate700 },
  rowValue: { flexShrink: 0 },

  disclaimer: { color: palette.blue200 },
});

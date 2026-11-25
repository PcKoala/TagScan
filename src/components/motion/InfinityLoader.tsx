import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { GradientFill } from '@/components/ui/GradientFill';
import { palette } from '@/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Lemniscate (∞) in a 200×100 box, drawn as four cubic curves through the center. */
const INFINITY_D =
  'M100,50 C125,15 175,15 175,50 C175,85 125,85 100,50 C75,15 25,15 25,50 C25,85 75,85 100,50 Z';
/** Measured length of INFINITY_D. The dash pattern must match it for a seamless loop. */
const PATH_LENGTH = 396.6;
const SEGMENT = PATH_LENGTH * 0.3;

interface InfinityLoaderProps {
  width?: number;
  /** Duration of one full loop, in ms. */
  loopMs?: number;
}

/**
 * TagScan's signature loading animation (brief §3):
 * a blue gradient segment travels around a faint ∞ track with a soft glow,
 * while a light scan line sweeps across. With reduce motion on, it shows a
 * still segment and no sweep.
 * All motion runs on the UI thread, and it stops when the component unmounts.
 */
export function InfinityLoader({ width = 260, loopMs = 2200 }: InfinityLoaderProps) {
  const reduced = useReducedMotion();
  const height = width / 2;
  const progress = useSharedValue(0);
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    progress.value = withRepeat(withTiming(1, { duration: loopMs, easing: Easing.linear }), -1, false);
    sweep.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.bezier(0.45, 0, 0.55, 1) }), -1, true);
    return () => {
      cancelAnimation(progress);
      cancelAnimation(sweep);
    };
  }, [reduced, loopMs, progress, sweep]);

  const segmentProps = useAnimatedProps(() => ({
    strokeDashoffset: -progress.value * PATH_LENGTH,
  }));

  const sweepStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: sweep.value * (width - 36) }],
  }));

  return (
    <View
      style={{ width, height }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Analyzing your item"
    >
      <Svg width={width} height={height} viewBox="0 0 200 100">
        <Defs>
          <LinearGradient id="tsInfinity" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={palette.blue400} />
            <Stop offset="0.5" stopColor={palette.blue600} />
            <Stop offset="1" stopColor={palette.blue800} />
          </LinearGradient>
        </Defs>

        {/* Base track */}
        <Path d={INFINITY_D} stroke={palette.blue100} strokeWidth={7} fill="none" strokeLinecap="round" />

        {/* Glow: a wider, faint copy of the moving segment */}
        <AnimatedPath
          d={INFINITY_D}
          stroke={palette.blue400}
          strokeOpacity={0.22}
          strokeWidth={16}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={[SEGMENT, PATH_LENGTH - SEGMENT]}
          animatedProps={segmentProps}
        />

        {/* Moving gradient segment */}
        <AnimatedPath
          d={INFINITY_D}
          stroke="url(#tsInfinity)"
          strokeWidth={7}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={[SEGMENT, PATH_LENGTH - SEGMENT]}
          animatedProps={segmentProps}
        />
      </Svg>

      {/* Scan line sweeping across the symbol */}
      {!reduced && (
        <Animated.View pointerEvents="none" style={[styles.sweep, { height }, sweepStyle]}>
          <GradientFill
            from={{ x: 0, y: 0.5 }}
            to={{ x: 1, y: 0.5 }}
            stops={[
              { offset: 0, color: palette.blue400, opacity: 0 },
              { offset: 0.5, color: palette.blue400, opacity: 0.16 },
              { offset: 1, color: palette.blue400, opacity: 0 },
            ]}
          />
          <View style={styles.sweepCore} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sweep: { position: 'absolute', top: 0, left: 0, width: 36, alignItems: 'center' },
  sweepCore: {
    width: 2,
    height: '100%',
    borderRadius: 1,
    backgroundColor: palette.blue300,
    opacity: 0.55,
    boxShadow: '0px 0px 10px rgba(96, 165, 250, 0.8)',
  },
});

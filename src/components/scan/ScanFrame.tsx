import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { GradientFill } from '@/components/ui/GradientFill';
import { motion, palette } from '@/theme';

interface ScanFrameProps {
  width: number;
  height: number;
  color?: string;
}

const CORNER = 36;
const STROKE = 4;

/**
 * The scanning-frame motif from the logo, as a live viewfinder overlay:
 * corners that breathe gently and a soft line sweeping top to bottom.
 * Both are static when reduce motion is on.
 */
export function ScanFrame({ width, height, color = palette.white }: ScanFrameProps) {
  const reduced = useReducedMotion();
  const breathe = useSharedValue(0);
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    breathe.value = withRepeat(withTiming(1, { duration: motion.duration.ambient, easing: motion.easing.inOut }), -1, true);
    sweep.value = withRepeat(withTiming(1, { duration: 2400, easing: motion.easing.inOut }), -1, true);
    return () => {
      cancelAnimation(breathe);
      cancelAnimation(sweep);
    };
  }, [reduced, breathe, sweep]);

  const cornersStyle = useAnimatedStyle(() => ({
    opacity: 0.75 + breathe.value * 0.25,
    transform: [{ scale: 1 + breathe.value * 0.015 }],
  }));
  const lineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: 12 + sweep.value * (height - 24) }],
  }));

  const r = 14;
  const w = width - STROKE;
  const h = height - STROKE;
  const o = STROKE / 2;
  const corners = [
    `M${o} ${o + CORNER}V${o + r}a${r} ${r} 0 0 1 ${r}-${r}H${o + CORNER}`,
    `M${o + w - CORNER} ${o}H${o + w - r}a${r} ${r} 0 0 1 ${r} ${r}V${o + CORNER}`,
    `M${o + w} ${o + h - CORNER}V${o + h - r}a${r} ${r} 0 0 1 -${r} ${r}H${o + w - CORNER}`,
    `M${o + CORNER} ${o + h}H${o + r}a${r} ${r} 0 0 1 -${r}-${r}V${o + h - CORNER}`,
  ];

  return (
    <View style={{ width, height }} pointerEvents="none" accessibilityElementsHidden>
      <Animated.View style={[StyleSheet.absoluteFill, cornersStyle]}>
        <Svg width={width} height={height}>
          {corners.map((d) => (
            <Path key={d} d={d} stroke={color} strokeWidth={STROKE} strokeLinecap="round" fill="none" />
          ))}
        </Svg>
      </Animated.View>
      {!reduced && (
        <Animated.View style={[styles.line, { left: 16, right: 16 }, lineStyle]}>
          <GradientFill
            from={{ x: 0, y: 0.5 }}
            to={{ x: 1, y: 0.5 }}
            stops={[
              { offset: 0, color: palette.blue400, opacity: 0 },
              { offset: 0.5, color: palette.blue300, opacity: 1 },
              { offset: 1, color: palette.blue400, opacity: 0 },
            ]}
          />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    position: 'absolute',
    top: 0,
    height: 2,
    borderRadius: 1,
    boxShadow: '0px 0px 12px rgba(96, 165, 250, 0.9)',
  },
});

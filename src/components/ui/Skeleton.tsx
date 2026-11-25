import { useEffect, useState } from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { colors, motion, radius } from '@/theme';
import { GradientFill } from './GradientFill';

interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

/** Placeholder block with a soft shimmer sweep. The shimmer is off when reduce motion is on. */
export function Skeleton({ width = '100%', height = 14, borderRadius = radius.xs, style }: SkeletonProps) {
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduced || !w) return;
    progress.value = withRepeat(withTiming(1, { duration: 1300, easing: motion.easing.inOut }), -1, false);
    return () => cancelAnimation(progress);
  }, [reduced, w, progress]);

  const sweep = useAnimatedStyle(() => ({
    transform: [{ translateX: -w + progress.value * w * 2 }],
  }));

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[styles.base, { width, height, borderRadius }, style]}
    >
      {!reduced && w > 0 && (
        <Animated.View style={[StyleSheet.absoluteFill, sweep]}>
          <GradientFill
            from={{ x: 0, y: 0.5 }}
            to={{ x: 1, y: 0.5 }}
            stops={[
              { offset: 0, color: '#FFFFFF', opacity: 0 },
              { offset: 0.5, color: '#FFFFFF', opacity: 0.65 },
              { offset: 1, color: '#FFFFFF', opacity: 0 },
            ]}
          />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.borderSubtle, overflow: 'hidden' },
});

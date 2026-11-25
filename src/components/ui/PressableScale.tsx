import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { motion } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Scale while pressed. Defaults to the 0.97 motion token. */
  scaleTo?: number;
}

/**
 * Base for every tappable surface: a press-scale micro-interaction on the UI
 * thread. Reanimated's ReduceMotion.System skips the animation when the OS
 * reduce-motion setting is on.
 */
export function PressableScale({
  scaleTo = motion.pressScale,
  style,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: PressableScaleProps) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const springTo = (v: number) =>
    withSpring(v, { ...motion.spring.press, reduceMotion: motion.reduceMotion });

  return (
    <AnimatedPressable
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={(e) => {
        scale.set(springTo(scaleTo));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(springTo(1));
        onPressOut?.(e);
      }}
      style={[style, animatedStyle]}
      {...rest}
    />
  );
}

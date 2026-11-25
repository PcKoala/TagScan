import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { motion } from '@/theme';

interface RevealProps {
  children: ReactNode;
  /** Position in a staggered group. Each step adds the stagger delay. */
  index?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Entrance motion: fade in and slide up 25pt, staggered by index (brief §3,
 * "cards fade and slide up with a stagger"). Follows the OS reduce-motion
 * setting.
 */
export function Reveal({ children, index = 0, style }: RevealProps) {
  return (
    <Animated.View
      style={style}
      entering={FadeInDown.duration(motion.duration.slow)
        .delay(index * motion.stagger)
        .easing(motion.easing.standard)
        .reduceMotion(motion.reduceMotion)}
    >
      {children}
    </Animated.View>
  );
}

import { Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { colors, motion, radius, spacing } from '@/theme';
import { Text } from './Text';

/** Width of the red Delete action (comfortable 44pt+ target in both directions). */
const ACTION_WIDTH = 88;
/** Gap between the action and the card when the row is open. */
const GAP = spacing.sm;
const OPEN_X = ACTION_WIDTH + GAP;
/** Snappy settle with no visible wobble. */
const settle = { damping: 26, stiffness: 320, mass: 0.8, reduceMotion: motion.reduceMotion };

/** Only one row is open at a time: opening a row closes the previous one. */
let closeOpenRow: (() => void) | null = null;

interface SwipeToDeleteRowProps {
  children: ReactNode;
  onDelete: () => void;
  /** Corner radius of the card inside, so the action lines up with it. */
  borderRadius?: number;
}

/**
 * Swipe the row to the RIGHT to reveal a red Delete action on its left, then
 * tap Delete. Vertical drags fail the gesture straight away, so list
 * scrolling is never hijacked. While open, tapping the card closes the row
 * instead of opening it.
 */
export function SwipeToDeleteRow({ children, onDelete, borderRadius = radius.lg }: SwipeToDeleteRowProps) {
  const x = useSharedValue(0);
  const start = useSharedValue(0);
  const [open, setOpen] = useState(false);
  const deleting = useRef(false);

  const close = useCallback(() => {
    x.set(withSpring(0, settle));
    setOpen(false);
  }, [x]);

  const markOpen = useCallback(
    (isOpen: boolean) => {
      setOpen(isOpen);
      if (isOpen) {
        if (closeOpenRow && closeOpenRow !== close) closeOpenRow();
        closeOpenRow = close;
      } else if (closeOpenRow === close) {
        closeOpenRow = null;
      }
    },
    [close],
  );

  // Unmounting (deleted, or the screen left) must not leave a dangling closer.
  useEffect(
    () => () => {
      if (closeOpenRow === close) closeOpenRow = null;
    },
    [close],
  );

  const pan = usePanGesture({
    // Horizontal intent required; any clear vertical movement first fails the swipe.
    activeOffsetX: [-12, 12],
    failOffsetY: [-10, 10],
    onBegin: () => {
      'worklet';
      start.set(x.get());
    },
    onUpdate: (e) => {
      'worklet';
      const raw = start.get() + e.translationX;
      // Rubber-band past the open position; never move left of closed.
      x.set(raw > OPEN_X ? OPEN_X + (raw - OPEN_X) / 4 : Math.max(0, raw));
    },
    onDeactivate: (e) => {
      'worklet';
      const projected = x.get() + e.velocityX * 0.08;
      const toOpen = projected > OPEN_X / 2;
      x.set(withSpring(toOpen ? OPEN_X : 0, { ...settle, velocity: e.velocityX }));
      scheduleOnRN(markOpen, toOpen);
    },
  });

  const handleDelete = () => {
    if (deleting.current) return; // a second tap while the first is handled
    deleting.current = true;
    markOpen(false);
    onDelete();
  };

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const actionStyle = useAnimatedStyle(() => {
    const p = interpolate(x.value, [0, OPEN_X], [0, 1], Extrapolation.CLAMP);
    // Hidden at rest, so no red shows under the card's rounded corners or shadow.
    return { opacity: p, transform: [{ scale: 0.85 + 0.15 * p }] };
  });

  return (
    <Animated.View
      exiting={FadeOut.duration(motion.duration.fast).reduceMotion(motion.reduceMotion)}
      style={styles.root}
    >
      <Animated.View style={[styles.action, { borderRadius }, actionStyle]}>
        <Pressable
          onPress={handleDelete}
          disabled={!open}
          accessibilityRole="button"
          accessibilityLabel="Delete"
          // Screen readers use the card's own Delete action instead.
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
          style={({ pressed }) => [styles.actionButton, { borderRadius }, pressed && styles.actionPressed]}
        >
          <Trash2 size={22} color={colors.textInverse} strokeWidth={2.2} />
          <Text variant="captionMedium" color="textInverse" maxFontSizeMultiplier={1.2}>
            Delete
          </Text>
        </Pressable>
      </Animated.View>

      <GestureDetector gesture={pan}>
        <Animated.View style={cardStyle}>
          {children}
          {/* While open, a tap on the card closes the row instead of opening the item. */}
          {open && (
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel="Close delete action"
            />
          )}
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'relative' },
  action: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: ACTION_WIDTH,
    backgroundColor: colors.danger,
  },
  actionButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  actionPressed: { backgroundColor: 'rgba(0,0,0,0.12)' },
});

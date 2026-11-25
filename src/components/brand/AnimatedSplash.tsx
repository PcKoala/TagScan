import { useEffect } from 'react';
import { Dimensions, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { LOGO_ASPECT, logoSource } from '@/components/brand/Logo';
import { colors, palette } from '@/theme';

/**
 * Intro timeline (ms), from the Figma references. Logo widths in the frames
 * (412pt screen): 35 → 299 → 137 → 203 (final), so scales are relative to 203.
 */
const T = { pop: 300, anticipate: 300, bounce: 960, hold: 800, reveal: 300 } as const;
const SCALE = { start: 35 / 203, peak: 299 / 203, dip: 137 / 203, final: 1 } as const;
/** When the circular reveal starts: after the bounce and the stationary hold. */
const REVEAL_AT = T.pop + T.anticipate + T.bounce + T.hold;
/** The circle starts as a small dot at the centre. */
const DOT_SCALE = 0.02;

/** Splash background: the references' light blue (#60A5FA). Also the native splash color in app.json. */
export const SPLASH_BACKGROUND = palette.blue400;

const inOut = Easing.bezier(0.45, 0, 0.55, 1);
const out = Easing.out(Easing.quad);
/** Bounce keyframes from the dip: up past final, under, slightly over, rest. */
const BOUNCE = [
  [1.14, out],
  [0.95, inOut],
  [1.03, inOut],
  [SCALE.final, inOut],
] as const;
// The splash branches on reduce motion itself, so each animation must run as written.
const never = ReduceMotion.Never;

interface AnimatedSplashProps {
  /** Called once the circle covers the whole screen; the overlay can then unmount. */
  onFinish: () => void;
}

/**
 * Full-screen intro shown on every cold start, over the app's first screen:
 * tiny logo → pop-in → anticipation shrink → bounce and settle → hold →
 * a circle in the app background color grows from the centre until it covers
 * the screen (and the logo). Home underneath has the same background, so
 * unmounting the overlay then is seamless.
 */
export function AnimatedSplash({ onFinish }: AnimatedSplashProps) {
  const window = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(reduceMotion ? SCALE.final : SCALE.start);
  const circle = useSharedValue(0);

  // Final logo width ≈ 49% of the screen (203 / 412), capped for tablets.
  const logoWidth = Math.min(window.width * (203 / 412), 260);

  // The circle must reach all four corners from the centre: its radius is the
  // half-diagonal. Use the larger of window/screen (Android may exclude system
  // bars from the window) plus a margin, so no blue is left at the edges.
  const screen = Dimensions.get('screen');
  const w = Math.max(window.width, screen.width);
  const h = Math.max(window.height, screen.height);
  const diameter = Math.ceil(Math.hypot(w, h)) + 8;

  useEffect(() => {
    const finish = (done?: boolean) => {
      'worklet';
      if (done) scheduleOnRN(onFinish);
    };

    if (reduceMotion) {
      // No scaling or expanding: the settled logo holds, then the app background fades in over it.
      circle.value = withDelay(REVEAL_AT, withTiming(1, { duration: T.reveal, reduceMotion: never }, finish));
      return;
    }

    scale.value = withSequence(
      withTiming(SCALE.peak, { duration: T.pop, easing: inOut, reduceMotion: never }),
      withTiming(SCALE.dip, { duration: T.anticipate, easing: inOut, reduceMotion: never }),
      // Bounce and settle: a decaying overshoot in four equal beats, exactly T.bounce long
      // (a spring's real settle time isn't guaranteed to match its configured duration).
      ...BOUNCE.map(([to, easing]) => withTiming(to, { duration: T.bounce / BOUNCE.length, easing, reduceMotion: never })),
    );
    circle.value = withDelay(
      REVEAL_AT,
      withTiming(1, { duration: T.reveal, easing: Easing.bezier(0.4, 0, 0.6, 1), reduceMotion: never }, finish),
    );
    // Runs once per mount (each app launch).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const logoStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const circleStyle = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: circle.value }
      : {
          opacity: circle.value > 0 ? 1 : 0,
          transform: [{ scale: DOT_SCALE + (1 - DOT_SCALE) * circle.value }],
        },
  );

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.root]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="TagScan"
      // Taps during the intro must not reach Home underneath.
      pointerEvents="auto"
    >
      <Animated.Image
        source={logoSource}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
        style={[{ width: logoWidth, height: logoWidth / LOGO_ASPECT }, logoStyle]}
      />
      {/* Drawn after the logo, so it covers it as it grows. Centred by the parent's flex centring. */}
      <Animated.View
        style={[
          styles.circle,
          { width: diameter, height: diameter, borderRadius: diameter / 2 },
          circleStyle,
        ]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: SPLASH_BACKGROUND,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  // Absolute, so it doesn't push the logo; flex centring still applies to absolute children without offsets.
  circle: { position: 'absolute', backgroundColor: colors.background },
});

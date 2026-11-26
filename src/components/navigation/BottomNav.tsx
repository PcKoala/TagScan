import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Bookmark, History, House, ScanLine, UserRound, type LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { GradientFill } from '@/components/ui/GradientFill';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { useScanDraft } from '@/state/ScanDraftContext';
import { colors, fonts, motion, palette, radius, shadows, spacing } from '@/theme';

/** Tab routes, in display order. "scan" isn't a tab: it opens the scan flow as a modal stack. */
const items: { key: 'index' | 'scan' | 'history' | 'saved' | 'profile'; label: string; icon: LucideIcon }[] = [
  { key: 'index', label: 'Home', icon: House },
  { key: 'history', label: 'History', icon: History },
  { key: 'scan', label: 'Scan', icon: ScanLine },
  { key: 'saved', label: 'Saved', icon: Bookmark },
  { key: 'profile', label: 'Profile', icon: UserRound },
];

export const BOTTOM_NAV_HEIGHT = 64;

/** Custom bottom navigation: Home · History · Scan (highlighted, centered) · Saved · Profile. */
export function BottomNav({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const activeName = state.routes[state.index]?.name;
  const { reset } = useScanDraft();
  const { requireAuth } = useRequireAuth();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
      <View style={styles.row} accessibilityRole="tablist">
        {items.map((item) => {
          if (item.key === 'scan') {
            return (
              <ScanButton
                key="scan"
                onPress={() => {
                  reset(); // every new scan starts from a clean draft
                  requireAuth('/scan', 'scan'); // guests sign in first, then continue
                }}
              />
            );
          }
          const route = state.routes.find((r) => r.name === item.key);
          if (!route) return null;
          const focused = activeName === item.key;
          return (
            <TabItem
              key={item.key}
              label={item.label}
              icon={item.icon}
              focused={focused}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

function TabItem({
  label,
  icon: Icon,
  focused,
  onPress,
}: {
  label: string;
  icon: LucideIcon;
  focused: boolean;
  onPress: () => void;
}) {
  const active = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    active.value = withTiming(focused ? 1 : 0, motion.timing(motion.duration.base));
  }, [focused, active]);

  const pill = useAnimatedStyle(() => ({
    opacity: active.value,
    transform: [{ scaleX: 0.6 + active.value * 0.4 }],
  }));

  const color = focused ? colors.primary : colors.textSubtle;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      style={styles.item}
    >
      <View style={styles.iconWrap}>
        <Animated.View style={[styles.pill, pill]} />
        {/* Wrapped so the icon always stacks above the animated pill (web paints positioned layers on top) */}
        <View>
          <Icon size={22} color={color} strokeWidth={focused ? 2.3 : 2} />
        </View>
      </View>
      <Text variant="tabLabel" maxFontSizeMultiplier={1.2} style={{ color, fontFamily: focused ? fonts.semibold : undefined }}>
        {label}
      </Text>
    </Pressable>
  );
}

const SCAN_SIZE = 58;

/** Raised center Scan button with a soft, breathing glow ring. */
function ScanButton({ onPress }: { onPress: () => void }) {
  const reduced = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    pulse.value = withRepeat(withTiming(1, { duration: 2400, easing: motion.easing.inOut }), -1, false);
    return () => cancelAnimation(pulse);
  }, [reduced, pulse]);

  const halo = useAnimatedStyle(() => ({
    opacity: 0.35 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 0.32 }],
  }));

  return (
    <View style={styles.item}>
      <View style={styles.scanSlot}>
        {!reduced && <Animated.View style={[styles.halo, halo]} pointerEvents="none" />}
        <PressableScale
          onPress={onPress}
          scaleTo={0.92}
          accessibilityLabel="Start new scan"
          accessibilityHint="Opens the camera to scan an item"
          style={styles.scanButton}
        >
          <GradientFill
            borderRadius={SCAN_SIZE / 2}
            from={{ x: 0, y: 0 }}
            to={{ x: 1, y: 1 }}
            stops={[
              { offset: 0, color: palette.blue500 },
              { offset: 1, color: palette.blue700 },
            ]}
          />
          <View>
            <ScanLine size={26} color={colors.textInverse} strokeWidth={2.2} />
          </View>
        </PressableScale>
      </View>
      <Text variant="tabLabel" maxFontSizeMultiplier={1.2} style={{ color: colors.primary, fontFamily: fonts.semibold }}>
        Scan
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    boxShadow: '0px -4px 24px rgba(16, 42, 86, 0.06)',
    paddingTop: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    // minHeight, not height: with larger text the labels push the bar taller instead of clipping
    minHeight: BOTTOM_NAV_HEIGHT - spacing.sm,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 3, paddingBottom: 2 },
  iconWrap: { width: 56, height: 30, alignItems: 'center', justifyContent: 'center' },
  pill: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySofter,
  },
  scanSlot: {
    width: SCAN_SIZE,
    height: SCAN_SIZE,
    marginTop: -SCAN_SIZE / 2,
    marginBottom: -4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
    width: SCAN_SIZE,
    height: SCAN_SIZE,
    borderRadius: SCAN_SIZE / 2,
    backgroundColor: palette.blue400,
  },
  scanButton: {
    width: SCAN_SIZE,
    height: SCAN_SIZE,
    borderRadius: SCAN_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.surface,
    boxShadow: shadows.glowStrong,
  },
});

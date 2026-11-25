import { Stack } from 'expo-router';
import { colors, motion } from '@/theme';

/**
 * Scan flow stack. Each future milestone adds one screen here and nothing
 * outside this folder changes:
 *   index (Camera / Upload) → details (Condition form) → scanning → result
 */
export default function ScanLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        animationDuration: motion.duration.slow,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}

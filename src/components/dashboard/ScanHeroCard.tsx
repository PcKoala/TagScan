import { Camera, ImageUp, Sparkles } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { GradientFill } from '@/components/ui/GradientFill';
import { Text } from '@/components/ui/Text';
import { useResponsive } from '@/hooks/useResponsive';
import { palette, radius, spacing } from '@/theme';

interface ScanHeroCardProps {
  onTakePhoto: () => void;
  onUpload: () => void;
}

const MARKETPLACES = ['Shopee', 'Tokopedia', 'OLX'];

/**
 * Dense card: text may grow with iOS text size, but only up to 1.2×, so the
 * buttons and copy stay inside the card.
 */
const MAX_TEXT_SCALE = 1.2;

/** The main call to action on Home: the one navy "hero moment" in Concept A. */
export function ScanHeroCard({ onTakePhoto, onUpload }: ScanHeroCardProps) {
  const { isTablet, textWidth } = useResponsive();
  // Breakpoints use textWidth (screen width ÷ text size), so larger iOS text triggers them too.
  // Under 380: tighter padding and medium buttons.
  const compact = textWidth < 380;
  // Under 350 (e.g. Display Zoom, iPhone SE 1st gen, or larger text): buttons drop their icons so labels fit side by side.
  const tiny = textWidth < 350;
  // Under 300 (a 320pt screen with larger text): side-by-side labels can't fit, so the buttons stack, both full width.
  const stackActions = textWidth < 300;

  return (
    // The shadow sits on an outer wrapper, so overflow: 'hidden' on the inner card can't clip it.
    <View style={styles.shadow}>
      <View style={[styles.card, compact && styles.cardCompact]}>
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

        <View style={styles.eyebrow}>
          <Sparkles size={13} color={palette.blue300} strokeWidth={2.4} />
          <Text variant="overline" uppercase style={styles.eyebrowText} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
            Scan. Compare. Know.
          </Text>
        </View>

        <View style={styles.copy}>
          <Text variant="title2" color="textInverse" maxFontSizeMultiplier={MAX_TEXT_SCALE}>
            {"What's your item worth secondhand?"}
          </Text>
          <Text variant="callout" style={styles.body} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
            Snap a photo, describe its condition, and get a fair price range in seconds.
          </Text>
        </View>

        <View style={[styles.actions, stackActions && styles.actionsStacked, isTablet && styles.actionsTablet]}>
          <Button
            label="Take photo"
            icon={tiny ? undefined : Camera}
            size={compact ? 'md' : 'lg'}
            fullWidth
            onPress={onTakePhoto}
            style={styles.action}
            accessibilityHint="Opens the camera to scan an item"
          />
          <Button
            label="Upload"
            icon={tiny ? undefined : ImageUp}
            size={compact ? 'md' : 'lg'}
            variant="inverse"
            fullWidth
            onPress={onUpload}
            style={styles.action}
            accessibilityHint="Choose a photo from your gallery"
          />
        </View>

        <View style={styles.sources}>
          <Text variant="caption" style={styles.sourcesLabel} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
            Compares listings from
          </Text>
          <View style={styles.sourcePills}>
            {MARKETPLACES.map((m) => (
              <View key={m} style={styles.sourcePill}>
                <Text variant="captionMedium" style={styles.sourceText} maxFontSizeMultiplier={MAX_TEXT_SCALE}>
                  {m}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { borderRadius: radius.xl, boxShadow: '0px 14px 36px rgba(16, 42, 86, 0.24)' },
  // Height comes from content only: no fixed heights anywhere in the card.
  card: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    padding: spacing.xl,
    gap: spacing.lg,
    // Solid navy under the gradient, so white text never sits on a light background before the gradient is measured
    backgroundColor: palette.navy900,
  },
  cardCompact: { padding: spacing.lg, gap: spacing.md + 2 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  eyebrowText: { color: palette.blue300 },
  copy: { gap: spacing.sm },
  body: { color: palette.blue200 },
  // Equal-width buttons. The row stretches both to the same height.
  actions: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.sm + 2 },
  actionsStacked: { flexDirection: 'column' },
  actionsTablet: { maxWidth: 440 },
  action: { flexGrow: 1, flexBasis: 0, minWidth: 0 },
  sources: { gap: spacing.sm },
  sourcesLabel: { color: palette.blue300 },
  sourcePills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs + 2 },
  sourcePill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  sourceText: { color: palette.blue100, fontSize: 12, lineHeight: 16 },
});

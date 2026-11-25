import { router, useLocalSearchParams } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomActionBar } from '@/components/layout/BottomActionBar';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Reveal } from '@/components/motion/Reveal';
import { CategoryOptionCard } from '@/components/scan/CategoryOptionCard';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { categoryList, type CategoryId } from '@/domain/categories';
import { pickImageFromLibrary } from '@/lib/pickImage';
import { usePreferences } from '@/state/PreferencesContext';
import { useScanDraft } from '@/state/ScanDraftContext';
import { colors, spacing } from '@/theme';

/**
 * Scan step 1: Choose Category.
 *
 * The first screen of the scan flow, whichever entry point opened it:
 *   Home "Take photo", the Scan tab, History  → mode=camera  → Camera
 *   Home "Upload"                             → mode=gallery → photo library → Review
 *
 * Nothing is pre-selected unless the user set a Default category in Profile.
 * The choice is stored in the scan draft. It drives the Item Description
 * fields and the estimate. Item Description can reopen this screen with
 * `change=1` to switch category without losing the photo.
 */
export default function ChooseCategoryScreen() {
  const { mode, change } = useLocalSearchParams<{ mode?: 'camera' | 'gallery'; change?: string }>();
  const fromGallery = mode === 'gallery';
  const { categoryId, setCategory, setPrimaryPhoto } = useScanDraft();
  const { preferences } = usePreferences();

  const [selected, setSelected] = useState<CategoryId | null>(
    categoryId ?? (preferences.defaultCategory !== 'ask' ? preferences.defaultCategory : null),
  );
  // Opened from Item Description ("Change"): Continue returns there with the new category.
  const changingLater = change === '1';

  const choose = (id: CategoryId) => {
    setSelected(id);
    // In change mode nothing is committed until "Update category". Leaving with Back keeps the old choice.
    if (!changingLater) setCategory(id);
  };

  const proceed = async () => {
    if (!selected) return;
    setCategory(selected);
    if (changingLater) {
      router.back();
      return;
    }
    if (fromGallery) {
      const uri = await pickImageFromLibrary();
      if (uri) {
        setPrimaryPhoto(uri, 'gallery');
        router.push('/scan/review');
      }
      return;
    }
    router.push('/scan/camera');
  };

  return (
    <View style={styles.root}>
      <Screen edges={['top']}>
        <ScreenHeader
          title="What are you scanning?"
          subtitle="Pick a category so we ask the right questions about your item."
          back
        />
        <View style={styles.list} accessibilityRole="radiogroup">
          {categoryList.map((c, i) => (
            <Reveal key={c.id} index={i}>
              <CategoryOptionCard category={c} selected={selected === c.id} onPress={() => choose(c.id)} />
            </Reveal>
          ))}
        </View>
        <Text variant="caption" color="textMuted" style={styles.hint}>
          Not sure? Pick the closest match. You can change it on the next screens.
        </Text>
      </Screen>

      <BottomActionBar>
        <Button
          label={changingLater ? 'Update category' : fromGallery ? 'Continue to photos' : 'Continue to camera'}
          icon={ArrowRight}
          iconPosition="trailing"
          size="lg"
          fullWidth
          disabled={!selected}
          onPress={proceed}
          style={styles.flex}
          accessibilityHint={selected ? undefined : 'Select a category first'}
        />
      </BottomActionBar>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  list: { gap: spacing.md },
  hint: { marginTop: spacing.lg, paddingHorizontal: spacing.xs },
  flex: { flex: 1 },
});

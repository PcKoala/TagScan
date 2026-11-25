import { router, useLocalSearchParams } from 'expo-router';
import { ArrowRight, Camera, Check, ImageIcon, RefreshCw, Trash2 } from 'lucide-react-native';
import { Image, StyleSheet, View } from 'react-native';
import { BottomActionBar } from '@/components/layout/BottomActionBar';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { pickImageFromLibrary } from '@/lib/pickImage';
import { useScanDraft } from '@/state/ScanDraftContext';
import { colors, radius, spacing } from '@/theme';

const TIPS = ['The whole item is in the photo', 'Good, even lighting', 'Brand or model visible if possible'];

/**
 * Scan step 2: Review the photo.
 * Works for both sources. A camera photo can be retaken. A gallery photo can be
 * replaced. Either can be removed. Continue goes to the item details step.
 */
export default function ReviewPhotoScreen() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const cameraIsBehind = from === 'camera';
  const { primaryPhoto, source, setPrimaryPhoto, clearPhotos } = useScanDraft();

  const replaceFromGallery = async () => {
    const uri = await pickImageFromLibrary();
    if (uri) setPrimaryPhoto(uri, 'gallery');
  };

  const openCamera = () => {
    clearPhotos();
    // Go back to the camera if it's underneath, otherwise open it in its place.
    if (cameraIsBehind) router.back();
    else router.replace('/scan/camera');
  };

  return (
    <View style={styles.root}>
      <Screen edges={['top']}>
        <ScreenHeader
          title="Review photo"
          subtitle={primaryPhoto ? 'Make sure the item is sharp and fully visible.' : 'Add a photo of the item to price.'}
          back
        />

        {primaryPhoto ? (
          <View style={styles.content}>
            <View style={styles.photoShadow}>
              <View style={styles.photoFrame}>
                <Image
                  source={{ uri: primaryPhoto.uri }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                  accessibilityLabel="Selected item photo"
                />
                <View style={styles.photoTop}>
                  <Badge
                    label={source === 'camera' ? 'From camera' : 'From gallery'}
                    tone="inverse"
                    icon={source === 'camera' ? Camera : ImageIcon}
                  />
                  <IconButton icon={Trash2} accessibilityLabel="Remove photo" onPress={clearPhotos} />
                </View>
              </View>
            </View>

            <Card variant="tinted" padding="lg">
              <View style={styles.tips}>
                <Text variant="overline" color="primaryOnSoft" uppercase>
                  For the best estimate
                </Text>
                {TIPS.map((tip) => (
                  <View key={tip} style={styles.tip}>
                    <View style={styles.tipIcon}>
                      <Check size={12} color={colors.textInverse} strokeWidth={3} />
                    </View>
                    <Text variant="callout" color="text">
                      {tip}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>
          </View>
        ) : (
          <View style={styles.empty}>
            <EmptyState
              icon={ImageIcon}
              title="No photo selected"
              description="Take a new photo or choose one from your gallery to continue."
            />
            <View style={styles.emptyActions}>
              <Button label="Choose from gallery" icon={ImageIcon} size="lg" fullWidth onPress={replaceFromGallery} />
              <Button label="Use camera" icon={Camera} size="lg" variant="secondary" fullWidth onPress={openCamera} />
            </View>
          </View>
        )}
      </Screen>

      {primaryPhoto && (
        <BottomActionBar>
          {source === 'camera' ? (
            <Button label="Retake" icon={RefreshCw} variant="outline" size="lg" onPress={openCamera} style={styles.secondary} />
          ) : (
            <Button label="Replace" icon={RefreshCw} variant="outline" size="lg" onPress={replaceFromGallery} style={styles.secondary} />
          )}
          <Button
            label="Continue"
            icon={ArrowRight}
            iconPosition="trailing"
            size="lg"
            onPress={() => router.push('/scan/details')}
            style={styles.primary}
          />
        </BottomActionBar>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { gap: spacing.xl },
  photoShadow: { borderRadius: radius.xl, boxShadow: '0px 10px 28px rgba(16, 42, 86, 0.16)' },
  photoFrame: {
    aspectRatio: 4 / 5,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surfaceSunken,
  },
  photoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  tips: { gap: spacing.md },
  tip: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tipIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { flex: 1, justifyContent: 'center', gap: spacing.lg, paddingBottom: spacing.huge },
  emptyActions: { gap: spacing.md },
  secondary: { flex: 1 },
  primary: { flex: 1.4 },
});

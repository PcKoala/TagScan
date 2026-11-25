import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { Camera, ChevronLeft, Flashlight, FlashlightOff, ImageIcon, SwitchCamera, type LucideIcon } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { ScanFrame } from '@/components/scan/ScanFrame';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useResponsive } from '@/hooks/useResponsive';
import { pickImageFromLibrary } from '@/lib/pickImage';
import { useScanDraft } from '@/state/ScanDraftContext';
import { motion, palette, spacing } from '@/theme';

/**
 * Scan step 2: Camera (after Choose Category).
 * Live preview, scan frame, shutter, gallery shortcut, flip and torch.
 * The captured photo goes into the scan draft, then we move on to Review.
 */
export default function CameraScreen() {
  const [permission, requestPermission] = useCameraPermissions();

  // Dark status bar text everywhere else. Light while the camera is focused.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle('dark');
    }, []),
  );

  if (!permission) {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator color={palette.white} />
      </View>
    );
  }

  if (!permission.granted) {
    return <PermissionScreen canAskAgain={permission.canAskAgain} onRequest={requestPermission} />;
  }

  return <CameraCapture />;
}

function CameraCapture() {
  const insets = useSafeAreaInsets();
  const { width, height } = useResponsive();
  const { setPrimaryPhoto } = useScanDraft();
  const cameraRef = useRef<CameraView>(null);
  const [facing, setFacing] = useState<CameraType>('back');
  const [torch, setTorch] = useState(false);
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const flash = useSharedValue(0);
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));

  // Frame: 78% of the shorter side, capped for tablets, 4:5 like a product photo.
  const frameW = Math.min(Math.min(width, height) * 0.78, 420);
  const frameH = frameW * 1.2;

  const capture = async () => {
    if (!cameraRef.current || !ready || capturing) return;
    setCapturing(true);
    flash.set(withSequence(withTiming(0.85, { duration: 60 }), withTiming(0, motion.timing(motion.duration.base))));
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.85 });
      if (photo?.uri) {
        setTorch(false);
        setPrimaryPhoto(photo.uri, 'camera');
        router.push({ pathname: '/scan/review', params: { from: 'camera' } });
      }
    } finally {
      setCapturing(false);
    }
  };

  const openGallery = async () => {
    const uri = await pickImageFromLibrary();
    if (uri) {
      setPrimaryPhoto(uri, 'gallery');
      router.push({ pathname: '/scan/review', params: { from: 'camera' } });
    }
  };

  return (
    <View style={styles.root}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing={facing}
        enableTorch={torch}
        onCameraReady={() => setReady(true)}
      />
      {/* Light vignette so the controls read on bright scenes */}
      <View style={[styles.shade, styles.shadeTop, { height: insets.top + 96 }]} pointerEvents="none" />
      <View style={[styles.shade, styles.shadeBottom, { height: insets.bottom + 180 }]} pointerEvents="none" />

      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <ControlButton
          icon={ChevronLeft}
          label="Back to categories"
          onPress={() => router.back()}
        />
        <Text variant="headline" color="textInverse">
          Scan item
        </Text>
        <ControlButton
          icon={torch ? Flashlight : FlashlightOff}
          label={torch ? 'Turn flashlight off' : 'Turn flashlight on'}
          active={torch}
          onPress={() => setTorch((t) => !t)}
          disabled={facing === 'front'}
        />
      </View>

      {/* Viewfinder */}
      <View style={styles.center} pointerEvents="none">
        <ScanFrame width={frameW} height={frameH} />
        <View style={styles.hint}>
          <Text variant="calloutMedium" color="textInverse" align="center">
            Fit the whole item inside the frame
          </Text>
        </View>
      </View>

      {/* Controls */}
      <View style={[styles.controls, { paddingBottom: insets.bottom + spacing.xxl }]}>
        <ControlButton icon={ImageIcon} label="Choose from gallery" onPress={openGallery} size={52} square />
        <Shutter onPress={capture} disabled={!ready || capturing} />
        <ControlButton
          icon={SwitchCamera}
          label="Switch camera"
          onPress={() => setFacing((f) => (f === 'back' ? 'front' : 'back'))}
          size={52}
        />
      </View>

      <Animated.View style={[StyleSheet.absoluteFill, styles.flash, flashStyle]} pointerEvents="none" />
    </View>
  );
}

function Shutter({ onPress, disabled }: { onPress: () => void; disabled: boolean }) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      scaleTo={0.9}
      accessibilityLabel="Take photo"
      style={[styles.shutter, disabled && { opacity: 0.6 }]}
    >
      <View style={styles.shutterInner} />
    </PressableScale>
  );
}

function ControlButton({
  icon: Icon,
  label,
  onPress,
  size = 44,
  square,
  active,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  size?: number;
  square?: boolean;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected: active }}
      hitSlop={8}
      style={({ pressed }) => [
        styles.control,
        { width: size, height: size, borderRadius: square ? 14 : size / 2 },
        active && styles.controlActive,
        (pressed || disabled) && { opacity: disabled ? 0.35 : 0.7 },
      ]}
    >
      <Icon size={size * 0.44} color={active ? palette.navy900 : palette.white} strokeWidth={2} />
    </Pressable>
  );
}

function PermissionScreen({ canAskAgain, onRequest }: { canAskAgain: boolean; onRequest: () => void }) {
  const { setPrimaryPhoto } = useScanDraft();

  const chooseFromGallery = async () => {
    const uri = await pickImageFromLibrary();
    if (uri) {
      setPrimaryPhoto(uri, 'gallery');
      router.replace('/scan/review');
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title="Camera access" back />
      <View style={styles.permissionBody}>
        <EmptyState
          icon={Camera}
          title={canAskAgain ? 'Allow camera access' : 'Camera access is off'}
          description={
            canAskAgain
              ? 'TagScan needs your camera to photograph the item you want to price. Photos stay on your device.'
              : 'Turn on camera access for TagScan in Settings, or upload a photo from your gallery instead.'
          }
        />
        <View style={styles.permissionActions}>
          {canAskAgain ? (
            <Button label="Allow camera" icon={Camera} size="lg" fullWidth onPress={onRequest} />
          ) : (
            <Button label="Open Settings" size="lg" fullWidth onPress={() => Linking.openSettings()} />
          )}
          <Button label="Choose from gallery instead" variant="ghost" fullWidth icon={ImageIcon} onPress={chooseFromGallery} />
        </View>
      </View>
    </Screen>
  );
}

const SHUTTER = 78;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  shade: { position: 'absolute', left: 0, right: 0 },
  shadeTop: { top: 0, backgroundColor: 'rgba(0,0,0,0.28)' },
  shadeBottom: { bottom: 0, backgroundColor: 'rgba(0,0,0,0.32)' },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
  },
  hint: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    backgroundColor: 'rgba(10, 28, 61, 0.55)',
  },
  controls: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  control: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  controlActive: { backgroundColor: palette.white },
  shutter: {
    width: SHUTTER,
    height: SHUTTER,
    borderRadius: SHUTTER / 2,
    borderWidth: 4,
    borderColor: palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: SHUTTER - 18,
    height: SHUTTER - 18,
    borderRadius: (SHUTTER - 18) / 2,
    backgroundColor: palette.white,
  },
  flash: { backgroundColor: '#fff' },
  permissionBody: { flex: 1, justifyContent: 'center', gap: spacing.lg, paddingBottom: spacing.huge },
  permissionActions: { gap: spacing.sm },
});

import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking } from 'react-native';

/**
 * Opens the photo library and returns the chosen image's URI, or null if the
 * user cancelled. On iOS 14+ the system picker needs no library permission.
 * Android may ask, and if access is denied we offer to open Settings.
 */
export async function pickImageFromLibrary(): Promise<string | null> {
  const uris = await pickImagesFromLibrary(1);
  return uris[0] ?? null;
}

/** Like `pickImageFromLibrary`, but lets the user select up to `limit` photos at once. Empty if cancelled. */
export async function pickImagesFromLibrary(limit: number): Promise<string[]> {
  if (limit < 1) return [];
  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsMultipleSelection: limit > 1,
      selectionLimit: limit,
    });
    if (result.canceled || !result.assets?.length) return [];
    return result.assets.slice(0, limit).map((a) => a.uri);
  } catch {
    const permission = await ImagePicker.getMediaLibraryPermissionsAsync().catch(() => null);
    if (permission && !permission.granted && !permission.canAskAgain) {
      Alert.alert('Photo access is off', 'Allow TagScan to access your photos in Settings to upload an item.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
    } else {
      Alert.alert('Could not open photos', 'Please try again.');
    }
    return [];
  }
}

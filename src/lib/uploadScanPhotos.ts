import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { ScanPhoto } from '@/domain/scan';
import { supabase } from '@/lib/supabase';

/**
 * Uploads a scan's photos to the private `scan-photos` bucket.
 *
 * Each photo is resized to at most 1600 px on its longest side and re-encoded
 * as JPEG (quality 0.75, roughly 300–600 KB), which is what the bucket accepts
 * (image/jpeg, ≤ 2 MB). Paths follow the Storage policy exactly:
 *   {userId}/{clientRef}/{photoId}.jpg      main photo first
 * Existing files are never overwritten (no update policy), so a retry that
 * finds a photo already uploaded simply reuses it.
 */
const MAX_SIDE = 1600;
const QUALITY = 0.75;
const BUCKET = 'scan-photos';

/** Storage file names allow [A-Za-z0-9_-]{1,64}. */
const safeName = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64) || 'photo';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** Base64 → bytes, without relying on atob (not on every RN runtime). */
function decodeBase64(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const bytes = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let buffer = 0;
  let bits = 0;
  let out = 0;
  for (let i = 0; i < clean.length; i++) {
    buffer = (buffer << 6) | B64.indexOf(clean[i]);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes[out++] = (buffer >> bits) & 0xff;
    }
  }
  return bytes.subarray(0, out);
}

async function toJpeg(uri: string): Promise<Uint8Array> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const longest = Math.max(original.width, original.height);
  const image =
    longest > MAX_SIDE
      ? await ImageManipulator.manipulate(uri)
          .resize(original.width >= original.height ? { width: MAX_SIDE } : { height: MAX_SIDE })
          .renderAsync()
      : original;
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: QUALITY, base64: true });
  if (!saved.base64) throw new Error('Could not prepare the photo.');
  return decodeBase64(saved.base64);
}

/** Paths already uploaded in this app session (recognize, then save, reuse them). */
const uploaded = new Map<string, string>();

/** Uploads every photo and returns their Storage paths (main photo first). */
export async function uploadScanPhotos(userId: string, clientRef: string, photos: ScanPhoto[]): Promise<string[]> {
  const ordered = [...photos].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  const paths: string[] = [];
  const used = new Set<string>();

  for (const photo of ordered) {
    let name = safeName(photo.id);
    while (used.has(name)) name = `${name.slice(0, 60)}_${used.size}`;
    used.add(name);
    const path = `${userId}/${clientRef}/${name}.jpg`;
    const cacheKey = `${path}|${photo.uri}`;
    if (uploaded.has(cacheKey)) {
      paths.push(path);
      continue;
    }

    const bytes = await toJpeg(photo.uri);
    const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
    // Already there from an earlier attempt: same name = same photo (no overwrites allowed).
    if (error && !/exists|duplicate/i.test(error.message)) throw error;
    uploaded.set(cacheKey, path);
    paths.push(path);
  }
  return paths;
}

import type { ItemSubmission, ScanPhoto } from '@/domain/scan';
import { supabase } from '@/lib/supabase';
import { uploadScanPhotos } from '@/lib/uploadScanPhotos';
import type { Recognition } from './recognitionMerge';

/**
 * Photo recognition through the analyze-scan Edge Function (Gemini runs on the
 * server; the key never reaches the app). Uploads the photos first, since the
 * function only reads the user's own uploaded files.
 *
 * Never throws for recognition problems: the scan continues from the user's
 * description, with a note saying photo recognition was skipped. Upload
 * failures do throw (the scan can't be saved without its photos).
 */
export async function recognizeItem(args: {
  userId: string;
  clientRef: string;
  photos: ScanPhoto[];
  submission: ItemSubmission;
}): Promise<{ recognition: Recognition | null; unavailable?: string }> {
  const photoPaths = await uploadScanPhotos(args.userId, args.clientRef, args.photos);
  try {
    const { data, error } = await supabase.functions.invoke('analyze-scan', {
      body: { action: 'recognize', client_ref: args.clientRef, photo_paths: photoPaths, submission: args.submission },
    });
    if (error || !data?.ok || !data.recognition) throw error ?? new Error('no recognition');
    return { recognition: data.recognition as Recognition };
  } catch {
    return { recognition: null, unavailable: 'Photo recognition was unavailable, so the item was identified from your description only.' };
  }
}

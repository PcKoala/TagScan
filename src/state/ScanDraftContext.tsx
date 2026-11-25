import { createContext, use, useMemo, useState, type ReactNode } from 'react';
import type { CategoryId } from '@/domain/categories';
import type { ItemSubmission, ScanPhoto } from '@/domain/scan';

/**
 * The in-progress scan, shared by every step of the scan flow
 * (choose category → camera / upload → review → item description → scanning → result).
 *
 * `id` is created with the draft and becomes the ScanRecord id. Running the
 * analysis again for the same draft updates that record instead of adding a
 * duplicate to History.
 */
export type PhotoSource = 'camera' | 'gallery';

interface ScanDraft {
  id: string;
  /** Chosen on the first step. Null until the user picks: never defaulted to Electronics. */
  categoryId: CategoryId | null;
  photos: ScanPhoto[];
  source: PhotoSource | null;
  /** What the user entered on Item Description. Kept when they go back to edit. */
  submission: ItemSubmission | null;
}

interface ScanDraftContextValue extends ScanDraft {
  /** The main photo used for recognition (the first one). */
  primaryPhoto: ScanPhoto | undefined;
  setPrimaryPhoto: (uri: string, source: PhotoSource) => void;
  clearPhotos: () => void;
  /** Append extra photos after the main one. */
  addPhotos: (uris: string[]) => void;
  /** Remove one extra photo (the main photo is replaced on the Review screen instead). */
  removePhoto: (id: string) => void;
  setCategory: (categoryId: CategoryId) => void;
  setSubmission: (submission: ItemSubmission) => void;
  reset: () => void;
}

const ScanDraftContext = createContext<ScanDraftContextValue | null>(null);

const newDraft = (): ScanDraft => ({
  id: `scn_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  categoryId: null,
  photos: [],
  source: null,
  submission: null,
});

export function ScanDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<ScanDraft>(newDraft);

  const value = useMemo<ScanDraftContextValue>(
    () => ({
      ...draft,
      primaryPhoto: draft.photos.find((p) => p.isPrimary) ?? draft.photos[0],
      setPrimaryPhoto: (uri, source) =>
        setDraft((d) => ({ ...d, source, photos: [{ id: `photo_${Date.now()}`, uri, isPrimary: true }] })),
      clearPhotos: () => setDraft((d) => ({ ...d, photos: [] })),
      addPhotos: (uris) =>
        setDraft((d) => ({
          ...d,
          photos: [
            ...d.photos,
            ...uris.map((uri, i) => ({
              id: `photo_${Date.now()}_${i}`,
              uri,
              // The first photo stays the main one; only an empty draft gets a new main photo.
              isPrimary: d.photos.length === 0 && i === 0,
            })),
          ],
        })),
      removePhoto: (id) =>
        setDraft((d) => ({ ...d, photos: d.photos.filter((p) => p.id !== id || p.isPrimary) })),
      setCategory: (categoryId) => setDraft((d) => ({ ...d, categoryId })),
      setSubmission: (submission) => setDraft((d) => ({ ...d, submission })),
      reset: () => setDraft(newDraft()),
    }),
    [draft],
  );

  return <ScanDraftContext value={value}>{children}</ScanDraftContext>;
}

export function useScanDraft(): ScanDraftContextValue {
  const ctx = use(ScanDraftContext);
  if (!ctx) throw new Error('useScanDraft must be used inside ScanDraftProvider');
  return ctx;
}

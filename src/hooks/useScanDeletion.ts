import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { scanRepository, type DeletedScan } from '@/data/scanRepository';
import type { ScanRecord } from '@/domain/scan';

/** How long the "Item deleted · UNDO" snackbar offers Undo. */
export const UNDO_WINDOW_MS = 5000;

export interface PendingUndo {
  /** Changes on every delete, so the snackbar re-appears and its timer restarts. */
  key: number;
  deleted: DeletedScan;
}

/**
 * Delete-with-Undo on top of `useScans()` data.
 *
 * The delete is written to storage straight away (so it survives a restart
 * even if the app is closed during the Undo window), and Undo writes the
 * record back. Because the repository answers with simulated latency, the
 * list is also updated optimistically: deleted ids are hidden and restored
 * records shown at once, until the repository's own list catches up.
 */
export function useScanDeletion(scans: ScanRecord[]) {
  const [hiddenIds, setHiddenIds] = useState<ReadonlySet<string>>(new Set());
  const [restored, setRestored] = useState<ScanRecord[]>([]);
  const [pending, setPending] = useState<PendingUndo | null>(null);
  // Guards against a double tap deleting (or restoring) the same item twice.
  const busy = useRef(new Set<string>());

  const remove = useCallback(async (scan: ScanRecord) => {
    if (busy.current.has(scan.id)) return;
    busy.current.add(scan.id);
    setHiddenIds((prev) => new Set(prev).add(scan.id));
    setRestored((prev) => prev.filter((r) => r.id !== scan.id));
    try {
      const deleted = await scanRepository.remove(scan.id);
      // undefined: it was already deleted, so there's nothing to undo.
      if (deleted) setPending({ key: Date.now(), deleted });
    } finally {
      busy.current.delete(scan.id);
    }
  }, []);

  const undo = useCallback(async () => {
    if (!pending) return;
    const { record } = pending.deleted;
    if (busy.current.has(record.id)) return;
    busy.current.add(record.id);
    setPending(null);
    setHiddenIds((prev) => {
      const next = new Set(prev);
      next.delete(record.id);
      return next;
    });
    setRestored((prev) => [...prev.filter((r) => r.id !== record.id), record]);
    try {
      await scanRepository.restore(pending.deleted);
    } finally {
      busy.current.delete(record.id);
    }
  }, [pending]);

  /** The Undo window ended: the delete (already stored) is now final. */
  const dismiss = useCallback(() => setPending(null), []);

  // Drop optimistic entries once the repository's list reflects them.
  useEffect(() => {
    const ids = new Set(scans.map((s) => s.id));
    setHiddenIds((prev) => {
      const next = new Set([...prev].filter((id) => ids.has(id) || busy.current.has(id)));
      return next.size === prev.size ? prev : next;
    });
    setRestored((prev) => {
      const next = prev.filter((r) => !ids.has(r.id));
      return next.length === prev.length ? prev : next;
    });
  }, [scans]);

  const visible = useMemo(() => {
    const ids = new Set(scans.map((s) => s.id));
    const merged = [...scans, ...restored.filter((r) => !ids.has(r.id))].filter((s) => !hiddenIds.has(s.id));
    return restored.length ? merged.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : merged;
  }, [scans, restored, hiddenIds]);

  return { visible, remove, undo, dismiss, pending };
}

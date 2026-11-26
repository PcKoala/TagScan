import { useEffect, useState } from 'react';
import { scanRepository } from '@/data/scanRepository';
import type { ScanRecord, ScanStats } from '@/domain/scan';

interface ScansState {
  scans: ScanRecord[];
  stats: ScanStats;
  loading: boolean;
}

const emptyStats: ScanStats = { totalScans: 0, savedItems: 0, recentScans: 0 };

/**
 * Loads scans and stats from the repository, and reloads when it changes (a
 * new scan, Save or Unsave). Async already, so a real backend can replace it.
 */
export function useScans(): ScansState {
  const [state, setState] = useState<ScansState>({ scans: [], stats: emptyStats, loading: true });

  useEffect(() => {
    let active = true;
    const load = () =>
      Promise.all([scanRepository.list(), scanRepository.stats()])
        .then(([scans, stats]) => {
          if (active) setState({ scans, stats, loading: false });
        })
        // Offline / server error: stop the skeletons, keep what was shown.
        .catch(() => active && setState((s) => ({ ...s, loading: false })));
    load();
    const unsubscribe = scanRepository.subscribe(load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return state;
}

/** One scan by id, kept up to date (e.g. its saved flag). */
export function useScan(id: string | undefined) {
  const [scan, setScan] = useState<ScanRecord | undefined>();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let active = true;
    const load = () =>
      scanRepository
        .get(id)
        .then((r) => {
          if (active) {
            setScan(r);
            setLoading(false);
          }
        })
        .catch(() => active && setLoading(false));
    load();
    const unsubscribe = scanRepository.subscribe(load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [id]);

  return { scan, loading: !!id && loading };
}

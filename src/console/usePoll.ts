import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

/* Polls a console GET endpoint while the tab is visible. Keeps the last good
   data on a transient failure so live screens do not flash empty. */
export function usePoll<T>(path: string | null, intervalMs = 5000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);
  const pathRef = useRef(path);
  pathRef.current = path;

  const load = useCallback(async () => {
    const p = pathRef.current;
    if (!p) return;
    try {
      const res = await api.get<T>(p);
      if (pathRef.current === p) {
        setData(res);
        setError(null);
      }
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    setData(null);
    void load();
    if (!path || intervalMs <= 0) return;
    const id = window.setInterval(() => {
      if (!document.hidden) void load();
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [path, intervalMs, load]);

  return { data, error, loading, reload: load };
}

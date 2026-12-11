import { useCallback, useEffect, useState, DependencyList } from 'react';
import { api, errMsg } from './api';

/** Fetch helper with loading/error state and manual reload. */
export function useFetch<T>(path: string | null, query?: Record<string, any>, deps: DependencyList = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(!!path);
  const [error, setError] = useState('');
  const key = JSON.stringify(query || {});
  const load = useCallback(() => {
    if (!path) return;
    setLoading(true); setError('');
    api<T>(path, { query }).then(setData).catch((e) => setError(errMsg(e))).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [load, ...deps]);
  return { data, loading, error, reload: load, setData };
}

export function useDebounced<T>(value: T, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

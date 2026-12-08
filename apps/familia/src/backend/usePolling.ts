import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Consulta periódica (la demo no usa Realtime). Devuelve los datos, si la última consulta falló
 * y una función para refrescar al momento tras una acción.
 */
export function usePolling<T>(load: () => Promise<T>, intervalMs = 2000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const loadRef = useRef(load);
  loadRef.current = load;

  const refresh = useCallback(async () => {
    try {
      setData(await loadRef.current());
      setError(null);
    } catch (e) {
      setError(e);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const id = setInterval(() => void refresh(), intervalMs);
    return () => clearInterval(id);
  }, [refresh, intervalMs]);

  return { data, error, refresh };
}

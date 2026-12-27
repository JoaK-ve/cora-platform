import { useEffect } from 'react';
import { AppState } from 'react-native';

/** Ejecuta `onActive` al montar y cada vez que la app vuelve a primer plano. */
export function useOnAppActive(onActive: () => void): void {
  useEffect(() => {
    onActive();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') onActive();
    });
    return () => sub.remove();
  }, [onActive]);
}

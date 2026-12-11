import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import CoraDiagnostics, { type CaptureStatus } from '../../modules/cora-diagnostics';

const POLL_MS = 1_000;

/**
 * Estado real de la captura consultado al módulo nativo: al recibir eventos y, mientras la app
 * está visible, cada segundo (para que la antigüedad de la última captura avance).
 */
export function useCaptureStatus(): { status: CaptureStatus | null; refresh: () => void } {
  const [status, setStatus] = useState<CaptureStatus | null>(null);

  const refresh = useCallback(() => {
    setStatus(CoraDiagnostics.getCaptureStatus());
  }, []);

  useEffect(() => {
    refresh();
    const sub = CoraDiagnostics.addListener('onCaptureChange', refresh);
    let timer: ReturnType<typeof setInterval> | null = setInterval(refresh, POLL_MS);
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
        if (!timer) timer = setInterval(refresh, POLL_MS);
      } else if (timer) {
        clearInterval(timer);
        timer = null;
      }
    });
    return () => {
      sub.remove();
      appSub.remove();
      if (timer) clearInterval(timer);
    };
  }, [refresh]);

  return { status, refresh };
}

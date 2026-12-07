/**
 * Presentación de las sesiones de captura (P-2, P-4, P-5 de la investigación HF-03/HF-04).
 */
import type {
  CaptureStatus,
  SessionOutcome,
  SessionTimeBasis,
} from '../../modules/cora-diagnostics/src/CoraDiagnostics.types';
import { formatAgo } from './captureHealth';

/** Etiqueta inequívoca de hasta cuándo se cuentan las capturas esperadas (P-2). */
export function describeTimeBasis(basis: SessionTimeBasis): string {
  switch (basis) {
    case 'HASTA_AHORA':
      return 'esperadas hasta ahora';
    case 'HASTA_FIN_REGISTRADO':
      return 'esperadas hasta la parada';
    case 'HASTA_ULTIMA_MUESTRA':
      return 'esperadas hasta la última muestra; fin real desconocido';
  }
}

/**
 * Clave que cambia cuando la lista de sesiones guardadas debe volver a leerse (P-4): cambio de
 * estado del servicio, de sesión, de motivo de parada o llegada de una muestra.
 */
export function sessionsRefreshKey(status: CaptureStatus | null): string {
  if (!status) return 'sin-estado';
  return [
    status.state,
    status.session?.id ?? '-',
    status.lastStopReason ?? '-',
    status.session?.receivedSamples ?? '-',
  ].join('|');
}

const STOP_OUTCOMES: readonly SessionOutcome[] = [
  'USUARIO',
  'PERMISO_RETIRADO',
  'FALLO_AL_INICIAR',
  'SISTEMA',
  'DESCONOCIDO',
];

/**
 * Momento relativo de la parada (P-5). Solo para sesiones con parada registrada; `null` para las
 * que siguen en curso o terminaron sin parada (interrumpidas).
 */
export function describeStopMoment(
  outcome: SessionOutcome,
  stoppedAgoMs: number | null,
): string | null {
  if (!STOP_OUTCOMES.includes(outcome)) return null;
  return stoppedAgoMs === null
    ? 'momento de la parada desconocido (arranque anterior de la app)'
    : `parada ${formatAgo(stoppedAgoMs)}`;
}

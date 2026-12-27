/**
 * Textos de la cola SOS de prueba. Distinguen persistencia local, intento de envío y recepción
 * por el servidor; ninguno sugiere entrega, lectura o atención por una persona (PT-11, PT-15).
 */
import type {
  SosEvent,
  SosState,
  StoredSession,
} from '../../modules/cora-diagnostics/src/CoraDiagnostics.types';

export interface StateView {
  readonly label: string;
  readonly tone: 'ok' | 'warn' | 'error' | 'info' | 'muted';
}

export function describeSosState(state: SosState): StateView {
  switch (state) {
    case 'LOCAL':
      return { label: 'Guardado en el teléfono', tone: 'info' };
    case 'PENDIENTE':
      return { label: 'Guardado en el teléfono, pendiente', tone: 'warn' };
    case 'ENVIANDO':
      return { label: 'Intento de envío en curso, sin confirmar', tone: 'info' };
    case 'RECIBIDO_SERVIDOR':
      return { label: 'Recibido por el servidor de pruebas', tone: 'ok' };
    case 'FALLIDO':
      return { label: 'Fallido (conservado)', tone: 'error' };
  }
}

/** Palabras que la app no puede usar para un SOS: implicarían entrega o atención humana. */
export const FORBIDDEN_SOS_WORDS = [
  'enviado',
  'entregado',
  'leído',
  'atendido',
  'avisado',
  'notificado',
] as const;

export const ANTIGUO_TEXT =
  'ANTIGUO: más de 24 h pendiente (solo pruebas). No significa entregado ni recibido; no se borra.';

export function describePayload(event: SosEvent): string {
  if (!event.payloadReadable || !event.payload) {
    return 'Contenido cifrado no legible';
  }
  const p = event.payload;
  if (p.simulated) {
    return `Posición SIMULADA: ${p.simulated.label} (${p.simulated.latitude.toFixed(1)}, ${p.simulated.longitude.toFixed(1)})`;
  }
  if (!p.hadPosition) return 'Sin posición (no había captura)';
  const accuracy =
    p.accuracyBucketM === null ? 'precisión desconocida' : `precisión ≤ ${p.accuracyBucketM} m`;
  const age =
    p.positionAgeMs === null ? '' : `, captura de hace ${Math.round(p.positionAgeMs / 1000)} s`;
  return `Había posición real (sin coordenadas): ${accuracy}${age}`;
}

export function describeSessionOutcome(outcome: StoredSession['outcome']): StateView {
  switch (outcome) {
    case 'EN_CURSO':
      return { label: 'En curso', tone: 'ok' };
    case 'INTERRUMPIDA':
      return { label: 'Interrumpida: el proceso terminó sin parada registrada', tone: 'warn' };
    case 'USUARIO':
      return { label: 'Detenida por el usuario', tone: 'muted' };
    case 'PERMISO_RETIRADO':
      return { label: 'Detenida: permiso retirado', tone: 'warn' };
    case 'FALLO_AL_INICIAR':
      return { label: 'No pudo iniciarse', tone: 'error' };
    case 'SISTEMA':
      return { label: 'Detenida por Android', tone: 'warn' };
    case 'DESCONOCIDO':
      return { label: 'Fin desconocido', tone: 'muted' };
  }
}

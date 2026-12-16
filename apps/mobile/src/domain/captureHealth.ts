/**
 * Traducción honesta del estado nativo de captura a lo que ve el tester.
 *
 * Regla (plan §3.2): la app nunca muestra como activa una captura detenida. «Activa» exige a la
 * vez: estado nativo ACTIVO, servicio registrado por Android como servicio en primer plano y una
 * muestra reciente. La notificación no cuenta como prueba (C-013).
 */
import type {
  CaptureStatus,
  StopReason,
} from '../../modules/cora-diagnostics/src/CoraDiagnostics.types';

export type CaptureHealth =
  | 'DETENIDA'
  | 'INICIANDO'
  | 'DETENIENDO'
  | 'ACTIVA'
  | 'ACTIVA_ESPERANDO_PRIMERA_MUESTRA'
  | 'ACTIVA_SIN_MUESTRAS_RECIENTES'
  | 'ACTIVA_UBICACION_NO_DISPONIBLE'
  | 'INCOHERENTE';

/** Margen sobre el doble del intervalo antes de declarar que faltan muestras. */
export const STALE_MARGIN_MS = 5_000;
/** Tiempo de gracia para la primera muestra (arranque en frío del GPS). */
export const FIRST_FIX_GRACE_MS = 60_000;

export function deriveCaptureHealth(status: CaptureStatus): CaptureHealth {
  switch (status.state) {
    case 'DETENIDO':
      return 'DETENIDA';
    case 'INICIANDO':
      return 'INICIANDO';
    case 'DETENIENDO':
      return 'DETENIENDO';
    case 'ACTIVO':
      break;
  }
  const session = status.session;
  if (!status.serviceRegisteredWithSystem || !session) {
    return 'INCOHERENTE';
  }
  if (status.locationAvailable === false || !status.locationServicesEnabled) {
    return 'ACTIVA_UBICACION_NO_DISPONIBLE';
  }
  const staleAfter = session.intervalMs * 2 + STALE_MARGIN_MS;
  if (!session.lastSample) {
    return session.elapsedMs <= Math.max(staleAfter, FIRST_FIX_GRACE_MS)
      ? 'ACTIVA_ESPERANDO_PRIMERA_MUESTRA'
      : 'ACTIVA_SIN_MUESTRAS_RECIENTES';
  }
  return session.lastSample.agoMs > staleAfter ? 'ACTIVA_SIN_MUESTRAS_RECIENTES' : 'ACTIVA';
}

export interface HealthView {
  readonly title: string;
  readonly tone: 'ok' | 'warn' | 'error' | 'muted' | 'info';
  readonly detail: string;
}

export function describeHealth(health: CaptureHealth): HealthView {
  switch (health) {
    case 'DETENIDA':
      return { title: 'Detenida', tone: 'muted', detail: 'No se está capturando la ubicación.' };
    case 'INICIANDO':
      return {
        title: 'Iniciando…',
        tone: 'info',
        detail: 'Arrancando el servicio en primer plano.',
      };
    case 'DETENIENDO':
      return { title: 'Deteniendo…', tone: 'info', detail: 'Parando el servicio.' };
    case 'ACTIVA':
      return {
        title: 'Activa',
        tone: 'ok',
        detail: 'El servicio está en marcha y llegan capturas.',
      };
    case 'ACTIVA_ESPERANDO_PRIMERA_MUESTRA':
      return {
        title: 'Activa, esperando la primera captura',
        tone: 'info',
        detail: 'El servicio está en marcha; aún no ha llegado ninguna captura.',
      };
    case 'ACTIVA_SIN_MUESTRAS_RECIENTES':
      return {
        title: 'Servicio activo, SIN capturas recientes',
        tone: 'warn',
        detail: 'Android mantiene el servicio, pero no entrega ubicaciones al ritmo configurado.',
      };
    case 'ACTIVA_UBICACION_NO_DISPONIBLE':
      return {
        title: 'Servicio activo, ubicación NO disponible',
        tone: 'warn',
        detail: 'La ubicación del sistema está apagada o no disponible.',
      };
    case 'INCOHERENTE':
      return {
        title: 'Estado incoherente: no se considera activa',
        tone: 'error',
        detail: 'El servicio no figura en Android como servicio en primer plano.',
      };
  }
}

export function describeStopReason(reason: StopReason | null): string | null {
  switch (reason) {
    case null:
      return null;
    case 'USUARIO':
      return 'Detenida por el usuario.';
    case 'PERMISO_RETIRADO':
      return 'Detenida: se retiró el permiso de ubicación.';
    case 'FALLO_AL_INICIAR':
      return 'No se pudo iniciar el servicio.';
    case 'SISTEMA':
      return 'Detenida por Android sin acción del usuario.';
  }
}

/** «hace 12 s», «hace 3 min 05 s», «hace 1 h 02 min». */
export function formatAgo(ms: number): string {
  return `hace ${formatDuration(ms)}`;
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m > 0) return `${m} min ${String(s).padStart(2, '0')} s`;
  return `${s} s`;
}

/**
 * Resumen de permisos para la prueba técnica Android (modo A, A-05).
 *
 * Solo se contemplan los permisos aprobados: ubicación precisa/aproximada «mientras se usa» y
 * notificaciones (Android 13+). `ACCESS_BACKGROUND_LOCATION` no se solicita nunca: el modo B
 * («Permitir todo el tiempo») no está autorizado.
 */

export type PermissionState = 'concedido' | 'denegado' | 'no_aplica';

export interface PermissionSnapshot {
  /** ACCESS_FINE_LOCATION */
  readonly preciseLocation: PermissionState;
  /** ACCESS_COARSE_LOCATION */
  readonly approximateLocation: PermissionState;
  /** POST_NOTIFICATIONS (solo Android 13+; en versiones anteriores, `no_aplica`). */
  readonly notifications: PermissionState;
}

export type LocationAccess = 'PRECISA' | 'APROXIMADA' | 'SIN_PERMISO';

export interface PermissionSummary {
  readonly locationAccess: LocationAccess;
  /** La captura solo puede iniciarse con ubicación concedida y notificaciones disponibles. */
  readonly canStartCapture: boolean;
  /** Motivos legibles que impiden o limitan la captura. */
  readonly issues: readonly string[];
}

export function summarizePermissions(snapshot: PermissionSnapshot): PermissionSummary {
  const issues: string[] = [];
  let locationAccess: LocationAccess;

  if (snapshot.preciseLocation === 'concedido') {
    locationAccess = 'PRECISA';
  } else if (snapshot.approximateLocation === 'concedido') {
    locationAccess = 'APROXIMADA';
    issues.push('Solo ubicación aproximada: las capturas se marcarán como aproximadas.');
  } else {
    locationAccess = 'SIN_PERMISO';
    issues.push('Sin permiso de ubicación: la captura no puede iniciarse.');
  }

  if (snapshot.notifications === 'denegado') {
    issues.push(
      'Notificaciones denegadas: el plan exige concederlas para iniciar el servicio en primer plano.',
    );
  }

  const canStartCapture = locationAccess !== 'SIN_PERMISO' && snapshot.notifications !== 'denegado';

  return { locationAccess, canStartCapture, issues };
}

/** Permisos que la app puede pedir. Cualquier otro está fuera del alcance aprobado. */
export const REQUESTABLE_PERMISSIONS = [
  'android.permission.ACCESS_FINE_LOCATION',
  'android.permission.ACCESS_COARSE_LOCATION',
  'android.permission.POST_NOTIFICATIONS',
] as const;

export const FORBIDDEN_PERMISSIONS = ['android.permission.ACCESS_BACKGROUND_LOCATION'] as const;

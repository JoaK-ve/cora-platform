import { PermissionsAndroid, Platform, type Permission } from 'react-native';
import type { PermissionSnapshot, PermissionState } from '../domain/permissions';

const FINE = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION as Permission;
const COARSE = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION as Permission;
const NOTIFICATIONS = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS as Permission;

const notificationsApply = (): boolean =>
  Platform.OS === 'android' && typeof Platform.Version === 'number' && Platform.Version >= 33;

const toState = (granted: boolean): PermissionState => (granted ? 'concedido' : 'denegado');

/** Lee el estado real de los permisos desde Android (no desde una caché de la app). */
export async function readPermissions(): Promise<PermissionSnapshot> {
  const [fine, coarse] = await Promise.all([
    PermissionsAndroid.check(FINE),
    PermissionsAndroid.check(COARSE),
  ]);
  const notifications = notificationsApply()
    ? toState(await PermissionsAndroid.check(NOTIFICATIONS))
    : 'no_aplica';
  return {
    preciseLocation: toState(fine),
    approximateLocation: toState(coarse),
    notifications,
  };
}

/**
 * Pide ubicación «mientras se usa» (precisa y aproximada en el mismo diálogo, como exige
 * Android 12+). Nunca pide ACCESS_BACKGROUND_LOCATION (A-05).
 */
export async function requestLocationWhileInUse(): Promise<void> {
  await PermissionsAndroid.requestMultiple([FINE, COARSE]);
}

/** Pide el permiso de notificaciones (Android 13+). */
export async function requestNotifications(): Promise<void> {
  if (notificationsApply()) {
    await PermissionsAndroid.request(NOTIFICATIONS);
  }
}

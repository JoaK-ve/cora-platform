/** Configuración de la app: permisos bloqueados y sin copias de seguridad (A-05, A-06). */
import { describe, expect, it } from 'vitest';
import appConfig from '../../app.json';

describe('app.json', () => {
  const android = appConfig.expo.android;

  it('bloquea la ubicación en segundo plano (modo B no autorizado)', () => {
    expect(android.blockedPermissions).toContain('android.permission.ACCESS_BACKGROUND_LOCATION');
  });

  it('bloquea la solicitud de exención de batería (A-06) y el arranque al encender', () => {
    expect(android.blockedPermissions).toContain(
      'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
    );
    expect(android.blockedPermissions).toContain('android.permission.RECEIVE_BOOT_COMPLETED');
  });

  it('desactiva las copias de seguridad de Android', () => {
    expect(android.allowBackup).toBe(false);
  });

  it('solo declara Android', () => {
    expect(appConfig.expo.platforms).toEqual(['android']);
  });
});

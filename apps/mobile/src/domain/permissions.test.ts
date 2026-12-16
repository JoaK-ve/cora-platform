import { describe, expect, it } from 'vitest';
import { summarizePermissions, REQUESTABLE_PERMISSIONS } from './permissions';

describe('summarizePermissions', () => {
  it('ubicación precisa + notificaciones: puede iniciar la captura', () => {
    const s = summarizePermissions({
      preciseLocation: 'concedido',
      approximateLocation: 'concedido',
      notifications: 'concedido',
    });
    expect(s.locationAccess).toBe('PRECISA');
    expect(s.canStartCapture).toBe(true);
    expect(s.issues).toEqual([]);
  });

  it('solo aproximada: puede iniciar pero avisa (PT-02)', () => {
    const s = summarizePermissions({
      preciseLocation: 'denegado',
      approximateLocation: 'concedido',
      notifications: 'concedido',
    });
    expect(s.locationAccess).toBe('APROXIMADA');
    expect(s.canStartCapture).toBe(true);
    expect(s.issues).toHaveLength(1);
  });

  it('sin ubicación: no puede iniciar (PT-02)', () => {
    const s = summarizePermissions({
      preciseLocation: 'denegado',
      approximateLocation: 'denegado',
      notifications: 'concedido',
    });
    expect(s.locationAccess).toBe('SIN_PERMISO');
    expect(s.canStartCapture).toBe(false);
  });

  it('notificaciones denegadas: no puede iniciar (plan §2.2)', () => {
    const s = summarizePermissions({
      preciseLocation: 'concedido',
      approximateLocation: 'concedido',
      notifications: 'denegado',
    });
    expect(s.canStartCapture).toBe(false);
  });

  it('Android < 13: notificaciones no aplican', () => {
    const s = summarizePermissions({
      preciseLocation: 'concedido',
      approximateLocation: 'concedido',
      notifications: 'no_aplica',
    });
    expect(s.canStartCapture).toBe(true);
  });

  it('nunca incluye el permiso de ubicación en segundo plano (A-05)', () => {
    expect(REQUESTABLE_PERMISSIONS).not.toContain('android.permission.ACCESS_BACKGROUND_LOCATION');
  });
});

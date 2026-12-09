/* global Buffer */
import { describe, expect, it } from 'vitest';

import { devicesToTunnel, isDefaultLocalAnonKey, parseAdbDevices } from './android-comun.mjs';

const ADB = `List of devices attached
ANQLVB3817005023\tdevice
EMU1234\toffline
TALLER9\tunauthorized
OTRO77\tdevice
`;

describe('parseAdbDevices', () => {
  it('devuelve solo los dispositivos listos', () => {
    expect(parseAdbDevices(ADB)).toEqual(['ANQLVB3817005023', 'OTRO77']);
  });
});

describe('devicesToTunnel', () => {
  it('crea el túnel solo en los teléfonos elegidos que están conectados', () => {
    expect(devicesToTunnel(['ANQLVB3817005023'], parseAdbDevices(ADB))).toEqual([
      'ANQLVB3817005023',
    ]);
  });
  it('ignora elegidos desconectados y nunca incluye dispositivos no elegidos', () => {
    expect(devicesToTunnel(['TALLER9', 'NOESTA'], parseAdbDevices(ADB))).toEqual([]);
    expect(devicesToTunnel([], parseAdbDevices(ADB))).toEqual([]);
  });
});

describe('isDefaultLocalAnonKey', () => {
  const jwt = (payload) =>
    `x.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.firma-de-prueba`;
  it('reconoce el JWT de demostración por su contenido', () => {
    expect(isDefaultLocalAnonKey(jwt({ iss: 'supabase-demo', role: 'anon' }))).toBe(true);
  });
  it('rechaza otras claves', () => {
    expect(isDefaultLocalAnonKey(jwt({ iss: 'supabase', role: 'anon' }))).toBe(false);
    expect(isDefaultLocalAnonKey('no-es-un-jwt')).toBe(false);
  });
});

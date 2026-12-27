import { describe, expect, it } from 'vitest';
import type {
  CaptureSession,
  CaptureStatus,
} from '../../modules/cora-diagnostics/src/CoraDiagnostics.types';
import { describeStopMoment, describeTimeBasis, sessionsRefreshKey } from './sessions';

const baseSession: CaptureSession = {
  id: 's1',
  intervalMs: 30_000,
  elapsedMs: 60_000,
  timeBasis: 'HASTA_AHORA',
  permissionLevelAtStart: 'PRECISA',
  expectedSamples: 2,
  receivedSamples: 1,
  receivedPercent: 50,
  gapCount: 0,
  maxGapMs: 30_000,
  inGapNow: false,
  simulatedSamples: 0,
  lastSample: null,
};

const status = (over: Partial<CaptureStatus> = {}): CaptureStatus => ({
  state: 'ACTIVO',
  lastStopReason: null,
  lastError: null,
  permissionLevel: 'PRECISA',
  locationAvailable: true,
  session: baseSession,
  serviceRegisteredWithSystem: true,
  locationServicesEnabled: true,
  notificationsEnabled: true,
  persistenceError: null,
  ...over,
});

describe('sessionsRefreshKey (P-4)', () => {
  it('cambia cuando el servicio pasa de ACTIVO a DETENIDO', () => {
    const active = status();
    const stopped = status({ state: 'DETENIDO', lastStopReason: 'USUARIO' });
    expect(sessionsRefreshKey(active)).not.toBe(sessionsRefreshKey(stopped));
  });

  it('cambia cuando llega una muestra', () => {
    const before = status();
    const after = status({ session: { ...baseSession, receivedSamples: 2 } });
    expect(sessionsRefreshKey(before)).not.toBe(sessionsRefreshKey(after));
  });

  it('no cambia si solo avanza el tiempo', () => {
    const a = status();
    const b = status({ session: { ...baseSession, elapsedMs: 61_000, expectedSamples: 3 } });
    expect(sessionsRefreshKey(a)).toBe(sessionsRefreshKey(b));
  });

  it('cambia al empezar una sesión nueva', () => {
    const a = status();
    const b = status({ session: { ...baseSession, id: 's2' } });
    expect(sessionsRefreshKey(a)).not.toBe(sessionsRefreshKey(b));
  });

  it('acepta un estado aún no leído', () => {
    expect(sessionsRefreshKey(null)).toBe('sin-estado');
  });
});

describe('describeTimeBasis (P-2)', () => {
  it('distingue las tres referencias', () => {
    expect(describeTimeBasis('HASTA_AHORA')).toBe('esperadas hasta ahora');
    expect(describeTimeBasis('HASTA_FIN_REGISTRADO')).toBe('esperadas hasta la parada');
    expect(describeTimeBasis('HASTA_ULTIMA_MUESTRA')).toContain('fin real desconocido');
  });
});

describe('describeStopMoment (P-5)', () => {
  it('da la hora relativa de una parada registrada en este arranque', () => {
    expect(describeStopMoment('USUARIO', 125_000)).toBe('parada hace 2 min 05 s');
  });

  it('indica que se desconoce si la parada fue en un arranque anterior', () => {
    expect(describeStopMoment('SISTEMA', null)).toContain('desconocido');
  });

  it('no inventa parada para sesiones en curso o interrumpidas', () => {
    expect(describeStopMoment('EN_CURSO', null)).toBeNull();
    expect(describeStopMoment('INTERRUMPIDA', 10_000)).toBeNull();
  });
});

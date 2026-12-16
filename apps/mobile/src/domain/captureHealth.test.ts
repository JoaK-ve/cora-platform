import { describe, expect, it } from 'vitest';
import type {
  CaptureSession,
  CaptureStatus,
} from '../../modules/cora-diagnostics/src/CoraDiagnostics.types';
import { deriveCaptureHealth, describeHealth, formatDuration } from './captureHealth';

const session = (over: Partial<CaptureSession> = {}): CaptureSession => ({
  id: 's1',
  intervalMs: 10_000,
  elapsedMs: 120_000,
  timeBasis: 'HASTA_AHORA',
  permissionLevelAtStart: 'PRECISA',
  expectedSamples: 12,
  receivedSamples: 12,
  receivedPercent: 100,
  gapCount: 0,
  maxGapMs: 10_000,
  inGapNow: false,
  simulatedSamples: 0,
  lastSample: { agoMs: 3_000, accuracyBucketM: 10, provider: 'FUSED', source: 'REAL' },
  ...over,
});

const status = (over: Partial<CaptureStatus> = {}): CaptureStatus => ({
  state: 'ACTIVO',
  lastStopReason: null,
  lastError: null,
  permissionLevel: 'PRECISA',
  locationAvailable: true,
  session: session(),
  serviceRegisteredWithSystem: true,
  locationServicesEnabled: true,
  notificationsEnabled: true,
  persistenceError: null,
  ...over,
});

describe('deriveCaptureHealth', () => {
  it('activa solo con estado ACTIVO, servicio registrado y muestra reciente', () => {
    expect(deriveCaptureHealth(status())).toBe('ACTIVA');
  });

  it('detenida nunca se muestra como activa (plan §3.2)', () => {
    expect(deriveCaptureHealth(status({ state: 'DETENIDO' }))).toBe('DETENIDA');
  });

  it('ACTIVO sin servicio registrado en Android es incoherente, no activa', () => {
    expect(deriveCaptureHealth(status({ serviceRegisteredWithSystem: false }))).toBe('INCOHERENTE');
  });

  it('sin muestras recientes se avisa', () => {
    const s = session({
      lastSample: { agoMs: 26_000, accuracyBucketM: 10, provider: 'FUSED', source: 'REAL' },
    });
    expect(deriveCaptureHealth(status({ session: s }))).toBe('ACTIVA_SIN_MUESTRAS_RECIENTES');
  });

  it('justo en el límite (2×intervalo + margen) aún es activa', () => {
    const s = session({
      lastSample: { agoMs: 25_000, accuracyBucketM: 10, provider: 'FUSED', source: 'REAL' },
    });
    expect(deriveCaptureHealth(status({ session: s }))).toBe('ACTIVA');
  });

  it('esperando la primera captura dentro del margen de arranque', () => {
    const s = session({ elapsedMs: 30_000, lastSample: null });
    expect(deriveCaptureHealth(status({ session: s }))).toBe('ACTIVA_ESPERANDO_PRIMERA_MUESTRA');
  });

  it('sin ninguna captura pasado el margen de arranque', () => {
    const s = session({ elapsedMs: 90_000, lastSample: null });
    expect(deriveCaptureHealth(status({ session: s }))).toBe('ACTIVA_SIN_MUESTRAS_RECIENTES');
  });

  it('ubicación del sistema apagada (PT-03)', () => {
    expect(deriveCaptureHealth(status({ locationServicesEnabled: false }))).toBe(
      'ACTIVA_UBICACION_NO_DISPONIBLE',
    );
    expect(deriveCaptureHealth(status({ locationAvailable: false }))).toBe(
      'ACTIVA_UBICACION_NO_DISPONIBLE',
    );
  });

  it('solo el estado ACTIVA usa tono ok', () => {
    const states = [
      'DETENIDA',
      'INICIANDO',
      'DETENIENDO',
      'ACTIVA_ESPERANDO_PRIMERA_MUESTRA',
      'ACTIVA_SIN_MUESTRAS_RECIENTES',
      'ACTIVA_UBICACION_NO_DISPONIBLE',
      'INCOHERENTE',
    ] as const;
    for (const s of states) expect(describeHealth(s).tone).not.toBe('ok');
    expect(describeHealth('ACTIVA').tone).toBe('ok');
  });
});

describe('formatDuration', () => {
  it('formatea segundos, minutos y horas', () => {
    expect(formatDuration(0)).toBe('0 s');
    expect(formatDuration(59_999)).toBe('59 s');
    expect(formatDuration(65_000)).toBe('1 min 05 s');
    expect(formatDuration(3_720_000)).toBe('1 h 02 min');
  });
});

import { describe, expect, it } from 'vitest';
import type { SosEvent, SosState } from '../../modules/cora-diagnostics/src/CoraDiagnostics.types';
import { ANTIGUO_TEXT, describePayload, describeSosState, FORBIDDEN_SOS_WORDS } from './sos';

const STATES: readonly SosState[] = [
  'LOCAL',
  'PENDIENTE',
  'ENVIANDO',
  'RECIBIDO_SERVIDOR',
  'FALLIDO',
];

const event = (over: Partial<SosEvent> = {}): SosEvent => ({
  id: 'e1',
  idempotencyKey: 'k1',
  state: 'PENDIENTE',
  antiguo: false,
  test: true,
  createdAtDeviceMs: 0,
  ageMs: 1000,
  createdBootCount: 3,
  attempts: 0,
  lastErrorCode: null,
  serverReceivedAt: null,
  stateChanges: 2,
  payloadReadable: true,
  payload: { hadPosition: false, accuracyBucketM: null, positionAgeMs: null, simulated: null },
  ...over,
});

describe('textos de la cola SOS', () => {
  it('ningún estado sugiere entrega, lectura o atención humana (PT-15)', () => {
    for (const s of STATES) {
      const label = describeSosState(s).label.toLowerCase();
      for (const w of FORBIDDEN_SOS_WORDS) expect(label).not.toContain(w);
    }
  });

  it('PENDIENTE dice «Guardado en el teléfono, pendiente» (PT-11)', () => {
    expect(describeSosState('PENDIENTE').label).toBe('Guardado en el teléfono, pendiente');
  });

  it('solo RECIBIDO_SERVIDOR usa tono ok y menciona al servidor de pruebas', () => {
    for (const s of STATES.filter((x) => x !== 'RECIBIDO_SERVIDOR'))
      expect(describeSosState(s).tone).not.toBe('ok');
    expect(describeSosState('RECIBIDO_SERVIDOR').label).toContain('servidor de pruebas');
  });

  it('ANTIGUO aclara que no es entrega y que no se borra (A-17)', () => {
    expect(ANTIGUO_TEXT).toContain('No significa entregado');
    expect(ANTIGUO_TEXT).toContain('no se borra');
  });

  it('describe el contenido sin coordenadas reales', () => {
    expect(describePayload(event())).toBe('Sin posición (no había captura)');
    expect(
      describePayload(
        event({
          payload: { hadPosition: true, accuracyBucketM: 15, positionAgeMs: 4000, simulated: null },
        }),
      ),
    ).toBe('Había posición real (sin coordenadas): precisión ≤ 15 m, captura de hace 4 s');
    expect(describePayload(event({ payloadReadable: false, payload: null }))).toBe(
      'Contenido cifrado no legible',
    );
  });

  it('marca como SIMULADA la posición ficticia', () => {
    const text = describePayload(
      event({
        payload: {
          hadPosition: false,
          accuracyBucketM: null,
          positionAgeMs: null,
          simulated: {
            id: 'SIM-01',
            label: 'Atlántico central (ficticio)',
            latitude: 0,
            longitude: -30,
          },
        },
      }),
    );
    expect(text).toContain('SIMULADA');
    expect(text).toContain('ficticio');
  });
});

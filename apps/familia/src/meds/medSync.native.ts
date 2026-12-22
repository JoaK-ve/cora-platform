/**
 * Medicación en CORA Protegido (Android, 0.9.0): une el servidor con las alarmas del propio móvil
 * (módulo nativo cora-alarm).
 *
 * - `syncMedications`: envía las tomas confirmadas que falten y guarda las pautas en el móvil. Se
 *   llama al abrir la app, con cada posición (cada 5 min) y tras «Ya la tomé» con la app cerrada
 *   (tarea sin pantalla `CoraMedAnswer`, que arranca MedAnswerService).
 * - Una confirmación se guarda primero en el móvil: sin conexión no se pierde.
 */
import { AppRegistry } from 'react-native';

import { CoraAlarm } from '../../modules/cora-alarm';
import { ApiError, Client, type Pairing } from '../backend/api';
import { readJson } from '../backend/storage';
import { isFinalAnswerError, parseAnswers, type MedsForDevice } from '../domain/medication';

const PAIRING_KEY = 'cora.demo.pairing';

function timeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Envía las confirmaciones guardadas. Repetir una no duplica nada en el servidor. */
async function flushAnswers(client: Client, deviceId: string): Promise<void> {
  for (const { slot, takenAt } of parseAnswers(CoraAlarm.medAnswers())) {
    try {
      await client.rpc('confirm_medication', {
        p_device_id: deviceId,
        p_slot: slot,
        p_taken_at: takenAt,
      });
      CoraAlarm.medAnswerDone(slot, true);
    } catch (e) {
      // Rechazada para siempre (toma muy antigua): se descarta. Lo demás se reintenta.
      if (e instanceof ApiError && isFinalAnswerError(e.status)) {
        CoraAlarm.medAnswerDone(slot, false);
        continue;
      }
      throw e;
    }
  }
}

export async function syncMedications(client: Client, deviceId: string): Promise<MedsForDevice> {
  await flushAnswers(client, deviceId);
  const meds = await client.rpc<MedsForDevice>('my_medications', {
    p_device_id: deviceId,
    p_time_zone: timeZone(),
  });
  CoraAlarm.medSetAll(JSON.stringify(meds.items));
  return meds;
}

/** «Ya la tomé» desde la propia app. Lanza si no se pudo enviar (queda guardada igualmente). */
export async function confirmDose(client: Client, deviceId: string, slot: string): Promise<void> {
  CoraAlarm.medAnswer(slot);
  await flushAnswers(client, deviceId);
}

export function clearMedications(): void {
  CoraAlarm.medClear();
}

AppRegistry.registerHeadlessTask('CoraMedAnswer', () => async () => {
  const pairing = readJson<Pairing>(PAIRING_KEY);
  if (!pairing) return;
  const client = new Client('protegido');
  // Un par de reintentos cortos: al encender la pantalla la red puede tardar en volver.
  for (let i = 0; i < 3; i++) {
    try {
      await flushAnswers(client, pairing.device_id);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
});

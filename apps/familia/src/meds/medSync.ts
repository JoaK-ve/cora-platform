/** Vista previa web: sin alarmas del móvil; solo habla con el servidor (ver medSync.native.ts). */
import type { Client } from '../backend/api';
import type { MedsForDevice } from '../domain/medication';

function timeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export async function syncMedications(client: Client, deviceId: string): Promise<MedsForDevice> {
  return client.rpc<MedsForDevice>('my_medications', {
    p_device_id: deviceId,
    p_time_zone: timeZone(),
  });
}

export async function confirmDose(client: Client, deviceId: string, slot: string): Promise<void> {
  await client.rpc('confirm_medication', {
    p_device_id: deviceId,
    p_slot: slot,
    p_taken_at: new Date().toISOString(),
  });
}

export function clearMedications(): void {}

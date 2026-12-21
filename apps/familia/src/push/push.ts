/** Vista previa web: sin avisos push (ver push.native.ts). */
import type { Client } from '../backend/api';

export type PushState = 'enabled' | 'denied' | 'unavailable';

export async function registerPush(client: Client): Promise<PushState> {
  void client;
  return 'unavailable';
}

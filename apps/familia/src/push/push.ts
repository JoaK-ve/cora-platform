/** Vista previa web: sin avisos push (ver push.native.ts). */
import type { Client } from '../backend/api';

export type PushState = 'enabled' | 'denied' | 'unavailable';

export function signOutPush(client: Client): void {
  client.setSession(null);
}

export function flushSignOut(): Promise<void> {
  return Promise.resolve();
}

export async function registerPush(client: Client): Promise<PushState> {
  void client;
  return 'unavailable';
}

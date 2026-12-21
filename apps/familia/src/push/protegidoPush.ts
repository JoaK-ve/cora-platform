/** Vista previa web: sin avisos push (ver protegidoPush.native.ts). */
import type { Client } from '../backend/api';

export const WELLBEING_CHANNEL = 'bienestar';
export async function ensureWellbeingChannel(): Promise<void> {}
export async function registerProtegidoPush(client: Client): Promise<boolean> {
  void client;
  return false;
}
export function onWellbeingPush(cb: () => void): () => void {
  void cb;
  return () => undefined;
}
export async function dismissWellbeing(): Promise<void> {}

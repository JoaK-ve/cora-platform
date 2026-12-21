/**
 * «¿Estás bien?» con aviso real de Google en CORA Protegido (0.7.1).
 *
 * El teléfono de la persona protegida registra su token FCM (cuenta del teléfono) y el servidor le
 * manda la pregunta a su hora. No importa push.native.ts: lo de Familia (pantalla roja, acuses del
 * SOS) no aplica aquí.
 */
import * as Notifications from 'expo-notifications';

import type { Client } from '../backend/api';

export const WELLBEING_CHANNEL = 'bienestar';

export async function ensureWellbeingChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(WELLBEING_CHANNEL, {
    name: '¿Estás bien?',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
}

/** Registra el token. Devuelve false si no hay permiso de avisos o la app no tiene Firebase. */
export async function registerProtegidoPush(client: Client): Promise<boolean> {
  try {
    await ensureWellbeingChannel();
    const current = await Notifications.getPermissionsAsync();
    const perm = current.granted ? current : await Notifications.requestPermissionsAsync();
    if (!perm.granted) return false;
    const { data } = await Notifications.getDevicePushTokenAsync();
    await client.rpc('register_push_token', { p_token: String(data) });
    return true;
  } catch {
    return false;
  }
}

function isWellbeing(n: Notifications.Notification): boolean {
  const c = n.request.content;
  const kind = (c.data as Record<string, unknown> | undefined)?.kind;
  return kind === 'wellbeing_ask' || c.title === '¿Estás bien?';
}

/** Llama a `cb` al llegar (o tocar) el aviso de la pregunta, para enseñar los botones al momento. */
export function onWellbeingPush(cb: () => void): () => void {
  const a = Notifications.addNotificationReceivedListener((n) => isWellbeing(n) && cb());
  const b = Notifications.addNotificationResponseReceivedListener(
    (r) => isWellbeing(r.notification) && cb(),
  );
  return () => {
    a.remove();
    b.remove();
  };
}

/** Al contestar, quita el aviso de la barra (el de Google y el recordatorio local). */
export async function dismissWellbeing(): Promise<void> {
  try {
    const shown = await Notifications.getPresentedNotificationsAsync();
    await Promise.all(
      shown
        .filter(isWellbeing)
        .map((n) => Notifications.dismissNotificationAsync(n.request.identifier)),
    );
  } catch {
    // Nada que quitar o Android no lo permite: no impide contestar.
  }
}

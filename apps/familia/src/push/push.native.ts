/**
 * Avisos push reales (Firebase Cloud Messaging) para CORA Familia en Android.
 * El token FCM del teléfono se registra en el servidor con `register_push_token`. Sin
 * google-services.json en la compilación, no hay token y la app sigue con la consulta periódica.
 */
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';

import { CoraAlarm } from '../../modules/cora-alarm';
import { ApiError, Client } from '../backend/api';
import { readJson, removeKey, writeJson } from '../backend/storage';
import { alarmFrom, outboxIdFrom } from './receipt';

/**
 * Confirmación de entrega: cuando llega un aviso (app abierta, minimizada o cerrada si Android la
 * despierta), el teléfono avisa al servidor con `confirm_push_delivery`. Solo cuenta como
 * «recibido en el teléfono» lo que el propio teléfono confirma.
 */
const RECEIPT_TASK = 'cora-push-receipt';
const confirmed = new Set<string>();

/** Marca y modelo, para saber en qué teléfono llegó cada aviso (tiempos del SOS). */
function deviceLabel(): string {
  const label = [Device.manufacturer, Device.modelName].filter(Boolean).join(' ').trim();
  return (label || 'teléfono').slice(0, 60);
}

async function confirm(payload: unknown): Promise<void> {
  const id = outboxIdFrom(payload);
  if (!id || confirmed.has(id)) return;
  confirmed.add(id);
  try {
    const client = new Client('familia');
    if (client.session)
      await client.rpc('confirm_push_delivery', { p_outbox_id: id, p_device: deviceLabel() });
  } catch {
    confirmed.delete(id);
  }
}

/**
 * SOS a pantalla completa: con la app en segundo plano o cerrada, el mensaje de confirmación de un
 * SOS sustituye el aviso normal por uno que abre la pantalla roja (como una llamada entrante).
 */
function maybeAlarm(payload: unknown): void {
  if (process.env.EXPO_PUBLIC_CORA_APP !== 'familia') return;
  const a = alarmFrom(payload);
  // Siempre se dispara (también con la app abierta): el código nativo registra qué respondió Android.
  if (a) CoraAlarm.show(a.alertId, a.title, a.body, a.personId);
}

TaskManager.defineTask<Notifications.NotificationTaskPayload>(RECEIPT_TASK, async ({ data }) => {
  maybeAlarm(data);
  await confirm(data);
});
void Notifications.registerTaskAsync(RECEIPT_TASK).catch(() => undefined);
Notifications.addNotificationReceivedListener((n) => void confirm({ notification: n }));
Notifications.addNotificationResponseReceivedListener((r) => void confirm(r));

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export type PushState = 'enabled' | 'denied' | 'unavailable';

/** Token de este teléfono que tiene el servidor. */
const TOKEN_KEY = 'cora.push.token';
/** Sesión recién cerrada, guardada hasta que el servidor da de baja el teléfono. */
const SIGNED_OUT_KEY = 'cora.push.signedOut';

/**
 * Altas y bajas del teléfono, de una en una: una baja antigua nunca pisa un alta nueva. Con una red
 * que no contesta, cada una se corta a los 20 s para no bloquear a la siguiente.
 */
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(fn: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const next = queue.then(() => {
    const cut = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        cut.abort();
        reject(new ApiError(0, 'offline'));
      }, 20_000);
    });
    return Promise.race([fn(cut.signal), late]).finally(() => clearTimeout(timer));
  });
  queue = next.catch(() => undefined);
  return next;
}

/**
 * «Cerrar sesión» (0.10.0). Desde este instante el teléfono no enseña ningún aviso, también sin
 * conexión, y el servidor lo da de baja en cuanto se pueda (`flushSignOut`).
 */
export function signOutPush(client: Client): void {
  CoraAlarm.setSignedOut(true);
  if (client.session) writeJson(SIGNED_OUT_KEY, client.session);
  client.setSession(null);
  void flushSignOut();
}

/** Da de baja el teléfono si quedó pendiente. Sin conexión no hace nada: se vuelve a llamar. */
export function flushSignOut(): Promise<void> {
  return enqueue(async (signal) => {
    const old = new Client('familia', SIGNED_OUT_KEY);
    const session = old.session;
    if (!session) return;
    try {
      const token =
        readJson<string>(TOKEN_KEY) ?? String((await Notifications.getDevicePushTokenAsync()).data);
      await old.rpc('unregister_push_token', { p_token: token }, signal);
    } catch (e) {
      if (!(e instanceof ApiError) || e.status === 0 || e.status >= 500) return;
      // Esa sesión ya no vale: se anula el token en Google y el servidor lo borra al primer envío.
      try {
        await Notifications.unregisterForNotificationsAsync();
      } catch {
        writeJson(SIGNED_OUT_KEY, session);
        return;
      }
    }
    removeKey(TOKEN_KEY);
    removeKey(SIGNED_OUT_KEY);
  }).catch(() => undefined);
}

export async function registerPush(client: Client): Promise<PushState> {
  // Lo primero: con sesión, este teléfono vuelve a avisar.
  CoraAlarm.setSignedOut(false);
  await Notifications.setNotificationChannelAsync('sos', {
    name: 'Alertas SOS',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'default',
    vibrationPattern: [0, 400, 200, 400, 200, 800],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    bypassDnd: true,
  });
  // Avisos que no son SOS: batería baja, móvil sin señales, alerta atendida o resuelta.
  await Notifications.setNotificationChannelAsync('avisos', {
    name: 'Avisos de la familia',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  const current = await Notifications.getPermissionsAsync();
  const perm = current.granted ? current : await Notifications.requestPermissionsAsync();
  if (!perm.granted) {
    void flushSignOut();
    return 'denied';
  }
  try {
    return await enqueue(async (signal) => {
      const { data } = await Notifications.getDevicePushTokenAsync();
      await client.rpc('register_push_token', { p_token: String(data) }, signal);
      // El token es ya de esta cuenta: una baja pendiente de la anterior no hace falta.
      writeJson(TOKEN_KEY, String(data));
      // (Salvo que se haya cerrado sesión mientras tanto: esa baja sí está pendiente.)
      if (client.session) removeKey(SIGNED_OUT_KEY);
      return 'enabled' as const;
    });
  } catch {
    return 'unavailable';
  }
}

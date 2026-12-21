/**
 * Avisos push reales (Firebase Cloud Messaging) para CORA Familia en Android.
 * El token FCM del teléfono se registra en el servidor con `register_push_token`. Sin
 * google-services.json en la compilación, no hay token y la app sigue con la consulta periódica.
 */
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';

import { CoraAlarm } from '../../modules/cora-alarm';
import { Client } from '../backend/api';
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

export async function registerPush(client: Client): Promise<PushState> {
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
  if (!perm.granted) return 'denied';
  try {
    const { data } = await Notifications.getDevicePushTokenAsync();
    await client.rpc('register_push_token', { p_token: String(data) });
    return 'enabled';
  } catch {
    return 'unavailable';
  }
}

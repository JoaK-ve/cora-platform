/**
 * Avisos push reales (Firebase Cloud Messaging) para CORA Familia en Android.
 * El token FCM del teléfono se registra en el servidor con `register_push_token`. Sin
 * google-services.json en la compilación, no hay token y la app sigue con la consulta periódica.
 */
import * as Notifications from 'expo-notifications';

import type { Client } from '../backend/api';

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

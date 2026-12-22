/**
 * Ubicación real de la persona protegida (CORA Protegido, Android).
 *
 * - Segundo plano: expo-location + expo-task-manager con un servicio en primer plano (aviso fijo
 *   «CORA está activo»), así Android no lo detiene con la pantalla apagada.
 * - Cada posición se guarda en una cola local y se envía en lote con `report_locations`. Sin
 *   conexión se conservan las más recientes y se envían al volver la red.
 * - En un SOS se manda además una posición precisa al momento y, mientras la alerta siga abierta,
 *   el seguimiento pasa a «modo SOS»: una posición cada 30 s (0.8.2).
 */
import * as Battery from 'expo-battery';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';

import { Client, type Pairing } from '../backend/api';
import { readJson, writeJson } from '../backend/storage';
import { enqueue, round, toRpcPoints, type Point } from './queue';
import { syncMedications } from '../meds/medSync';
import { ensureWellbeingChannel, WELLBEING_CHANNEL } from '../push/protegidoPush';

export const LOCATION_TASK = 'cora-location';
const PAIRING_KEY = 'cora.demo.pairing';
const QUEUE_KEY = 'cora.location.queue';
const LAST_SENT_KEY = 'cora.location.lastSent';

export type TrackingStatus = {
  permission: 'none' | 'foreground' | 'background';
  running: boolean;
  lastSentAt: string | null;
};

async function battery(): Promise<number | null> {
  try {
    const level = await Battery.getBatteryLevelAsync();
    return level >= 0 ? Math.round(level * 100) : null;
  } catch {
    return null;
  }
}

function toPoint(l: Location.LocationObject, bat: number | null): Point {
  return [
    round(l.coords.latitude, 6),
    round(l.coords.longitude, 6),
    l.coords.accuracy == null ? null : Math.round(l.coords.accuracy),
    bat,
    l.timestamp,
  ];
}

const OPTIONS_KEY = 'cora.location.options';
const OPTIONS_VERSION = 2;
/** Modo con el que corre el seguimiento ahora: 'normal' (cada 5 min) o 'sos' (cada 30 s). */
const MODE_KEY = 'cora.location.mode';
/** Hasta cuándo dura el modo SOS (ms). Si la app no vuelve a abrirse, caduca solo. */
const SOS_UNTIL_KEY = 'cora.location.sosUntil';
const SOS_INTERVAL_MS = 30_000;
const NORMAL_INTERVAL_MS = 5 * 60_000;
const SOS_MAX_MS = 30 * 60_000;
type Mode = 'normal' | 'sos';

function wantedMode(): Mode {
  const until = readJson<number>(SOS_UNTIL_KEY);
  return until != null && until > Date.now() ? 'sos' : 'normal';
}

let flushing = false;

/** Envía la cola. Devuelve true si quedó vacía. */
export async function flushLocations(): Promise<boolean> {
  const pairing = readJson<Pairing>(PAIRING_KEY);
  const queue = readJson<Point[]>(QUEUE_KEY) ?? [];
  if (!pairing || queue.length === 0) return queue.length === 0;
  if (flushing) return false;
  flushing = true;
  try {
    await new Client('protegido').rpc('report_locations', {
      p_device_id: pairing.device_id,
      p_points: toRpcPoints(queue),
    });
    // Solo se quitan las enviadas: pudieron llegar otras mientras tanto.
    const sent = new Set(queue.map((p) => p[4]));
    writeJson(
      QUEUE_KEY,
      (readJson<Point[]>(QUEUE_KEY) ?? []).filter((p) => !sent.has(p[4])),
    );
    writeJson(LAST_SENT_KEY, new Date().toISOString());
    return true;
  } catch {
    return false;
  } finally {
    flushing = false;
  }
}

async function store(locations: Location.LocationObject[]): Promise<void> {
  if (locations.length === 0) return;
  const bat = await battery();
  const points = locations.map((l) => toPoint(l, bat));
  writeJson(QUEUE_KEY, enqueue(readJson<Point[]>(QUEUE_KEY) ?? [], points));
  await flushLocations();
  await remindWellbeing();
  // 0.9.0: con cada posición se ponen al día las pautas y se envían las tomas confirmadas.
  const pairing = readJson<Pairing>(PAIRING_KEY);
  if (pairing)
    await syncMedications(new Client('protegido'), pairing.device_id).catch(() => undefined);
}

const WELLBEING_NOTIFIED_KEY = 'cora.wellbeing.notified';

/**
 * «¿Estás bien?» con CORA cerrada (0.7.0): cada vez que el seguimiento envía la posición (como
 * mucho cada 5 min) mira si la familia ha preguntado y, si hay pregunta nueva, saca un aviso en el
 * móvil. Al tocarlo se abre CORA con los botones para contestar.
 */
async function remindWellbeing(): Promise<void> {
  const pairing = readJson<Pairing>(PAIRING_KEY);
  if (!pairing) return;
  try {
    const p = await new Client('protegido').rpc<{ prompt_id: string; asked_at: string } | null>(
      'pending_wellbeing',
      { p_device_id: pairing.device_id },
    );
    if (!p || readJson<string>(WELLBEING_NOTIFIED_KEY) === p.prompt_id) return;
    // 0.7.1: el aviso principal llega de Google a su hora; este es el respaldo, solo si pasados
    // 10 minutos sigue sin contestar (así no salen dos avisos a la vez).
    if (Date.now() - new Date(p.asked_at).getTime() < 10 * 60_000) return;
    await ensureWellbeingChannel();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '¿Estás bien?',
        body: 'Toca para contestar a tu familia.',
        sound: 'default',
      },
      trigger: { channelId: WELLBEING_CHANNEL },
    });
    writeJson(WELLBEING_NOTIFIED_KEY, p.prompt_id);
  } catch {
    // Sin conexión o sin permiso de avisos: se vuelve a intentar con la próxima posición.
  }
}

// La tarea se define al cargar el módulo (index.ts lo importa), también cuando Android despierta
// la app solo para entregar posiciones.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
  LOCATION_TASK,
  async ({ data, error }) => {
    if (error || !data) return;
    await store(data.locations ?? []);
    // Con la app cerrada, el modo SOS caduca solo a los 30 min y vuelve a cada 5 min.
    if (readJson<Mode>(MODE_KEY) === 'sos' && wantedMode() === 'normal') {
      await restartUpdates('normal').catch(() => undefined);
    }
  },
);

export async function getTrackingStatus(): Promise<TrackingStatus> {
  const fg = await Location.getForegroundPermissionsAsync();
  const bg = await Location.getBackgroundPermissionsAsync();
  const running = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false);
  return {
    permission: bg.granted ? 'background' : fg.granted ? 'foreground' : 'none',
    running,
    lastSentAt: readJson<string>(LAST_SENT_KEY),
  };
}

/**
 * Pide permisos (primero «mientras se usa», después «todo el tiempo») y arranca el seguimiento.
 * Con solo el permiso de primer plano también funciona, pero se para al cerrar la app.
 */
export async function startTracking(): Promise<TrackingStatus> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (!fg.granted) return getTrackingStatus();
  await Location.requestBackgroundPermissionsAsync().catch(() => undefined);
  // 0.6.0: también envía posición (y batería) cada 5 min aunque no se mueva, para que la familia
  // sepa si el móvil sigue vivo. Un seguimiento arrancado con las opciones antiguas se reinicia.
  const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false);
  if (started && readJson<number>(OPTIONS_KEY) !== OPTIONS_VERSION) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK).catch(() => undefined);
  }
  if (!(await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false))) {
    writeJson(OPTIONS_KEY, OPTIONS_VERSION);
    await startUpdates(wantedMode());
  }
  return getTrackingStatus();
}

async function startUpdates(mode: Mode): Promise<void> {
  await Location.startLocationUpdatesAsync(LOCATION_TASK, {
    accuracy: mode === 'sos' ? Location.Accuracy.High : Location.Accuracy.Balanced,
    timeInterval: mode === 'sos' ? SOS_INTERVAL_MS : NORMAL_INTERVAL_MS,
    distanceInterval: 0,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'CORA está activo',
      notificationBody: 'Tu familia puede ver dónde estás si necesitas ayuda.',
      notificationColor: '#2A9D8F',
      killServiceOnDestroy: false,
    },
  });
  writeJson(MODE_KEY, mode);
}

/** Reinicia el seguimiento con otro ritmo (solo si ya estaba en marcha). */
async function restartUpdates(mode: Mode): Promise<void> {
  if (!(await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false))) return;
  if (readJson<Mode>(MODE_KEY) === mode) return;
  await Location.stopLocationUpdatesAsync(LOCATION_TASK).catch(() => undefined);
  await startUpdates(mode);
}

/**
 * Modo SOS (0.8.2): con una alerta abierta, una posición cada 30 s; al cerrarse, cada 5 min.
 * Lo llama la app al enviar el SOS y cada vez que ve el estado de la alerta.
 */
export async function setSosMode(on: boolean): Promise<void> {
  if (on) {
    // Se renueva mientras la app vea la alerta abierta; si no vuelve a abrirse, caduca sola.
    writeJson(SOS_UNTIL_KEY, Date.now() + SOS_MAX_MS);
  } else {
    writeJson(SOS_UNTIL_KEY, 0);
  }
  await restartUpdates(on ? 'sos' : 'normal').catch(() => undefined);
}

/** Promesa con tiempo límite: el GPS dentro de casa puede tardar o no responder nunca. */
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

export async function stopTracking(): Promise<void> {
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false)) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  }
  writeJson(QUEUE_KEY, []);
}

/**
 * Posición precisa al momento (al pulsar SOS o al abrir la app).
 * 0.8.2: en un SOS se manda primero la última posición que tenga el móvil (si es de hace menos de
 * 2 min) y luego la del GPS, con 20 s como mucho; si sale poco precisa (> 50 m) se intenta otra vez.
 */
export async function reportNow(sos = false): Promise<void> {
  const fg = await Location.getForegroundPermissionsAsync();
  if (!fg.granted) return;
  if (sos) {
    try {
      const last = await Location.getLastKnownPositionAsync({ maxAge: 120_000 });
      if (last) await store([last]);
    } catch {
      // Sin posición guardada: se espera a la del GPS.
    }
  }
  for (let attempt = 0; attempt < (sos ? 2 : 1); attempt++) {
    try {
      const l = await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        20_000,
      );
      if (!l) continue;
      await store([l]);
      if (l.coords.accuracy == null || l.coords.accuracy <= 50) return;
    } catch {
      // Sin señal: queda la última posición enviada (y el modo SOS seguirá intentándolo).
    }
  }
}

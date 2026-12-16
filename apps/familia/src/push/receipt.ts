/**
 * Saca el identificador del aviso (outbox_id) de lo que entrega expo-notifications: datos de FCM
 * sueltos, en `dataString` (JSON) o dentro de la notificación ya mostrada.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function pick(obj: unknown): string | null {
  if (!obj || typeof obj !== 'object') return null;
  const o = obj as Record<string, unknown>;
  if (typeof o.outbox_id === 'string' && UUID.test(o.outbox_id)) return o.outbox_id;
  if (typeof o.dataString === 'string') {
    try {
      return pick(JSON.parse(o.dataString));
    } catch {
      return null;
    }
  }
  return null;
}

export function outboxIdFrom(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const p = payload as Record<string, unknown>;
  const direct = pick(p.data) ?? pick(p);
  if (direct) return direct;
  // Respuesta a una notificación (toque) o notificación recibida en primer plano.
  const n = (p.notification ?? null) as Record<string, unknown> | null;
  const req = n?.request as Record<string, unknown> | undefined;
  const content = req?.content as Record<string, unknown> | undefined;
  return pick(content?.data);
}

export type AlarmData = { alertId: string; title: string; body: string; personId: string | null };

function flatData(payload: unknown): Record<string, unknown> | null {
  if (!payload || typeof payload !== 'object') return null;
  const p = payload as Record<string, unknown>;
  const d = (p.data && typeof p.data === 'object' ? p.data : p) as Record<string, unknown>;
  if (typeof d.dataString === 'string') {
    try {
      const parsed: unknown = JSON.parse(d.dataString);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  return d;
}

/**
 * Datos para la alerta a pantalla completa: solo del mensaje de confirmación (`cora_receipt`) de
 * un SOS, con identificador válido y textos acotados.
 */
export function alarmFrom(payload: unknown): AlarmData | null {
  const d = flatData(payload);
  if (!d || d.cora_receipt !== '1') return null;
  const alertId = typeof d.alert_id === 'string' && UUID.test(d.alert_id) ? d.alert_id : null;
  if (!alertId) return null;
  const clip = (v: unknown, fallback: string) =>
    typeof v === 'string' && v.trim() ? v.trim().slice(0, 120) : fallback;
  return {
    alertId,
    personId: typeof d.person_id === 'string' && UUID.test(d.person_id) ? d.person_id : null,
    title: clip(d.title, '🆘 SOS en CORA'),
    body: clip(d.body, 'Abre CORA para ver dónde está.'),
  };
}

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

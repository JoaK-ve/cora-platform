/** Una posición de más de 15 minutos se muestra como «última posición conocida», no como actual. */
export const STALE_AFTER_MS = 15 * 60_000;

export function isStale(recordedAt: string, now = Date.now()): boolean {
  return now - new Date(recordedAt).getTime() > STALE_AFTER_MS;
}

export function describeAge(recordedAt: string, now = Date.now()): string {
  const min = Math.max(0, Math.round((now - new Date(recordedAt).getTime()) / 60_000));
  if (min < 1) return 'ahora mismo';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.round(h / 24)} d`;
}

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

/** Metros entre dos puntos (haversine). */
export function distanceM(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** «En casa», «En Iglesia»: la zona segura más cercana en la que está; null si en ninguna. */
export function placeName(
  pos: { lat: number; lon: number },
  zones: { name: string; lat: number; lon: number; radius_m: number }[],
): string | null {
  const zone = zones
    .map((z) => ({ z, d: distanceM(pos, z) }))
    .filter(({ z, d }) => d <= z.radius_m)
    .sort((a, b) => a.d - b.d)[0]?.z;
  if (!zone) return null;
  return `En ${zone.name.trim().toLowerCase() === 'casa' ? 'casa' : zone.name.trim()}`;
}

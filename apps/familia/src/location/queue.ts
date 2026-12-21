/**
 * Cola local de posiciones pendientes de enviar (sobrevive a cierres y a la falta de conexión).
 * Formato compacto para caber en el almacenamiento seguro: [lat, lon, precisión m, batería %, ms].
 */
export type Point = [number, number, number | null, number | null, number];

/** Máximo de posiciones guardadas sin conexión: se conservan las más recientes. */
export const MAX_QUEUE = 25;

export function round(n: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

export function enqueue(queue: Point[], points: Point[]): Point[] {
  const seen = new Set(queue.map((p) => p[4]));
  const merged = [...queue, ...points.filter((p) => !seen.has(p[4]))].sort((a, b) => a[4] - b[4]);
  return merged.slice(-MAX_QUEUE);
}

export function toRpcPoints(queue: Point[]) {
  return queue.map(([lat, lon, accuracy, battery, ms]) => ({
    lat,
    lon,
    accuracy_m: accuracy,
    battery_pct: battery,
    recorded_at: new Date(ms).toISOString(),
  }));
}

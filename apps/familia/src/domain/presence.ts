/**
 * Estado honesto de la posición de un miembro (AGENTS.md: distinguir siempre posición actual,
 * antigua, desconocida y sin permiso). Lógica pura, sin dependencias de UI.
 */
export type LocationState =
  | { kind: 'shared'; updatedAt: number }
  | { kind: 'paused' }
  | { kind: 'no-permission' }
  | { kind: 'unknown' };

export type Freshness = 'recent' | 'stale' | 'old' | 'paused' | 'no-permission' | 'unknown';

/** Umbrales provisionales de demostración. La definición final es una decisión de producto. */
export const FRESHNESS_THRESHOLDS_MIN = { recent: 10, stale: 60 } as const;

export function classifyFreshness(location: LocationState, now: number): Freshness {
  switch (location.kind) {
    case 'paused':
      return 'paused';
    case 'no-permission':
      return 'no-permission';
    case 'unknown':
      return 'unknown';
    case 'shared': {
      const minutes = Math.max(0, (now - location.updatedAt) / 60_000);
      if (minutes <= FRESHNESS_THRESHOLDS_MIN.recent) return 'recent';
      if (minutes <= FRESHNESS_THRESHOLDS_MIN.stale) return 'stale';
      return 'old';
    }
  }
}

export function formatAgo(timestamp: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - timestamp) / 60_000);
  if (minutes < 1) return 'ahora';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'hace 1 día' : `hace ${days} días`;
}

export function freshnessLabel(freshness: Freshness): string {
  switch (freshness) {
    case 'recent':
      return 'Ubicación reciente';
    case 'stale':
      return 'Última ubicación conocida';
    case 'old':
      return 'Ubicación antigua';
    case 'paused':
      return 'Ubicación en pausa';
    case 'no-permission':
      return 'Sin permiso de ubicación';
    case 'unknown':
      return 'Ubicación desconocida';
  }
}

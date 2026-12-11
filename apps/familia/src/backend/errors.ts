/** Error de una llamada al backend. `status` 0 = sin conexión (fetch no llegó al servidor). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

/**
 * ¿Merece la pena reintentar? Sí ante fallos pasajeros: sin conexión, tiempo agotado, límite
 * de peticiones o error del servidor. No ante rechazos definitivos (permiso, entrada no válida,
 * transición imposible), que darían el mismo resultado.
 */
export function isTransientError(e: unknown): boolean {
  if (!(e instanceof ApiError)) return false;
  return e.status === 0 || e.status === 408 || e.status === 429 || e.status >= 500;
}

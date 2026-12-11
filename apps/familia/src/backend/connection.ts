export type ConnectionState = 'checking' | 'online' | 'offline';

/**
 * Estado de conexión mostrado al usuario a partir de la consulta periódica: «comprobando» hasta
 * que termina la primera consulta, después según su último resultado.
 */
export function connectionState(hasData: boolean, error: unknown): ConnectionState {
  if (error) return 'offline';
  return hasData ? 'online' : 'checking';
}

/**
 * Comparte una única ejecución en curso entre llamadas simultáneas: mientras la primera no
 * termina, las demás reciben la misma promesa. Al acabar (bien o mal) la siguiente llamada vuelve
 * a ejecutar. Se usa para renovar la sesión una sola vez aunque varias consultas la pidan a la vez
 * (Supabase invalida un refresh token ya usado).
 */
export function singleFlight<T>(fn: () => Promise<T>): () => Promise<T> {
  let inflight: Promise<T> | null = null;
  return () => {
    inflight ??= fn().finally(() => {
      inflight = null;
    });
    return inflight;
  };
}

/**
 * Conexión con el backend de la demo: Supabase LOCAL (A-10). Solo la URL y la clave pública
 * (anon) del entorno local, que escribe `pnpm demo` en `.env.local` (no versionado).
 * Nunca la clave service_role. Sin estas variables la app funciona con datos simulados.
 */
export const backendConfig = {
  url: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  key: process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '',
};

export const backendEnabled = Boolean(backendConfig.url && backendConfig.key);

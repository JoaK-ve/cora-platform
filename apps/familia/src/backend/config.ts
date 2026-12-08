/**
 * Conexión con el backend: Supabase LOCAL (A-10). Solo la URL y la clave pública (anon).
 * Nunca la clave service_role. Sin estas variables la app funciona con datos simulados.
 *
 * - Demo web: `pnpm demo` las escribe en `.env.local` (no versionado).
 * - APK Android: se fijan al compilar (`scripts/android-apk.mjs`). La URL es
 *   http://127.0.0.1:54321 y el teléfono llega al portátil por el cable USB con `adb reverse`:
 *   Supabase no se expone a la red Wi-Fi ni a Internet.
 */
export const backendConfig = {
  url: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  key: process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '',
};

export const backendEnabled = Boolean(backendConfig.url && backendConfig.key);

/**
 * Aplicación Android que se compila: `protegido` o `familia`. Vacío en la web y en la vista
 * previa, que mantienen el selector de perfil.
 */
export type AppVariant = 'protegido' | 'familia' | null;
const rawVariant = process.env.EXPO_PUBLIC_CORA_APP;
export const appVariant: AppVariant =
  rawVariant === 'protegido' || rawVariant === 'familia' ? rawVariant : null;

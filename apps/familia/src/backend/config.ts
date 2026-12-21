/**
 * Conexión con el backend: solo la URL y la clave pública (anon), nunca service_role.
 * Sin estas variables la app funciona con datos simulados.
 *
 * - APK en la nube (lo normal): https://<ref>.supabase.co, fijada al compilar por el workflow
 *   «Nube» (.github/workflows/nube.yml).
 * - Desarrollo local: `pnpm demo` (web) o `pnpm android:apk` sin CORA_SUPABASE_URL, que usa
 *   http://127.0.0.1:54321 por el túnel USB `adb reverse`.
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

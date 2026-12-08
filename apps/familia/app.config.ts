/**
 * Configuración de Expo por aplicación. `CORA_APP` elige qué APK se compila:
 *
 * - `protegido` → «CORA Protegido» (digital.joak.cora.protegido.preview)
 * - `familia`   → «CORA Familia»   (digital.joak.cora.familia.preview)
 * - sin valor   → vista previa web con selector de perfil (como hasta ahora)
 *
 * Los dos APK comparten código (`src/`) y backend. Ver scripts/android-apk.mjs y ANDROID.md.
 */
import type { ConfigContext, ExpoConfig } from 'expo/config';

const variants = {
  protegido: {
    name: 'CORA Protegido',
    slug: 'cora-protegido',
    package: 'digital.joak.cora.protegido.preview',
  },
  familia: {
    name: 'CORA Familia',
    slug: 'cora-familia',
    package: 'digital.joak.cora.familia.preview',
  },
} as const;

export default ({ config }: ConfigContext): ExpoConfig => {
  const key = process.env.CORA_APP as keyof typeof variants | undefined;
  const variant = key ? variants[key] : undefined;
  if (key && !variant) throw new Error(`CORA_APP desconocido: ${key}`);
  const base = { ...config, name: config.name ?? 'CORA', slug: config.slug ?? 'cora-familia' };
  if (!variant) return base;
  return {
    ...base,
    name: variant.name,
    slug: variant.slug,
    android: { ...base.android, package: variant.package },
    plugins: [...(base.plugins ?? []), './plugins/withCoraAndroid.cjs'],
  };
};

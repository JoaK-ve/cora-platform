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
  // Protegido: ubicación real también en segundo plano (servicio en primer plano con aviso fijo).
  // Familia: sin ubicación; recibe avisos push (FCM) si hay google-services.json.
  const location: ExpoConfig['plugins'] = [
    [
      'expo-location',
      {
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
  ];
  const googleServicesFile = process.env.CORA_GOOGLE_SERVICES_FILE;
  const push: ExpoConfig['plugins'] = [
    ['expo-notifications', { color: '#F5F2EA', defaultChannel: 'sos' }],
  ];
  // Widget SOS de la pantalla de inicio (solo Protegido). Un toque abre cora-protegido://sos.
  const widget: ExpoConfig['plugins'] = [
    [
      'react-native-android-widget',
      {
        widgets: [
          {
            name: 'CoraSos',
            label: 'SOS de CORA',
            description: 'Toca para avisar a tu familia',
            // Mínimo de 1×1 casilla para que quepa en cualquier cuadrícula (MagicOS decía «no hay
            // espacio» con 110 dp); Android 12+ lo coloca en 2×2 y se puede agrandar.
            minWidth: '40dp',
            minHeight: '40dp',
            targetCellWidth: 2,
            targetCellHeight: 2,
            resizeMode: 'horizontal|vertical',
            widgetCategory: 'home_screen',
            updatePeriodMillis: 0,
            previewImage: './assets/widget-preview.png',
          },
        ],
      },
    ],
  ];
  const blocked = [
    'android.permission.ACCESS_FINE_LOCATION',
    'android.permission.ACCESS_COARSE_LOCATION',
    'android.permission.ACCESS_BACKGROUND_LOCATION',
  ];
  return {
    ...base,
    name: variant.name,
    slug: variant.slug,
    ...(key === 'protegido' ? { scheme: 'cora-protegido' } : {}),
    android: {
      ...base.android,
      package: variant.package,
      ...(key === 'familia'
        ? { blockedPermissions: blocked }
        : { blockedPermissions: ['android.permission.USE_FULL_SCREEN_INTENT'] }),
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
    plugins: [
      ...(base.plugins ?? []),
      ...(key === 'protegido' ? [...location, ...widget] : []),
      ...push,
      './plugins/withCoraAndroid.cjs',
    ],
  };
};

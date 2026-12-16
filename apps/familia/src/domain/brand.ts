/**
 * Marca del teléfono (Build.MANUFACTURER) → nombre visible e indicaciones de los ajustes que
 * frenan a CORA en esa capa de Android. Una sola tabla para todas las marcas; la guía es la misma.
 */
export type Brand = {
  id: 'honor' | 'huawei' | 'xiaomi' | 'samsung' | 'oppo' | 'vivo' | 'google' | 'otro';
  label: string;
  /** La marca tiene una pantalla propia de «inicio automático» (no se puede activar desde la app). */
  autostart: boolean;
  autostartHint: string;
  batteryHint: string;
};

const ALLOW = 'Toca «Abrir» y elige «Permitir».';

const BRANDS: { match: RegExp; brand: Brand }[] = [
  {
    match: /honor/,
    brand: {
      id: 'honor',
      label: 'Honor (MagicOS)',
      autostart: true,
      autostartHint:
        'Toca «Abrir», busca {app}, quita «Gestionar automáticamente» y deja activadas las tres opciones (inicio automático, inicio secundario y en segundo plano).',
      batteryHint: `${ALLOW} En Honor, revisa también Ajustes › Batería › Inicio de aplicaciones.`,
    },
  },
  {
    match: /huawei/,
    brand: {
      id: 'huawei',
      label: 'Huawei (EMUI)',
      autostart: true,
      autostartHint:
        'Toca «Abrir», busca {app}, quita «Gestionar automáticamente» y deja activadas las tres opciones.',
      batteryHint: `${ALLOW} En Huawei, revisa también Ajustes › Batería › Inicio de aplicaciones.`,
    },
  },
  {
    match: /xiaomi|redmi|poco/,
    brand: {
      id: 'xiaomi',
      label: 'Xiaomi (MIUI / HyperOS)',
      autostart: true,
      autostartHint: 'Toca «Abrir» y activa {app} en «Inicio automático».',
      batteryHint: `${ALLOW} En Xiaomi, además: Ajustes › Aplicaciones › CORA › Ahorro de batería › «Sin restricciones».`,
    },
  },
  {
    match: /samsung/,
    brand: {
      id: 'samsung',
      label: 'Samsung (One UI)',
      autostart: false,
      autostartHint: '',
      batteryHint: `${ALLOW} En Samsung, además: Ajustes › Batería › Límites de uso en segundo plano: CORA no debe estar en «Aplicaciones en suspensión».`,
    },
  },
  {
    match: /oppo|realme|oneplus/,
    brand: {
      id: 'oppo',
      label: 'OPPO / realme / OnePlus (ColorOS)',
      autostart: true,
      autostartHint: 'Toca «Abrir» y activa {app} en «Inicio automático».',
      batteryHint: `${ALLOW} En ColorOS, además: Ajustes › Batería › CORA › «Permitir actividad en segundo plano».`,
    },
  },
  {
    match: /vivo|iqoo/,
    brand: {
      id: 'vivo',
      label: 'vivo (Funtouch / OriginOS)',
      autostart: true,
      autostartHint: 'Toca «Abrir» y permite que {app} se inicie en segundo plano.',
      batteryHint: `${ALLOW} En vivo, además: Ajustes › Batería › «Alto consumo en segundo plano» para CORA.`,
    },
  },
  {
    match: /google/,
    brand: {
      id: 'google',
      label: 'Google Pixel',
      autostart: false,
      autostartHint: '',
      batteryHint: ALLOW,
    },
  },
];

export function brandOf(manufacturer: string): Brand {
  const m = manufacturer.toLowerCase();
  const found = BRANDS.find((b) => b.match.test(m));
  if (found) return found.brand;
  return {
    id: 'otro',
    label: manufacturer ? manufacturer[0]?.toUpperCase() + manufacturer.slice(1) : 'Android',
    autostart: false,
    autostartHint: '',
    batteryHint: ALLOW,
  };
}

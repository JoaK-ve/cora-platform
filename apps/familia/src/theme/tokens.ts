/**
 * Sistema visual común de CORA (Protegido y Familia).
 *
 * Los cuatro colores de marca son los de docs/brand/IDENTITY.md §4 y no se alteran.
 * Los tokens semánticos se añaden aparte (IDENTITY.md §4) para cumplir contraste WCAG AA en texto:
 * el turquesa y el ámbar de marca se usan como relleno o acento, nunca como color de texto fino.
 */
export const brand = {
  deepBlue: '#142B3A',
  turquoise: '#35B8A5',
  amber: '#F2B65D',
  ivory: '#F5F2EA',
} as const;

export const colors = {
  ...brand,
  surface: '#FFFFFF',
  surfaceMuted: '#FBFAF6',
  text: brand.deepBlue,
  textMuted: '#526571',
  textSubtle: '#7A8A94',
  border: '#E6E1D6',
  divider: '#EFEBE2',
  /** Turquesa oscurecido para texto e iconos sobre blanco (contraste ≥ 4.5:1). */
  turquoiseText: '#1B7A6C',
  turquoiseSoft: '#E3F4F1',
  amberSoft: '#FCF0DC',
  amberText: '#8A5A10',
  /** Rojo reservado a SOS y urgencia real (IDENTITY.md §4). */
  sos: '#D93A3A',
  sosPressed: '#B82E2E',
  sosSoft: '#FBE7E5',
  sosText: '#A42323',
  offline: '#8C98A1',
  offlineSoft: '#EDF0F2',
  map: {
    land: '#EEEAE0',
    block: '#E5E0D3',
    park: '#D7EDE4',
    water: '#CFE6EC',
    road: '#FFFFFF',
    roadEdge: '#DDD7CA',
  },
} as const;

export const font = {
  regular: 'Nunito_400Regular',
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extrabold: 'Nunito_800ExtraBold',
} as const;

/** Escala tipográfica. CORA Protegido usa la variante «large» para personas mayores. */
export const type = {
  display: { fontFamily: font.extrabold, fontSize: 30, lineHeight: 36 },
  title: { fontFamily: font.extrabold, fontSize: 22, lineHeight: 28 },
  heading: { fontFamily: font.bold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: font.semibold, fontSize: 15, lineHeight: 21 },
  bodyRegular: { fontFamily: font.regular, fontSize: 15, lineHeight: 21 },
  caption: { fontFamily: font.semibold, fontSize: 13, lineHeight: 17 },
  overline: { fontFamily: font.bold, fontSize: 12, lineHeight: 16, letterSpacing: 0.6 },
  large: {
    title: { fontFamily: font.extrabold, fontSize: 28, lineHeight: 34 },
    body: { fontFamily: font.semibold, fontSize: 19, lineHeight: 26 },
    label: { fontFamily: font.bold, fontSize: 20, lineHeight: 26 },
  },
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 } as const;

export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

/** Área táctil mínima (WCAG 2.2 / Material). */
export const touch = { min: 48, large: 64 } as const;

export const shadow = {
  card: {
    shadowColor: brand.deepBlue,
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  floating: {
    shadowColor: brand.deepBlue,
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
} as const;

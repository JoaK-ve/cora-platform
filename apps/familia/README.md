# CORA Familia y CORA Protegido

**Demo conectada a Supabase local:** ver [`DEMO.md`](../../DEMO.md) (`pnpm demo`). Sin las
variables `EXPO_PUBLIC_SUPABASE_*` la app muestra la vista previa con datos simulados.

App Expo independiente de la prueba técnica Android (`apps/mobile`, PR #4). Solo interfaz con
**datos simulados**: sin backend, sin servicios externos, sin permisos de ubicación y sin envío
de SOS.

- Navegación por perfil: selector temporal → `CORA Protegido` (una pantalla) o `CORA Familia`
  (pestañas Mapa, Avisos, Círculo). En el producto el perfil lo dará el rol del miembro.
- Sistema visual: `src/theme/tokens.ts` (paleta de `docs/brand/IDENTITY.md`, Nunito, tokens
  semánticos con contraste AA).
- Mapa: plano urbano ficticio en SVG (`src/ui/FamilyMap.tsx`), sin teselas, claves ni coordenadas
  reales (A-04). Las posiciones son puntos de un plano normalizado, no latitud/longitud.
- Datos: `src/data/mock.ts`, sin nombres reales (A-14, C-014).

## Ejecutar

```bash
pnpm install
pnpm --filter @cora/familia web          # navegador
pnpm --filter @cora/familia export:web   # exportación estática en dist/
```

En la web se puede abrir una experiencia directamente: `?perfil=protegido`, `?perfil=familia`,
`?perfil=familia&tab=avisos`.

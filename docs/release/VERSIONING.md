# CORA — Política de versiones

Estado: **propuesta pendiente de aprobación del CTO** (ver DECISIONS.md, V-001).

## Formato

CORA usa [Semantic Versioning 2.0.0](https://semver.org/lang/es/): `MAJOR.MINOR.PATCH`.

- **0.1.0** es la versión inicial.
- Mientras la versión sea `0.x.y` el producto está en desarrollo (MVP): cualquier entrega puede cambiar comportamiento.
  - `MINOR` (0.**2**.0): nueva funcionalidad o hito entregable (p. ej. una nueva prueba física aprobada).
  - `PATCH` (0.1.**1**): solo correcciones, sin funcionalidad nueva.
- `1.0.0` se reserva para la primera versión publicada a familias reales, con autorización expresa del propietario.

## Una sola versión para todo el repositorio

La misma versión figura en:

| Lugar | Campo |
| --- | --- |
| `package.json` (raíz) | `version` — fuente de verdad |
| `apps/familia/package.json` | `version` |
| `apps/familia/app.json` | `expo.version` (= `versionName` de Android, en los dos APK) |
| `apps/familia/app.json` | `expo.android.versionCode` = `MAJOR·10000 + MINOR·100 + PATCH` (0.1.0 → 100, 0.2.0 → 200, 1.0.0 → 10000) |
| `packages/shared/package.json` | `version` |

La prueba `apps/familia/src/version.test.ts` falla en CI si estos valores no coinciden.

Si alguna vez hiciera falta distribuir dos compilaciones distintas con la misma versión, se sube `PATCH`; el `versionCode` nunca se repite ni baja.

## Cómo se publica una versión

1. Anotar los cambios en `CHANGELOG.md` bajo `[Sin publicar]` a medida que se integran.
2. Al cerrar la versión: mover esas notas a `## [X.Y.Z] - AAAA-MM-DD` y actualizar los campos de la tabla.
3. Tras la aprobación del CTO y la integración: etiqueta Git `vX.Y.Z` sobre el commit integrado. Solo el propietario o quien él autorice crea etiquetas y releases.
4. Los informes de compilación e instalación citan la versión, el `versionCode` y el commit.

## Versión visible en las apps

CORA Protegido (pie de la pantalla) y CORA Familia (pestaña Círculo) muestran «Versión X.Y.Z · commit · fecha UTC». `scripts/android-apk.mjs` pasa el commit y la fecha en `EXPO_PUBLIC_CORA_BUILD`; así se distinguen dos compilaciones de la misma versión.

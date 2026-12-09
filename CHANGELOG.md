# Registro de cambios

Todos los cambios relevantes de CORA se anotan aquí. Formato basado en
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones según
[SemVer](https://semver.org/lang/es/) — ver [docs/release/VERSIONING.md](docs/release/VERSIONING.md).

## [Sin publicar]

## [0.1.0] - 2026-12-08

Versión inicial: primer hito físico. Los APK debug de CORA Protegido y CORA Familia
funcionaron en dos teléfonos reales contra Supabase local.

Pendiente de aprobación del CTO; sin etiqueta Git todavía.

### Añadido

- Fundación técnica: monorepo pnpm, TypeScript, ESLint, Prettier, Vitest y CI con gitleaks.
- Documentación oficial de fundación, identidad visual y decisiones (DECISIONS.md).
- App `@cora/familia` con las dos experiencias, CORA Protegido y CORA Familia, y vista previa web con datos simulados.
- Backend Supabase local: núcleo del circuito SOS con RLS y pgTAP (I1), OTP de familiares y emparejamiento de CORA Protegido (I2), outbox transaccional y escalado SOS a 120/300 s con notificaciones simuladas (I3).
- Demo web conectada a Supabase local (`pnpm demo`).
- APK debug de CORA Protegido y CORA Familia conectados a Supabase local por USB (`pnpm android:apk`), con recorrido E2E en Android.

### Limitaciones conocidas

- Sin ubicación real: decisiones A-04/A-05 vigentes. A-08, R1 y R2 no superadas.
- Notificaciones simuladas; solo entorno local.

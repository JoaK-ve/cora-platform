# CORA — Documento de continuidad (handoff)

**Última actualización:** 2026-12-07 · **Autor de la actualización:** Claude (ingeniero de
implementación), bajo dirección del CTO.
**Rama de referencia:** `feat/android-technical-spike` · **PR relacionado:** #4 (abierto, **no
fusionar** sin autorización expresa del propietario).

> Este documento resume el estado para retomar el trabajo sin reconstruir el contexto. **No es
> fuente de verdad**: si contradice a Git o a los documentos oficiales, mandan Git y los documentos
> oficiales, y la contradicción se registra en `docs/decisions/DECISIONS.md` (sección C).
> Protocolo de uso: `AGENTS.md` («Continuidad entre sesiones») y, para Claude Code, `CLAUDE.md`.

## 1. Identidad y objetivo

- **CORA** (nombre provisional): plataforma de cuidado y acompañamiento familiar con SOS, de
  JoaK Digital. Repositorio privado `JoaK-ve/cora-platform`.
- **Roles:** propietario (Joaquín, «JoaK»): autoriza fases, integraciones y decisiones de producto.
  CTO: dirige y revisa cada entrega. Agentes (Claude, otros): implementan lo aprobado.
- **Objetivo de la fase activa:** demostrar en teléfonos físicos la viabilidad técnica Android
  (ubicación, servicio en primer plano, cola SOS persistente, recuperación) antes de construir el
  producto. La app actual es **CORA Diagnóstico**, una herramienta de prueba. No es CORA Familia ni
  una app de emergencias.

## 2. Fase activa y estado del producto

| Fase (numeración de `ROADMAP.md`) | Estado |
|---|---|
| Fase 0 — Fundación | Cerrada (PR #1 integrado en `main`, 2026-12-05). Acta: `docs/roadmap/PHASE_1_CLOSURE.md` |
| **Fase 1 — Prueba técnica Android** | **En curso**: autorizada por el propietario el 2026-12-06. Se trabaja en la rama `feat/android-technical-spike` |
| Fases 2–5 | No iniciadas |

El encargo de desarrollo llama «Fase 2» a esta prueba; ver la tabla de equivalencias en `ROADMAP.md`.

**Producto:** no existe ninguna funcionalidad de CORA Familia (autenticación familiar, miembros,
chat, push, panel web, iOS). Tampoco hay backend desplegado ni recursos cloud.

## 3. Git

| Elemento | Valor |
|---|---|
| Rama | `feat/android-technical-spike` (desde `main` tras el PR #3) |
| Último commit verificado antes del protocolo de continuidad | `43de1b2` docs(android): add first physical test session report (CI PASS) |
| Implantación del protocolo de continuidad | `3ea23b8` docs: protocolo de continuidad… (CI PASS: calidad + gitleaks) |
| Corrección tras la revisión del CTO de `3ea23b8` | `c18fa29` (CI PASS) |
| Cierre documental de la segunda sesión física | `2f2443d` (CI PASS) |
| Registro de PT-05 | `587ec21` (CI PASS) |
| Repetición de PT-03b (documentación) | `7e55d98` |
| Correcciones P-1…P-5 (código y documentación) | Ver `git log -1 -- docs/PROJECT_HANDOFF.md`; CI en el PR |
| PR | #4 «prueba técnica Android». Abierto, CI PASS en `43de1b2`, `3ea23b8`, `c18fa29`, `2f2443d` y `587ec21`. **No fusionar** |
| `main` | Sin protección de rama (plan gratuito). No trabajar en `main` |

Entregas en la rama: E1 `a35f678` (fundación de la app), E2 `d126232` (módulo nativo, servicio de
ubicación), E3 `47538f8` (cola SOS con Room y Keystore), E4 `8633f87` (revisión A-08 y Supabase
local sin endpoint), E5 `eb79c4c` (fichas PT-01…PT-16). Después: `76455db` (`node-linker=hoisted`
para Windows), `b62c22e` (Room con KSP en lugar de kapt), `c6b226f` (versiones reales y
validación en Windows), `da00387` y `43de1b2` (primera sesión física), `3ea23b8` y `c18fa29` (protocolo de continuidad), y el commit del
cierre documental de la segunda sesión física.

## 4. Pruebas

### 4.1 Automáticas (sin dispositivo)

| Prueba | Resultado | Fecha / entorno |
|---|---|---|
| `pnpm check` (formato, lint, tipos, Vitest) | PASS, 46 tests (37 anteriores + 9 de P-2/P-4/P-5) | 2026-12-07, entorno de Claude |
| Tests Kotlin `jvm-tests` | PASS, 49/49 (40 anteriores + 9 de P-3) | 2026-12-07, entorno de Claude |
| Tests Kotlin `:cora-diagnostics:testDebugUnitTest` | PASS, 40/40 (antes de P-1…P-5) | 2026-12-06, portátil Windows con JDK 21 |
| `backend/supabase/scripts/verify-spike-schema.sh` | PASS (7 rechazos esperados, 1 fila válida) | 2026-12-06, PostgreSQL desechable |
| CI de GitHub (calidad + gitleaks) | PASS | En cada push del PR #4 |
| Compilación Android en Windows (`kspDebugKotlin`, `assembleDebug`, `assembleRelease`) | PASS | 2026-12-06, portátil, JDK 21, commit `b62c22e`. **Con P-1…P-5: NOT RUN** (el entorno cloud no compila Android) |

Detalle: `docs/testing/ANDROID_TEST_CASES.md` §2 y `apps/mobile/README.md`.

### 4.2 Físicas (HONOR-2, 2026-12-07: dos sesiones, PT-05 y repetición de PT-03b)

Fuente: `docs/testing/ANDROID_PHYSICAL_TEST_SESSION_2026-12-07.md` (matriz consolidada y
hallazgos HF-01…HF-08) y `docs/testing/ANDROID_TEST_CASES.md`.

| Caso | Estado |
|---|---|
| PT-01 Permisos modo A | **PASS** (sesión 1) |
| PT-02 Permisos denegados o aproximada | **PASS provisional**: a) PASS; b) PASS provisional con observación, la interfaz exige ubicación y notificaciones y falta el caso aislado (HF-01); c) PASS |
| PT-03 Revocación con captura activa | **OBSERVADO, pendiente de revisión técnica**: a) y c) sesión «Interrumpida — el proceso terminó sin parada registrada», sin atribuir la causa (HF-02); b) repetida con evidencia estructurada: **OBSERVADA / INCIDENCIA**, no superada ni resuelta. Tras reactivar la ubicación, 2/27 con el servicio registrado; la lista sigue «En Curso» tras detener y pulsar «Actualizar» (HF-03, HF-04, HF-07) |
| PT-04 Captura en primer plano | **PASS**: 69/72 muestras (96 %), 12 min 05 s, 0 huecos, máximo 19 s (sesión 1) |
| PT-05 App minimizada con servicio activo | **NO SUPERADA / INCIDENCIA**: intervalo 30 s, 4/68 (5,9 %); causa no demostrada. Tras detener, la sesión seguía «En Curso» (HF-07, relacionado con HF-03/HF-04, no resuelto) |
| PT-11 SOS sin conexión | **PASS**: 10 SOS locales PENDIENTE, 0 intentos de envío (sesión 1) |
| PT-13 Cierre del proceso | **PASS (parte local)**: Recientes, Forzar detención y `am kill`; 13 SOS conservados. Transmisión BLOCKED (A-08) |
| PT-14 Reinicio | **PASS con limitaciones**: desde captura activa con 13 SOS, persistencia PASS y no reanudación PASS; sesión anterior OBSERVADO; contador 116 tras el reinicio, incremento NO VERIFICABLE (HF-05) |
| PT-06, PT-07, PT-08, PT-16 | NOT RUN |
| PT-09, PT-10, PT-12, PT-15 | BLOCKED por A-08 (transmisión) |

Laguna de evidencia (C-019, HF-06): el commit de origen del APK instalado sigue **no verificado**.
En la repetición de PT-03b se comprobó que el APK instalado es idéntico byte a byte al APK local
(38.099.613 bytes, SHA-256 en el acta), con el repositorio local limpio en `b62c22e`. Eso no
demuestra el commit de compilación.

## 5. Dispositivos y configuración Android

- **HONOR-2** (teléfono dedicado a pruebas): HONOR Magic5 Lite 5G RMO-NX1, Android 13 (API 33),
  MagicOS 7.1, compilación 7.1.0.340 (C430E15R2P1). Usado el 2026-12-07.
- **HONOR-1** (teléfono personal del propietario): mismo modelo. No usado. Requiere confirmar antes
  cada prueba concreta (A-13, A-14).
- Mismo fabricante y modelo: **no** es una validación multifabricante.
- App: `digital.joak.cora.spike`, «CORA Diagnóstico» 0.1.0. APK release firmado con la clave de
  depuración local: vale para instalarlo en los HONOR, no para distribuirlo.
- Permisos: ubicación precisa «mientras se usa», notificaciones y servicio en primer plano de tipo
  `location`. **Nunca** `ACCESS_BACKGROUND_LOCATION` (A-05). Exención de batería gestionada a mano
  por el tester (A-06; en la sesión física: «Sí»).
- Transmisión: `TransmissionGate.ENABLED = false`. Sin cliente de red. Los SOS quedan en
  `PENDIENTE`.

## 6. Seguridad: A-08 y riesgos

- **A-08 (endpoint de prueba): BLOQUEADA.** El CTO aprobó el diseño (función SQL idempotente), pero
  la revisión de seguridad `docs/security/A-08_SECURITY_REVIEW.md` (entregada el 2026-12-06) espera
  decisión del CTO sobre sus 5 puntos (§6 del documento). Mientras tanto no hay función de
  recepción, ni Auth anónima, ni cliente HTTP en la app, ni transmisión.
- **R1 (alta):** claves JWT de demostración públicas de Supabase local. Requisito previo: claves de
  firma locales propias, no versionadas. Estado: pendiente.
- **R2 (alta):** puertos de Supabase local publicados en todas las interfaces. Requisito previo:
  verificación y regla de firewall. Estado: pendiente.
- **A-04:** se puede leer el GPS real solo para medir. Las coordenadas reales nunca se guardan, se
  transmiten, aparecen en logs ni salen en capturas o informes. El flujo funcional usa ubicaciones
  simuladas (SIM-01…04).
- **A-10:** transporte solo por USB/ADB hacia Supabase local en Docker. Nada en LAN/Wi-Fi ni
  endpoints remotos.

## 7. Decisiones

Fuente: `docs/decisions/DECISIONS.md`.

- **Aprobadas:** D-001…D-016; F-001…F-006 (propietario); A-04, A-05, A-10, A-13, A-14 y A-17
  (propietario); A-01, A-02, A-03, A-06, A-07, A-08 (solo diseño), A-09, A-11, A-12, A-15, A-16 y
  A-18 (CTO).
- **Pendientes:**
  - Las 5 decisiones de la revisión A-08 (CTO).
  - R1 y R2 como requisitos previos.
  - Cancelación de SOS mediante evento nuevo (propuesta).
  - Renombrado de variables de `.env.example` (C-012).
  - Plan B de Expo SDK 57 (no aprobado).
- **Requiere autorización nueva expresa:** modo B (ubicación en segundo plano), cualquier
  transmisión, el uso de HONOR-1, fusionar el PR #4.

## 8. Bloqueos actuales

1. A-08, R1 y R2 bloquean PT-09, PT-10, PT-12 y PT-15 y cualquier trabajo de backend o transmisión.
2. El entorno cloud de Claude no puede compilar Android (`dl.google.com` bloqueado). Se compila en
   el portátil Windows del propietario (A-11).
3. Las pruebas físicas requieren que el tester esté presente con el HONOR-2.
4. P-1…P-5 implementadas pero **sin compilar en Android ni verificar en el teléfono**. HF-07 sigue
   sin explicar y HF-08 es una observación pendiente. PT-05 NO SUPERADA, causa no demostrada.
   Conviene verificar antes de PT-06 y PT-07.

## 9. Trabajo completado (no repetir)

- Fundación técnica (Fase 0) y correcciones documentales C-001…C-014.
- Entregas E1–E5 de la prueba técnica: app Expo SDK 58 con módulo Kotlin, servicio de ubicación,
  cola SOS cifrada, esquema `spike`, revisión A-08 y fichas PT.
- Compilación en Windows desbloqueada: `node-linker=hoisted` (rutas largas) y Room con KSP. Ya no
  hace falta JDK 17. Causa en `apps/mobile/README.md` («Room y KSP»).
- Primera y segunda sesión física (§4.2). PT-13 completo en la parte local; no repetir salvo que se pida.
- Protocolo de continuidad: este documento, `CLAUDE.md` y la sección de `AGENTS.md` (2026-12-07).
- PT-05 registrada, PT-03b repetida y documentada, e investigación de HF-03/HF-04.
- Correcciones P-1…P-5 implementadas (2026-12-07), autorizadas por el CTO. Detalle en el acta,
  sección «Correcciones P-1…P-5».

## 10. Próxima tarea recomendada

1. **Revisión del CTO** de P-1…P-5. No se avanza sin esa revisión. El PR #4 no se fusiona.
2. **Siguiente paso técnico (requiere autorización):**
   - Compilar en el portátil (`:cora-diagnostics:testDebugUnitTest`, `assembleRelease`) y anotar el
     commit y el SHA-256 del APK.
   - Instalarlo en HONOR-2 (se conservan los 13 SOS: `adb install -r` no borra datos).
   - Verificar P-1…P-5: la sesión detenida no cambia de denominador; la lista muestra «Detenida
     por el usuario · parada hace N» tras detener, sin pulsar «Actualizar»; etiquetas «esperadas
     hasta…».
   - Comprobar si HF-07 persiste.
3. Después: decidir si se repite PT-05 con el APK corregido y planificar PT-06 y PT-07. PT-02b
   aislado y PT-16 no dependen de ello ni de A-08.
4. En toda sesión física: anotar el commit y el SHA-256 del APK (HF-06) y el contador de arranques
   antes de reiniciar (HF-05).

## 11. Cómo retomar el trabajo

```bash
git fetch origin
git switch feat/android-technical-spike && git pull
git log --oneline -10            # contrastar con §3
pnpm install
pnpm check                       # debe pasar: formato, lint, tipos, 37 tests
```

Compilar en el portátil Windows (PowerShell, Node 22 delante en el PATH, JDK 21 vale):

```
cd C:\dev\cora-platform
git pull; pnpm install; pnpm --filter @cora/mobile prebuild
cd apps\mobile\android
.\gradlew.bat assembleRelease --console=plain
adb devices
adb install -r app\build\outputs\apk\release\app-release.apk
```

Procedimiento de prueba física y evidencias permitidas: `docs/testing/ANDROID_TEST_CASES.md` §1.
Supabase local (sin endpoint): `backend/supabase/README.md`.

## 12. Documentos fuente

`README.md` · `AGENTS.md` · `CLAUDE.md` · `docs/roadmap/ROADMAP.md` ·
`docs/decisions/DECISIONS.md` · `docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md` ·
`docs/testing/ANDROID_TEST_CASES.md` · `docs/testing/ANDROID_PHYSICAL_TEST_SESSION_2026-12-07.md` ·
`docs/security/A-08_SECURITY_REVIEW.md` · `apps/mobile/README.md` · `backend/supabase/README.md` ·
`docs/roadmap/PHASE_1_CLOSURE.md`.

## 13. Registro de sesiones

| Fecha | Quién | Qué se hizo | Comprobaciones | Siguiente acción |
|---|---|---|---|---|
| 2026-12-07 | Claude | Implantación del protocolo de continuidad (solo documentación): este handoff, `CLAUDE.md`, `AGENTS.md`, `README.md`, y coherencia de ROADMAP, DECISIONS y plan de pruebas (C-015…C-019). Commit `3ea23b8` | `pnpm check` PASS (37 tests); CI PASS; sin cambios de código | Revisión del CTO; después, la segunda sesión física (§10) |
| 2026-12-07 | Claude | Correcciones de la revisión del CTO de `3ea23b8`: frase de la sección F de `DECISIONS.md` marcada como histórica (C-020); descripción del PR #4 con los resultados físicos reales; §3 con CI PASS de `3ea23b8` | `pnpm check` PASS (37 tests); CI PASS (`c18fa29`); sin cambios de código | Nueva revisión del CTO |
| 2026-12-07 | Claude | Cierre documental de la segunda sesión física en HONOR-2 (PT-02, PT-03, PT-13, PT-14): acta, matriz y handoff; hallazgos HF-01…HF-06 para el CTO; APK sin commit verificado | `pnpm check` PASS (37 tests); sin cambios de código | Revisión del CTO de los hallazgos (§10) |
| 2026-12-07 | Claude | Investigación de solo lectura de HF-03/HF-04 (informe fuera del repo, sin commits) y registro de PT-05: NO SUPERADA / INCIDENCIA, HF-07 y HF-08 | `pnpm check` PASS (37 tests); sin cambios de código | Revisión del CTO; repetir PT-03b (§10) |
| 2026-12-07 | Claude | PT-03b repetida y documentada (`7e55d98`). Implementación de P-1…P-5 (`SessionTimeReferences`, registro, lista e interfaz) | `pnpm check` PASS (46 tests); `jvm-tests` 49/49; simulación JVM del registro y la lista con sustitutos de Android: PASS; compilación Android NOT RUN | Revisión del CTO; compilar, instalar y verificar en HONOR-2 con autorización (§10) |

# CORA — Acta de cierre de la Fase 1: Fundación técnica

**Fecha:** 2026-12-04
**Equivale a:** «Fase 0 — Fundación» de `ROADMAP.md` (ver C-001 en `DECISIONS.md`)
**Redacta:** Claude Code (ingeniero de implementación)
**Estado:** trabajo cerrado. Pendiente de revisión del CTO y de que el propietario autorice integrar el PR #1.

## 1. Alcance de la Fase 1

Lo que pedía el encargo:
- Crear el repositorio privado.
- Incorporar la documentación oficial sin alterarla.
- Crear la estructura inicial.
- Preparar las reglas de agentes.
- Configurar las herramientas de calidad y la CI básica.
- Establecer las convenciones de Git y de PR.
- Comprobar que no hay secretos ni dependencias innecesarias.
- Documentar la instalación local.
- Dejar definida la prueba técnica Android, sin ejecutarla.

Fuera de alcance:
- La aplicación móvil y sus pantallas.
- La lógica de producto.
- El backend.
- Cualquier recurso cloud, despliegue o credencial.

## 2. Trabajo completado

- Repositorio privado `https://github.com/JoaK-ve/cora-platform`, en la cuenta personal (P-001).
- `main` contiene **solo** la documentación oficial del paquete `CORA_Fundacion_Documentacion.zip`, idéntica byte a byte (12 archivos, 1 commit `8516ffc`). Lo verifiqué comparando los sha256 del árbol de `main` con los del zip.
- La rama `chore/foundation-setup` (PR #1) contiene:
  - Monorepo pnpm sobre Node 22 con TypeScript estricto, ESLint, Prettier y Vitest.
  - `@cora/shared`, con la marca centralizada.
  - Carpetas reservadas con README: `apps/mobile`, `packages/validation`, `backend/supabase` e `infrastructure`.
  - CI con formato, lint, tipos, tests y gitleaks.
  - Plantilla de PR, `SECURITY.md` en la raíz, `.editorconfig`, `.gitattributes`, `.nvmrc` y `.npmrc`.
  - Plan de la prueba técnica Android (propuesta).
  - Clasificación de las propuestas P-001…P-009 y resolución de las contradicciones C-001…C-004.
  - Decisiones futuras F-001…F-006.
  - Historial de cambios de la documentación oficial.
  - Actualización del ROADMAP y esta acta.
- Todos los cambios a los documentos oficiales son **añadidos** y están registrados en `DECISIONS.md` («Historial de cambios»). `git diff main` muestra 0 líneas oficiales eliminadas o modificadas.

### Coherencia de la estructura con la arquitectura

La estructura sigue `ARCHITECTURE.md` §11. Las carpetas que dependen de decisiones pendientes existen solo como README (P-008). Las subcarpetas `migrations/`, `seed/`, `functions/`, `firebase/` y `cloudflare/` se describen en sus README pero no se han creado, porque estarían vacías. Revisé todas las rutas que citan los documentos: existen todas.

## 3. Pruebas ejecutadas y resultados

Todas son reales. Lo que no se ejecutó aparece como NOT RUN.

| Prueba | Dónde | Resultado |
|---|---|---|
| `pnpm check` (prettier, eslint, `tsc -b`, vitest) | Local, en la cabeza de la rama al cerrar | PASS: 2/2 tests |
| `pnpm install --frozen-lockfile` + `pnpm check` en un clon limpio desde GitHub | Local | PASS: los comandos documentados funcionan tal como están escritos |
| `pnpm audit` | Local | Sin vulnerabilidades conocidas |
| CI «Formato, lint, tipos y tests» | GitHub Actions, commit `f5adf74` | success |
| CI «Escaneo de secretos (gitleaks 8.28.0)» | GitHub Actions, commit `f5adf74` | success: «4 commits scanned, no leaks found» |
| CI sobre los commits de cierre | GitHub Actions | Se informa en el PR #1 y en el informe de cierre (posterior a esta acta) |
| gitleaks en local | — | NOT RUN: la descarga del binario está bloqueada en el entorno de trabajo |
| Pruebas en dispositivo Android | — | NOT RUN: corresponden a la fase siguiente |

## 4. Estado de seguridad

- **Secretos:**
  - gitleaks en CI sobre todo el historial: sin fugas.
  - Búsqueda manual por patrones en todo el historial (AWS, Google API, GitHub PAT, JWT, claves privadas, Slack): 0 coincidencias.
  - No hay ficheros `.env`, `.pem`, `.key`, `.jks`, `.keystore` ni de credenciales versionados.
- **`.env.example`:** solo nombres de variables, todos los valores vacíos. Se distingue explícitamente que `SUPABASE_SERVICE_ROLE_KEY` es solo para servidor.
- **`.gitignore`:** ignora `.env` y `.env.*` (excepto `.env.example`), claves y certificados, carpetas `secrets/` y `credentials/`, dependencias y salidas de build. En el cierre se añadieron las llaves de firma Android y los ficheros de credenciales de Firebase y Google (P-009).
- **Datos personales y ubicaciones:** no hay ninguno. La búsqueda de patrones de coordenadas no dio resultados.
- **GitHub Actions:**
  - El workflow declara `permissions: contents: read` y no usa secretos ni `pull_request_target`.
  - Las acciones (`actions/checkout@v4`, `pnpm/action-setup@v4`, `actions/setup-node@v4`) están fijadas por etiqueta mayor, no por SHA.
  - El binario de gitleaks se descarga sin verificar su checksum.
  - Ambos puntos son mejoras recomendadas (ver §7).
  - No pude leer la configuración de permisos de Actions del repositorio: el acceso del agente a esa ruta de la API está bloqueado.
- **Dependencias:** solo 6 de desarrollo, todas justificadas en P-003. Ninguna de runtime. Hay una versión mayor más reciente de TypeScript (7.x) que no se usa porque typescript-eslint todavía exige < 6.1.
- **Cloud:** no se ha creado ningún recurso. Ni Supabase, ni Firebase, ni Cloudflare, ni ningún servicio de pago.

## 5. Decisiones aceptadas

- D-001…D-015 (originales) sin cambios.
- P-001…P-009 aceptadas en la revisión de cierre a petición del propietario, con su motivo en `DECISIONS.md`. Ninguna rechazada ni pendiente.
- C-001…C-004 resueltas. C-002 queda condicionada a F-001.

## 6. Decisiones pendientes para fases futuras

Documentadas en `DECISIONS.md`, sin tomar ni implementar:
- **F-001:** React Native y Expo (prebuild con dev client, o RN CLI).
- **F-002:** integración nativa en Kotlin.
- **F-003:** ubicación en segundo plano.
- **F-004:** cola local persistente de SOS.
- **F-005:** backend de pruebas.
- **F-006:** criterios medibles de aceptación Android.

Siguen vigentes las «Decisiones pendientes de validación» originales de `DECISIONS.md`: roles, retención, umbrales de frescura, protocolo SOS, SMS/voz e iOS.

## 7. Limitaciones conocidas

1. **`main` no está protegida.** Es un repo privado en una cuenta personal con plan gratuito. La API responde «Upgrade to GitHub Pro or make this repository public to enable this feature» tanto para la protección de rama como para los rulesets.

   Configuración recomendada en cuanto el plan lo permita (GitHub Pro, o una organización con plan Team), en Settings → Branches o Rules:
   - Exigir PR para integrar en `main`.
   - Exigir que pasen los checks «Formato, lint, tipos y tests» y «Escaneo de secretos (gitleaks)».
   - Exigir que la rama esté actualizada antes de integrar.
   - Al menos 1 aprobación.
   - Bloquear force-push y borrado de `main`.
   - Aplicar también a administradores.
   - Activar «Automatically delete head branches».
   - Permitir solo squash merge.

   Hasta entonces, la protección es solo de proceso: AGENTS.md y CONTRIBUTING.md prohíben trabajar en `main`, y el propietario no integra sin revisión.
2. El repo está en una cuenta personal, no en una organización de JoaK Digital. Es transferible conservando el historial.
3. Las sesiones de Claude no pueden crear repositorios ni leer la configuración de Actions del repositorio. Algunas tareas de administración de GitHub las tiene que hacer el propietario.
4. gitleaks no se ejecuta en local; depende de la CI.
5. Las acciones de CI no están fijadas por SHA y el binario de gitleaks no se verifica con checksum. Es una mejora de endurecimiento recomendada para un PR posterior.
6. Los minutos de GitHub Actions en un repo privado salen de la cuota gratuita del plan.
7. La compatibilidad entre pnpm workspaces y React Native/Metro no está verificada (F-001).
8. Ninguna capacidad de producto está implementada ni validada. Esta fase no prueba nada sobre ubicación, SOS ni notificaciones.

## 8. Estado del PR

- **PR #1** `chore/foundation-setup` → `main`: https://github.com/JoaK-ve/cora-platform/pull/1
- Abierto, asignado a JoaK-ve y sin conflictos (`mergeable_state: clean` en la última comprobación).
- **No integrado.** Requiere la revisión del CTO y la autorización expresa del propietario.
- Todos los cambios de la fundación están en esa rama. `main` conserva únicamente la documentación base.

## 9. Confirmación

**Confirmo que no se ha iniciado la Fase 2** (prueba técnica Android, «Fase 1» del `ROADMAP.md`). En concreto:
- No se ha creado la aplicación móvil ni ningún proyecto nativo.
- No se ha creado ningún recurso cloud ni contratado ningún servicio.
- No se ha desplegado nada.
- No se han incorporado datos reales.
- No se ha cambiado la arquitectura de producto.

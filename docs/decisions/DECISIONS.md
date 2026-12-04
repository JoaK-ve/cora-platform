# CORA — Registro de decisiones técnicas y de producto

Las decisiones siguientes son el punto de partida aprobado para la fundación. Si una decisión necesita cambiar, registrar propuesta, motivo, impacto, alternativas y aprobación del CTO/propietario.

| ID | Decisión | Estado | Motivo |
|---|---|---|---|
| D-001 | CORA es nombre provisional | Aprobada | Permite avanzar sin cerrar marca legal |
| D-002 | Producto inicial CORA Familia | Aprobada | Enfoque familiar para validar necesidad |
| D-003 | MVP con cinco pilares | Aprobada | Evitar sobrealcance |
| D-004 | Android primero | Aprobada | Validación rápida con piloto Android |
| D-005 | React Native + TypeScript | Provisional aprobada | Base multiplataforma |
| D-006 | Kotlin para capacidades Android críticas | Aprobada | Control de APIs y servicios nativos |
| D-007 | Supabase/PostgreSQL como fuente de verdad | Aprobada | Backend relacional y RLS |
| D-008 | PostGIS para datos geográficos | Aprobada | Consultas geoespaciales |
| D-009 | FCM para push | Aprobada | Canal de notificación |
| D-010 | Cloudflare como infraestructura auxiliar | Provisional aprobada | DNS, WAF/CDN y edge cuando haga falta |
| D-011 | Repositorio privado independiente | Aprobada | Separación de otros productos |
| D-012 | GitHub como fuente de verdad | Aprobada | Trazabilidad y colaboración |
| D-013 | Claude implementa; CTO dirige y revisa | Aprobada | Separación de responsabilidades |
| D-014 | No usar datos reales en desarrollo | Aprobada | Minimización de riesgo |
| D-015 | No desplegar ni contratar servicios sin aprobación | Aprobada | Control de costes y recursos |

## Decisiones pendientes de validación
- Versión exacta de React Native y estrategia de navegación.
- Librería/implementación de ubicación Android.
- Estrategia de cola local y almacenamiento seguro.
- Umbrales de frescura de ubicación.
- Protocolo SOS y tiempos de reintento.
- Modelo detallado de roles y consentimiento.
- Retención exacta de ubicaciones y eventos.
- Proveedor de SMS/voz, si se incorpora posteriormente.
- Requisitos y arquitectura iOS.

No convertir una decisión pendiente en decisión definitiva por conveniencia del agente.

## Propuestas de la fundación (P-001 … P-009)

Añadidas por el ingeniero de implementación durante la Fase 1. Clasificadas en la revisión de cierre del 2026-12-04 **a petición del propietario**. El CTO puede revisar cualquiera; si cambia una clasificación, se registra en el historial de cambios de abajo. Ninguna modifica las decisiones D-001 … D-015.

| ID | Propuesta | Clasificación | Motivo |
|---|---|---|---|
| P-001 | Repositorio en la cuenta personal `JoaK-ve` | **Aceptada** | Elegida por el propietario el 2026-12-04: no existe organización de JoaK Digital en GitHub. Limitación: sin protección de rama en el plan actual (ver `PHASE_1_CLOSURE.md`). Transferible a una organización conservando el historial. |
| P-002 | Monorepo pnpm workspaces, Node 22 LTS | **Aceptada** para la fundación | Instalación reproducible con lockfile, verificada en CI y en un clon limpio. La compatibilidad de pnpm con React Native/Metro se revisará en F-001. |
| P-003 | TypeScript estricto, ESLint (typescript-eslint strict, `no-console`), Prettier, Vitest | **Aceptada** | Mínimo necesario para cumplir AGENTS.md (lint, typecheck, tests). Solo dependencias de desarrollo; `pnpm audit` sin vulnerabilidades. |
| P-004 | gitleaks en CI sobre todo el historial | **Aceptada** | Cumple SECURITY.md §6. Funcionando: «no leaks found» en el PR #1. Mejora pendiente: verificar el checksum del binario (ver limitaciones). |
| P-005 | Marca en `packages/shared/src/brand.ts` | **Aceptada** | Cumple D-001 sin dependencias ni infraestructura. |
| P-006 | `SECURITY.md` raíz que remite a `docs/security/SECURITY.md` | **Aceptada** | Lo pide el encargo y evita duplicar la política. Resuelve C-003. |
| P-007 | Prettier no formatea `*.md` | **Aceptada** | Conserva la documentación oficial tal como se entregó. |
| P-008 | Carpetas reservadas solo con README | **Aceptada** | ARCHITECTURE §11 pide no crear carpetas vacías innecesarias; inicializar la app o Supabase adelantaría decisiones pendientes (F-001, F-005). |
| P-009 | Ignorar en Git llaves de firma Android y ficheros de credenciales (`*.jks`, `*.keystore`, `keystore.properties`, `google-services.json`, `GoogleService-Info.plist`, `service-account*.json`) | **Aceptada** | Medida preventiva antes de que exista proyecto nativo; no cambia arquitectura. |

No se ha rechazado ninguna propuesta. Ninguna queda pendiente.

## Contradicciones (C-001 … C-004): resolución

| ID | Contradicción | Resolución | Estado |
|---|---|---|---|
| C-001 | El encargo llama «Fase 1» a la fundación y «Fase 2» a la prueba Android; `ROADMAP.md` las llama «Fase 0» y «Fase 1» | Se **mantiene la numeración de `ROADMAP.md`** como canónica de la documentación (no se renumera). `ROADMAP.md` incluye ahora una tabla de equivalencias: Fase 1 del encargo = Fase 0 (Fundación); Fase 2 del encargo = Fase 1 (Prueba técnica Android). El acta se llama `PHASE_1_CLOSURE.md` por petición expresa del propietario. | Resuelta |
| C-002 | `.env.example` usa `EXPO_PUBLIC_`, que presupone Expo, pero el uso de Expo está pendiente | Se **mantiene `.env.example` sin cambios**: los nombres son marcadores sin valores. Queda vinculado a F-001: si se decide no usar Expo, se renombrarán las variables en el mismo PR que tome la decisión. | Resuelta (condicionada a F-001) |
| C-003 | El encargo pide `SECURITY.md` en la raíz; la estructura de `ARCHITECTURE.md` no lo incluía | `SECURITY.md` raíz breve (P-006) y añadido al árbol de `ARCHITECTURE.md` §11 con una nota. | Resuelta |
| C-004 | El orden de lectura de `AGENTS.md` omitía `DATABASE.md`, `TESTING.md` y `ROADMAP.md` | Añadido como punto 7 del orden de lectura, con nota de origen. | Resuelta |

## Decisiones para la siguiente fase (F-001 … F-006)

Pendientes. **No se han tomado ni implementado.** Deben decidirse (CTO, con aprobación del propietario) antes de empezar la prueba técnica Android (Fase 1 del `ROADMAP.md`). Amplían las «Decisiones pendientes de validación» de arriba sin sustituirlas.

| ID | Decisión | Qué hay que decidir | Recomendación del implementador (no vinculante) |
|---|---|---|---|
| F-001 | React Native y Expo | Versión de RN; Expo con prebuild + dev client, o RN CLI; compatibilidad con pnpm workspaces | Expo prebuild + dev client o RN CLI: ambos dan acceso al proyecto Android nativo, imprescindible para F-002/F-003. Expo Go no sirve. |
| F-002 | Integración nativa Kotlin | Cómo se expone el módulo Kotlin a JS (Turbo Module / Expo Module), qué vive en nativo y qué en JS | La captura de ubicación, el Foreground Service y la cola SOS en nativo; JS solo para UI y orquestación. |
| F-003 | Ubicación en segundo plano | API (Fused Location Provider), tipo de Foreground Service (`location`), intervalo/precisión, flujo de permisos `ACCESS_BACKGROUND_LOCATION`, política de Google Play | Decidir intervalos a probar y revisar la política de Play sobre ubicación en segundo plano antes de escribir código. |
| F-004 | Cola local persistente de SOS | Almacenamiento (Room/SQLite nativo u otro), cifrado, supervivencia a muerte del proceso y reinicio, reintentos con backoff, `idempotency_key` generada en el dispositivo | Cola en nativo para que sobreviva aunque el sistema mate el proceso JS. |
| F-005 | Backend de pruebas | Supabase local (Docker, sin coste) o proyecto Supabase gratuito; endpoint idempotente con confirmación de recepción; borrado al terminar | Supabase local: sin coste, sin datos fuera del entorno de pruebas. Un proyecto cloud requiere aprobación (D-015). |
| F-006 | Criterios medibles de aceptación Android | Umbrales numéricos para AT-01…AT-12: huecos tolerables con pantalla apagada, consumo máximo de batería por hora, tiempo máximo hasta recepción tras recuperar red, cero duplicados, dispositivos mínimos | Fijar los números antes de ejecutar las pruebas, para que el resultado no se ajuste a posteriori. |

## Historial de cambios de documentación oficial

| Fecha | Documento | Cambio | Motivo |
|---|---|---|---|
| 2026-12-04 | README.md | Añadidas «Desarrollo local» y nota de estado | Encargo Fase 1 (instalación local) y coherencia tras crear el repo |
| 2026-12-04 | AGENTS.md | Añadidas «Comandos del repositorio» y punto 7 del orden de lectura | Encargo Fase 1; C-004 |
| 2026-12-04 | ARCHITECTURE.md | `SECURITY.md` añadido al árbol §11 | C-003 |
| 2026-12-04 | DECISIONS.md | Secciones P, C, F y este historial | Encargo Fase 1 y revisión de cierre |
| 2026-12-04 | ROADMAP.md | Estado de la Fase 0 y tabla de equivalencias | Cierre de la fundación; C-001 |
| 2026-12-04 | .gitignore | Llaves de firma y credenciales | P-009 |

Las decisiones D-001 … D-015 no han cambiado.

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
| D-016 | Permisos familiares individualizados y consentimiento de la persona protegida | **Aprobada por el propietario (2026-12-05)** | La pertenencia a la familia no concede acceso a ubicación; el administrador gestiona accesos individuales, pero no sustituye el consentimiento ni controla la privacidad de la persona protegida |

## Decisiones pendientes de validación

- Versión exacta de React Native y estrategia de navegación.
- Librería/implementación de ubicación Android.
- Estrategia de cola local y almacenamiento seguro.
- Umbrales de frescura de ubicación.
- Protocolo SOS y tiempos de reintento.
- Permisos no relacionados con ubicación y detalle de capacidades por rol.
- Política de datos históricos tras revocación.
- Retención exacta de ubicaciones y eventos/auditoría.
- Proveedor de SMS/voz, si se incorpora posteriormente.
- Requisitos y arquitectura iOS.

No convertir una decisión pendiente en decisión definitiva por conveniencia del agente.

## Propuestas de la fundación (P-001 … P-009)

Añadidas por el ingeniero de implementación durante la Fase 1. Clasificadas en la revisión de cierre del 2026-12-04 a petición del propietario. El CTO puede revisar cualquiera; si cambia una clasificación, se registra en el historial de cambios de abajo. Ninguna modifica las decisiones D-001 … D-015.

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
| P-009 | Ignorar en Git llaves de firma Android y ficheros de credenciales | **Aceptada** | Medida preventiva antes de que exista proyecto nativo; no cambia arquitectura. |

No se ha rechazado ninguna propuesta. Ninguna queda pendiente.

## Contradicciones (C-001 … C-004): resolución

| ID | Contradicción | Resolución | Estado |
|---|---|---|---|
| C-001 | El encargo llama «Fase 1» a la fundación y «Fase 2» a la prueba Android; `ROADMAP.md` las llama «Fase 0» y «Fase 1» | Se mantiene la numeración de `ROADMAP.md` como canónica. La tabla de equivalencias está en `ROADMAP.md`. | Resuelta |
| C-002 | `.env.example` usa `EXPO_PUBLIC_`, que presupone Expo, pero el uso de Expo está pendiente | Se mantiene `.env.example` sin cambios: los nombres son marcadores sin valores. Queda vinculado a F-001. | Resuelta (condicionada a F-001) |
| C-003 | El encargo pide `SECURITY.md` en la raíz; la estructura de `ARCHITECTURE.md` no lo incluía | `SECURITY.md` raíz breve y añadido al árbol de ARCHITECTURE §11. | Resuelta |
| C-004 | El orden de lectura de `AGENTS.md` omitía `DATABASE.md`, `TESTING.md` y `ROADMAP.md` | Añadido como punto 7 del orden de lectura. | Resuelta |

## Decisiones para la siguiente fase (F-001 … F-006)

Pendientes. **No se han tomado ni implementado.** Deben decidirse (CTO, con aprobación del propietario) antes de empezar la prueba técnica Android (Fase 1 del `ROADMAP.md`).

| ID | Decisión | Qué hay que decidir | Recomendación del implementador (no vinculante) |
|---|---|---|---|
| F-001 | React Native y Expo | Versión de RN; Expo con prebuild + dev client, o RN CLI; compatibilidad con pnpm workspaces | Expo prebuild + dev client o RN CLI; ambos dan acceso al proyecto Android nativo. Expo Go no sirve. |
| F-002 | Integración nativa Kotlin | Cómo se expone el módulo Kotlin a JS (Turbo Module / Expo Module), qué vive en nativo y qué en JS | Captura de ubicación, Foreground Service y cola SOS en nativo; JS para UI y orquestación. |
| F-003 | Ubicación en segundo plano | API, tipo de Foreground Service, intervalo/precisión, permisos y política de Google Play | Decidir intervalos a probar y revisar política de Play antes de escribir código. |
| F-004 | Cola local persistente de SOS | Almacenamiento, cifrado, supervivencia a muerte del proceso/reinicio, reintentos e idempotencia | Cola nativa para sobrevivir aunque el sistema mate el proceso JS. |
| F-005 | Backend de pruebas | Supabase local o proyecto gratuito; endpoint idempotente; borrado al terminar | Supabase local evita enviar datos fuera del entorno de pruebas. Un proyecto cloud requiere aprobación (D-015). |
| F-006 | Criterios medibles de aceptación Android | Umbrales numéricos para AT-01…AT-12 | Fijar números antes de ejecutar las pruebas. |

## Historial de cambios de documentación oficial

| Fecha | Documento | Cambio | Motivo |
|---|---|---|---|
| 2026-12-04 | README.md | Añadidas «Desarrollo local» y nota de estado | Encargo Fase 1 |
| 2026-12-04 | AGENTS.md | Añadidas «Comandos del repositorio» y punto 7 del orden de lectura | Encargo Fase 1; C-004 |
| 2026-12-04 | ARCHITECTURE.md | `SECURITY.md` añadido al árbol §11 | C-003 |
| 2026-12-04 | DECISIONS.md | Secciones P, C, F e historial | Encargo Fase 1 y revisión de cierre |
| 2026-12-04 | ROADMAP.md | Estado de la Fase 0 y tabla de equivalencias | Cierre de la fundación; C-001 |
| 2026-12-04 | .gitignore | Llaves de firma y credenciales | P-009 |
| 2026-12-05 | README.md | Estado actualizado y enlace a permisos familiares | Cierre de fundación y D-016 |
| 2026-12-05 | ROADMAP.md | Fase 0 marcada cerrada; Fase 1 Android explícitamente no iniciada | Revisión CTO e integración PR #1 |
| 2026-12-05 | PHASE_1_CLOSURE.md | Registro de revisión CTO, integración y CI posterior al merge | Cierre verificable de fundación |
| 2026-12-05 | PRODUCT.md | Reglas de permisos y consentimiento enlazadas | D-016 |
| 2026-12-05 | FAMILY_PERMISSIONS.md | Nueva especificación funcional de permisos individuales, consentimiento y revocación | D-016 |

Las decisiones D-001 … D-015 no han cambiado.

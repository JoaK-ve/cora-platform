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

## Propuestas pendientes de aprobación (Fase de fundación)

Añadidas por el ingeniero de implementación. No son decisiones aprobadas hasta que el CTO/propietario las confirme.

| ID | Propuesta | Estado | Motivo | Alternativas |
|---|---|---|---|---|
| P-001 | Repositorio en la cuenta personal `JoaK-ve` (no en organización) | Elegida por el propietario; pendiente de revisión del CTO | No existe organización de JoaK Digital en GitHub a fecha 2026-12-04 | Crear organización y transferir el repo (conserva historial) |
| P-002 | Monorepo con pnpm workspaces, Node 22 LTS | Propuesta | Una sola fuente de verdad, paquetes compartidos sin publicar, instalación reproducible con lockfile | npm/yarn workspaces; repos separados |
| P-003 | Herramientas de calidad: TypeScript estricto, ESLint (typescript-eslint strict, `no-console`), Prettier, Vitest | Propuesta | Mínimo necesario para lint, typecheck y tests; `no-console` reduce el riesgo de registrar datos sensibles | Jest; Biome en lugar de ESLint+Prettier |
| P-004 | Escaneo de secretos con gitleaks en CI sobre todo el historial | Propuesta | Exigido por SECURITY.md §6 | GitHub secret scanning (depende del plan para repos privados) |
| P-005 | Marca centralizada en `packages/shared/src/brand.ts` | Propuesta | Cumple D-001: renombrar sin tocar lógica de negocio | Variables de entorno; fichero JSON de configuración |
| P-006 | `SECURITY.md` raíz breve que remite a `docs/security/SECURITY.md` | Propuesta | El encargo lo pide en la raíz; evita duplicar la política | Mover la política completa a la raíz |
| P-007 | Prettier no formatea `*.md` | Propuesta | Conservar la documentación oficial exactamente como se entregó | Formatear también Markdown |
| P-008 | Carpetas reservadas solo con README (sin inicializar app ni Supabase) | Propuesta | ARCHITECTURE §11 pide no crear carpetas vacías innecesarias, y la versión de RN y la forma del backend están pendientes | Inicializar ya la app RN y `supabase init` |

## Contradicciones detectadas pendientes de resolución

- **C-001 Numeración de fases.** El encargo llama "Fase 1" a la fundación y "Fase 2" a la prueba Android; `ROADMAP.md` las llama "Fase 0" y "Fase 1". Propuesta: alinear la numeración en uno de los dos.
- **C-002 Expo implícito.** `.env.example` usa el prefijo `EXPO_PUBLIC_`, que presupone Expo, pero la versión de React Native y el uso de Expo figuran como decisión pendiente. Propuesta: decidirlo antes de la prueba Android y ajustar `.env.example` si no se usa Expo.
- **C-003 `SECURITY.md` raíz.** El encargo incluye `SECURITY.md` en la raíz; la estructura de `ARCHITECTURE.md` no. Resuelto provisionalmente con P-006.
- **C-004 Orden de lectura de `AGENTS.md`.** No incluye `DATABASE.md`, `TESTING.md` ni `ROADMAP.md`. Propuesta: añadirlos si el CTO lo considera oportuno.

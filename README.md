# CORA — Plataforma de cuidado y acompañamiento conectado

**Nombre provisional:** CORA  
**Empresa matriz:** JoaK Digital  
**Estado:** Fundación técnica cerrada; prueba técnica Android (Fase 1 del roadmap) en curso  
**Primera plataforma:** Android  
**Repositorio:** `cora-platform` (privado)

CORA busca ayudar a familias y personas de confianza a acompañar, localizar y atender a personas protegidas, especialmente ante situaciones de emergencia.

> CORA está en fase de definición y construcción. Ninguna capacidad descrita aquí debe considerarse implementada o validada hasta que exista código, pruebas reproducibles y validación en dispositivos reales.

## Documentos oficiales

- `docs/product/PRODUCT.md` — alcance del producto y MVP.
- `docs/product/FAMILY_PERMISSIONS.md` — permisos familiares y consentimiento.
- `docs/architecture/ARCHITECTURE.md` — arquitectura y decisiones técnicas.
- `docs/architecture/DATABASE.md` — modelo de datos inicial.
- `docs/security/SECURITY.md` — privacidad, seguridad y amenazas.
- `docs/roadmap/ROADMAP.md` — fases y criterios de salida.
- `docs/decisions/DECISIONS.md` — registro de decisiones.
- `docs/testing/TESTING.md` — estrategia de pruebas.
- `AGENTS.md` — reglas para agentes de programación.
- `CLAUDE.md` — inicio y cierre de sesión para Claude Code (complementa `AGENTS.md`).
- `docs/PROJECT_HANDOFF.md` — estado actual y próxima tarea para retomar el trabajo (no es fuente de verdad).
- `CONTRIBUTING.md` — flujo de trabajo.

## Principios no negociables

1. Seguridad y privacidad desde el diseño.
2. El MVP se mantiene pequeño.
3. No fingir capacidades no probadas.
4. La ubicación debe mostrar frescura y precisión.
5. Los eventos SOS deben tener estados verificables.
6. GitHub es la fuente de verdad del código y la documentación.
7. No introducir secretos ni datos reales en el repositorio.
8. La pertenencia a una familia no concede automáticamente acceso a la ubicación.
9. La persona protegida conserva control sobre su consentimiento de ubicación.

## Estado actual

La fundación técnica está integrada en `main` y la Fase 0 del roadmap está cerrada tras revisión CTO y autorización del propietario. El CI posterior a la integración pasó correctamente.

La especificación funcional de permisos familiares está aprobada como comportamiento de producto, pero **todavía no está implementada**.

**Fase 1 — Prueba técnica Android: en curso** desde la autorización del propietario del 2026-12-06, en la rama `feat/android-technical-spike` (PR #4, abierto y sin fusionar). Existe la app de diagnóstico «CORA Diagnóstico» en `apps/mobile`: una herramienta de prueba, no CORA Familia ni una app de emergencias. El 2026-12-07 se hizo una primera sesión física en un HONOR (PT-01, PT-04 y PT-11 PASS; PT-13 PASS en un escenario; PT-14 PASS con limitaciones). La transmisión de SOS al servidor sigue desactivada y bloqueada por A-08. No hay backend desplegado, servicios externos ni infraestructura cloud. Supabase local está preparado sin endpoint.

Estado detallado y próxima tarea: `docs/PROJECT_HANDOFF.md`.  
Plan y fichas: `docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md`, `docs/testing/ANDROID_TEST_CASES.md`, `docs/testing/ANDROID_PHYSICAL_TEST_SESSION_2026-12-07.md`.  
Cierre de la fundación: `docs/roadmap/PHASE_1_CLOSURE.md`.

## Desarrollo local

Requisitos: Node.js 22 LTS (ver `.nvmrc`) y pnpm 10 ( `corepack enable` lo instala según `packageManager`). La app de diagnóstico Android (Expo SDK 58) exige **Node.js 22.13 o superior** (A-12); `package.json` lo aplica (`>=22.13.0 <23`, C-008).

```bash
git clone https://github.com/JoaK-ve/cora-platform.git
cd cora-platform
corepack enable
pnpm install
pnpm check        # formato + lint + typecheck + tests
```

Comandos individuales: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm format`.

En Windows, si `corepack enable` falla por permisos, ejecútalo en una terminal con privilegios de administrador o instala pnpm con `npm install -g pnpm@10.28.0`.

Documentos técnicos de referencia: `SECURITY.md` (raíz), `docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md` (plan de la prueba técnica) y `docs/roadmap/PHASE_1_CLOSURE.md` (acta de cierre).

La prueba técnica Android está en curso en la rama `feat/android-technical-spike`: la app de diagnóstico vive en `apps/mobile` (ver su README para compilarla en local). El backend se limita a Supabase local preparado sin endpoint (A-08): ver `backend/supabase` e `infrastructure`.

Variables de entorno: copiar `.env.example` a `.env` solo cuando exista un servicio que las use; `.env` está ignorado por Git y nunca se versiona.

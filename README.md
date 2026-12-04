# CORA — Plataforma de cuidado y acompañamiento conectado

**Nombre provisional:** CORA  
**Empresa matriz:** JoaK Digital  
**Estado:** Fundación / pre-MVP  
**Primera plataforma:** Android  
**Repositorio previsto:** `cora-platform` (privado)

CORA busca ayudar a familias y personas de confianza a acompañar, localizar y atender a personas protegidas, especialmente ante situaciones de emergencia.

> CORA está en fase de definición y construcción. Ninguna capacidad descrita aquí debe considerarse implementada o validada hasta que exista código, pruebas reproducibles y validación en dispositivos reales.

## Documentos oficiales

- `docs/product/PRODUCT.md` — alcance del producto y MVP.
- `docs/architecture/ARCHITECTURE.md` — arquitectura y decisiones técnicas.
- `docs/architecture/DATABASE.md` — modelo de datos inicial.
- `docs/security/SECURITY.md` — privacidad, seguridad y amenazas.
- `docs/roadmap/ROADMAP.md` — fases y criterios de salida.
- `docs/decisions/DECISIONS.md` — registro de decisiones.
- `docs/testing/TESTING.md` — estrategia de pruebas.
- `AGENTS.md` — reglas para agentes de programación.
- `CONTRIBUTING.md` — flujo de trabajo.

## Principios no negociables

1. Seguridad y privacidad desde el diseño.
2. El MVP se mantiene pequeño.
3. No fingir capacidades no probadas.
4. La ubicación debe mostrar frescura y precisión.
5. Los eventos SOS deben tener estados verificables.
6. GitHub es la fuente de verdad del código y la documentación.
7. No introducir secretos ni datos reales en el repositorio.

## Estado actual

La documentación define la intención y la arquitectura provisional. No implica que el repositorio, backend, aplicación, servicios externos o infraestructura estén creados.

> **Actualización (cierre de la Fase 1, 2026-12-04):** el repositorio privado `JoaK-ve/cora-platform` y la fundación técnica (estructura, herramientas de calidad y CI) existen. La aplicación móvil, el backend, los servicios externos y la infraestructura **siguen sin crearse**. Detalle en `docs/roadmap/PHASE_1_CLOSURE.md`.

## Desarrollo local

> Sección añadida en la fundación técnica. El resto del documento es la versión oficial.

Requisitos: Node.js 22 LTS (ver `.nvmrc`) y pnpm 10 (`corepack enable` lo instala según `packageManager`).

```bash
git clone https://github.com/JoaK-ve/cora-platform.git
cd cora-platform
corepack enable
pnpm install
pnpm check        # formato + lint + typecheck + tests
```

Comandos individuales: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm format`.

En Windows, si `corepack enable` falla por permisos, ejecútalo en una terminal con privilegios de administrador o instala pnpm con `npm install -g pnpm@10.28.0`.

Documentos añadidos en la fundación: `SECURITY.md` (raíz), `docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md` (propuesta) y `docs/roadmap/PHASE_1_CLOSURE.md` (acta de cierre).

Todavía no hay app móvil ni backend que ejecutar: ver los README de `apps/mobile`,
`backend/supabase` e `infrastructure`. La siguiente fase está definida en
`docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md` (pendiente de aprobación).

Variables de entorno: copiar `.env.example` a `.env` solo cuando exista un servicio que las
use; `.env` está ignorado por Git y nunca se versiona.

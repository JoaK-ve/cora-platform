# CORA — Plataforma de cuidado y acompañamiento conectado

**Nombre provisional:** CORA  
**Empresa matriz:** JoaK Digital  
**Estado:** Fundación técnica cerrada; definición funcional del MVP en curso  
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
- `docs/release/NUBE.md` — producción en la nube: despliegue, secretos e instalación de los APK.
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
8. La pertenencia a una familia no concede automáticamente acceso a la ubicación.
9. La persona protegida conserva control sobre su consentimiento de ubicación.

## Estado actual

**2026-12-09 — MVP en la nube.** Backend en Supabase Cloud. CORA Protegido envía su ubicación
real (también en segundo plano) y CORA Familia la ve en un mapa con el recorrido de las últimas
24 h y recibe avisos push del SOS. Los APK se instalan desde un enlace. Despliegue, secretos e
instalación: [`docs/release/NUBE.md`](docs/release/NUBE.md). Decisiones: D-001…D-007 en
`docs/decisions/DECISIONS.md`.

La fundación técnica está integrada en `main` y la Fase 0 del roadmap está cerrada tras revisión CTO y autorización del propietario. El CI posterior a la integración pasó correctamente.

La especificación funcional de permisos familiares está aprobada como comportamiento de producto, pero **todavía no está implementada**. La aplicación móvil, el backend, los servicios externos y la infraestructura siguen sin crearse. La prueba técnica Android no ha comenzado.

Detalle del cierre: `docs/roadmap/PHASE_1_CLOSURE.md`.  
Siguiente etapa propuesta, aún no iniciada: `docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md`.

## Desarrollo local

Requisitos: Node.js 22 LTS (ver `.nvmrc`) y pnpm 10 ( `corepack enable` lo instala según `packageManager`). Para la futura app móvil (Expo SDK 58) hará falta **Node.js 22.13 o superior** (A-12); `package.json` todavía admite 22.12 y se ajustará en una tarea autorizada (C-008).

```bash
git clone https://github.com/JoaK-ve/cora-platform.git
cd cora-platform
corepack enable
pnpm install
pnpm check        # formato + lint + typecheck + tests
```

Comandos individuales: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm format`.

En Windows, si `corepack enable` falla por permisos, ejecútalo en una terminal con privilegios de administrador o instala pnpm con `npm install -g pnpm@10.28.0`.

Documentos técnicos de referencia: `SECURITY.md` (raíz), `docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md` (plan propuesto) y `docs/roadmap/PHASE_1_CLOSURE.md` (acta de cierre).

Todavía no hay app móvil ni backend que ejecutar: ver los README de `apps/mobile`, `backend/supabase` e `infrastructure`.

Variables de entorno: copiar `.env.example` a `.env` solo cuando exista un servicio que las use; `.env` está ignorado por Git y nunca se versiona.

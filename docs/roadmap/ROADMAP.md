# CORA — Hoja de ruta

## Principio
Construir una base definitiva y pequeña. Validar primero los riesgos técnicos críticos. No desarrollar funciones futuras por anticipado.

## Equivalencia de numeración
Esta hoja de ruta mantiene su numeración. El encargo de desarrollo usa otra:

| Encargo de desarrollo | Esta hoja de ruta |
|---|---|
| Fase 1 — Fundación técnica | Fase 0 — Fundación |
| Fase 2 — Prueba técnica Android | Fase 1 — Prueba técnica Android |

## Fase 0 — Fundación

Entregables:
- Repositorio privado.
- Documentación maestra.
- AGENTS.md.
- Estructura mínima.
- CI básica.
- Convenciones Git.
- Sin secretos.
- Sin recursos cloud de pago.

Criterio de salida:
- CTO revisa estructura y documentos.
- CI básica funciona.
- No hay secretos.
- Alcance y arquitectura están reflejados.
- Propietario autoriza integrar el PR de fundación.

<badge>**CERRADA**</badge> Revisión CTO completada y PR #1 integrado en `main`. El CI posterior al merge pasó correctamente. Acta: `docs/roadmap/PHASE_1_CLOSURE.md`.

| Entregable / criterio | Estado |
|---|---|
| Repositorio privado | Hecho (`JoaK-ve/cora-platform`) |
| Documentación maestra | Hecho |
| AGENTS.md | Hecho |
| Estructura mínima | Hecho |
| CI básica | Hecho; CI posterior al merge correcta |
| Convenciones Git | Hecho (CONTRIBUTING, plantilla de PR). Protección de `main` no disponible en el plan actual |
| Sin secretos | Comprobado (gitleaks en CI y revisión manual) |
| Sin recursos cloud de pago | Comprobado: ningún recurso cloud creado |
| Revisión CTO de estructura y documentos | Completada |
| Alcance y arquitectura reflejados | Hecho; contradicciones resueltas en `DECISIONS.md` |
| Integración autorizada por el propietario | PR #1 integrado mediante Squash and Merge |

La fundación técnica queda cerrada. Esto no valida ninguna capacidad de producto ni autoriza iniciar fases posteriores. La Fase 1 — Prueba técnica Android sigue pendiente de decisiones y autorización específica. *(Texto del cierre de la fundación; la Fase 1 se autorizó el 2026-12-06, ver abajo.)*

## Fase 1 — Prueba técnica Android

**Estado: EN CURSO.** El propietario autorizó la ejecución el 2026-12-06, en la rama `feat/android-technical-spike` (PR #4, sin fusionar). Primera sesión física el 2026-12-07: `docs/testing/ANDROID_PHYSICAL_TEST_SESSION_2026-12-07.md`. La transmisión al servidor sigue bloqueada por A-08. *(Estado anterior, 2026-12-05: «NO INICIADA», pendiente de autorización específica.)*

F-001…F-006 fueron aprobadas por el propietario el 2026-12-05, junto con A-04 (sin coordenadas reales persistidas), A-05 (solo permiso «mientras se usa»), A-14 (participantes) y A-17 (SOS pendientes antiguos, solo en pruebas). El CTO aprobó A-01, A-02, A-03, A-06, A-07, A-08 (diseño, con revisión de seguridad pendiente), A-09, A-11, A-12, A-16 y A-18. El 2026-12-06 el propietario aprobó A-10 (USB/ADB) y confirmó A-13 (dos HONOR), y el CTO aprobó A-15 (umbrales). Sigue pendiente la revisión de seguridad de A-08 antes de cualquier endpoint o transmisión. Ver `docs/decisions/DECISIONS.md` y `docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md`.

Objetivo: demostrar viabilidad técnica antes de construir el producto completo.

Pruebas:
- Captura de ubicación con app en primer plano.
- Ubicación con pantalla apagada.
- Foreground Service y su notificación (visibilidad no garantizada; la interfaz muestra el estado real del servicio).
- Permisos en modo A («mientras se usa»): concedidos, denegados y revocados.
- Optimización de batería.
- Diferentes fabricantes Android.
- Pérdida y recuperación de red.
- Persistencia local de evento SOS.
- Envío idempotente y confirmación de backend de prueba (Supabase local en Docker).
- Reinicio del dispositivo (qué se reanuda solo y qué requiere reabrir la app).

Entregable: informe técnico con dispositivos, versiones Android, resultados, latencias y consumo observados, limitaciones y decisiones. Los resultados se expresan como mediciones, no como garantías.

Criterio de salida: no basta con que funcione en emulador. Debe validarse en dispositivos físicos.

## Fase 2 — Backend mínimo seguro
- Proyecto Supabase independiente.
- Esquema revisado.
- RLS y pruebas de aislamiento.
- Autenticación.
- Workspaces y miembros.
- Personas protegidas y dispositivos.
- Ubicaciones.
- Eventos SOS y auditoría.
- Entorno de desarrollo/staging.

No crear producción ni introducir datos reales hasta revisión.

## Fase 3 — MVP Android
- Experiencia persona protegida.
- Experiencia familiar.
- Localización y frescura.
- SOS.
- Estado de conexión.
- Gestión básica familiar.
- Estoy bien.
- Notificaciones push con estados honestos.

## Fase 4 — Piloto familiar
Cuatro participantes Android. Simulacros controlados y consentimiento claro.

Pruebas:
- Día normal de uso.
- Pantalla apagada.
- Cobertura débil.
- Sin Internet.
- Reinicio.
- Permisos revocados.
- Batería baja.
- Falsa alarma/cancelación.
- Recepción y asunción de SOS.

No usar emergencias reales para validar el sistema.

## Fase 5 — Correcciones y preparación comercial
- Corregir fallos.
- Revisar seguridad y privacidad.
- Revisión legal.
- Contratos y política de privacidad.
- Observabilidad y soporte.
- Decisión sobre iOS y ampliación.

## Fuera de roadmap MVP
Caídas automáticas, wearables, residencias, IA, informes avanzados y facturación quedan aparcados hasta que el piloto demuestre valor y fiabilidad.

# CORA — Hoja de ruta

## Principio
Construir una base definitiva y pequeña. Validar primero los riesgos técnicos críticos. No desarrollar funciones futuras por anticipado.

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

## Fase 1 — Prueba técnica Android
Objetivo: demostrar viabilidad técnica antes de construir el producto completo.

Pruebas:
- Captura de ubicación con app en primer plano.
- Ubicación con pantalla apagada.
- Foreground Service y notificación persistente.
- Permisos concedidos, denegados y revocados.
- Optimización de batería.
- Diferentes fabricantes Android.
- Pérdida y recuperación de red.
- Persistencia local de evento SOS.
- Envío idempotente y confirmación de backend de prueba.
- Reinicio del dispositivo.

Entregable: informe técnico con dispositivos, versiones Android, resultados, consumo observado, limitaciones y decisiones.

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

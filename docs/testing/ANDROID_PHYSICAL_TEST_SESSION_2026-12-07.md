# CORA — Acta de primera sesión de pruebas físicas Android

**Fecha:** 2026-12-07  
**App:** CORA Diagnóstico 0.1.0, APK release instalada localmente.  
**Dispositivo:** HONOR-2 — HONOR RMO-NX1, Android 13 (API 33), MagicOS 7.1, compilación 7.1.0.340 (C430E15R2P1).  
**Participante:** Tester 1, adulto del equipo. Consentimiento explícito para captura temporal de ubicación real durante PT-04.  
**Alcance:** prueba técnica local. No es CORA Familia ni una aplicación de emergencias.

## Resumen

Primera sesión física completada en HONOR-2:

- PT-01 — permisos modo A: **PASS**.
- PT-04 — captura de ubicación en primer plano: **PASS**, 69/72 muestras (96 %).
- PT-11 — SOS sin conexión: **PASS**, 10 eventos locales pendientes (5 normales y 5 con ubicación ficticia).
- PT-13 — persistencia tras forzar detención: **PASS para el escenario ejecutado**.
- PT-14 — persistencia tras reinicio: **PASS con limitaciones**; los 10 eventos persistieron y el tester confirmó que el servicio no se reanudó automáticamente.

No se ejecutaron ni se dan por superadas las demás pruebas PT. La transmisión al servidor permaneció desactivada por A-08. No se envió ninguna alerta a familiares ni a terceros.

## Configuración y privacidad

- Instalación confirmada por ADB; la app abrió y mostró «CORA · PRUEBA TÉCNICA».
- Ubicación precisa concedida mientras se usa; notificaciones concedidas.
- Ubicación en segundo plano: «No se solicita (A-05)».
- Exención manual de batería (A-06): la app indicó «Sí».
- En PT-04 el participante autorizó captura temporal de ubicación real durante 10 minutos; la sesión registrada duró 12 min 05 s y se detuvo manualmente.
- PT-11 se realizó en modo avión. La app indicó transmisión desactivada.
- Las evidencias visuales recibidas no muestran coordenadas reales. Los puntos de prueba aparecieron etiquetados como simulados/ficticios.
- No se inspeccionó directamente la base de datos del dispositivo ni se hizo auditoría forense. La comprobación de almacenamiento real queda pendiente en PT-16.

## Resultados

### PT-01 — Permisos de modo A · PASS

Pantalla de diagnóstico:
- HONOR RMO-NX1; Android 13 (API 33); app 0.1.0.
- Ubicación precisa «mientras se usa»: concedida.
- Notificaciones: concedidas.
- Ubicación en segundo plano: «No se solicita (A-05)».
- Exención manual de batería: «Sí».

No se solicitó «Permitir todo el tiempo». El servicio de captura permaneció detenido durante la revisión de permisos.

### PT-04 — Captura GPS en primer plano · PASS

- Intervalo: 10 s.
- Duración: 12 min 05 s.
- Capturas: 69/72 esperadas.
- Porcentaje: 96 %, superior al umbral experimental A-15 de ≥90 %.
- Huecos: 0 según contador de la app.
- Separación máxima: 19 s.
- Detenida por el usuario.

Prueba con la app visible. No valida todavía captura prolongada con pantalla apagada ni en segundo plano.

### PT-11 — SOS sin conexión · PASS

- Modo avión activado.
- Cinco SOS normales y cinco SOS con ubicación simulada.
- Total mostrado: 10 eventos guardados, 10 PENDIENTE.
- Eventos antiguos (>24 h): 0.
- Intentos de envío observados: 0.
- Puntos simulados etiquetados como «SIMULADA» y «ficticio».
- La interfaz indicó «Envío al servidor DESACTIVADO» y que nadie recibiría avisos.

Valida creación y persistencia local sin conexión; no valida sincronización ni entrega remota.

### PT-13 — Cierre forzado · PASS para el escenario ejecutado

El tester confirmó que utilizó Ajustes de Android → Aplicaciones → CORA Diagnóstico → Forzar detención, reabrió la app y actualizó la cola. La pantalla mostró 10 eventos guardados, 10 PENDIENTE y 0 antiguos.

No se ejecutaron las variantes de cerrar desde Recientes ni `adb shell am kill`. La transmisión al recuperar la red sigue bloqueada por A-08.

### PT-14 — Reinicio · PASS con limitaciones

Después de reiniciar HONOR-2 y abrir CORA:
- Los 10 eventos seguían guardados y PENDIENTE.
- Eventos antiguos: 0.
- El tester confirmó que el servicio de captura estaba detenido y no se había reanudado automáticamente.

Limitaciones: no se registró visualmente el contador de arranques ni se adjuntó una captura específica del panel de estado tras reinicio. La ficha original proponía reiniciar con captura activa y 3 SOS; en esta ejecución la captura GPS ya estaba detenida y había 10 SOS pendientes. Por tanto, se valida la persistencia de eventos, pero no se reprodujo exactamente esa precondición.

## Transmisión y seguridad

Durante toda la sesión:
- `TransmissionGate` permaneció desactivado según la interfaz.
- No se configuró endpoint ni cliente de red.
- No se conectó con Supabase ni otro backend.
- Los SOS permanecieron locales como pendientes.
- No hubo acuse de servidor ni entrega a familiares.

A-08 sigue bloqueando la implementación o habilitación de transmisión. No se debe inferir que el flujo extremo a extremo está probado.

## Matriz de estado

| Caso | Estado |
|---|---|
| PT-01 | PASS |
| PT-02 | NOT RUN |
| PT-03 | NOT RUN |
| PT-04 | PASS — 96 % |
| PT-05 | NOT RUN |
| PT-06 | NOT RUN |
| PT-07 | NOT RUN |
| PT-08 | NOT RUN |
| PT-09 | BLOCKED (A-08; transmisión) |
| PT-10 | BLOCKED (A-08) |
| PT-11 | PASS — 10/10 |
| PT-12 | BLOCKED (A-08; extremo a extremo) |
| PT-13 | PASS — escenario Forzar detención; variantes restantes NOT RUN |
| PT-14 | PASS con limitaciones |
| PT-15 | BLOCKED (A-08) |
| PT-16 | NOT RUN — inspección de almacenamiento pendiente |

## Próximos pasos

1. PT-02 y PT-03: permisos denegados, aproximados y revocación.
2. PT-05, PT-06 y PT-07: app minimizada, pantalla apagada y restricciones MagicOS.
3. PT-08: consumo de batería comparativo.
4. Completar variantes restantes de PT-13 y PT-14 si se requiere cobertura completa.
5. PT-16: inspección controlada del almacenamiento local en variante debug, sin compartir coordenadas.
6. Mantener PT-09/10/12/15 bloqueadas hasta resolver A-08, cerrar requisitos R1/R2 y obtener aprobación expresa para transmisión.

## Conclusión

La sesión confirma que el APK de diagnóstico instala y arranca en HONOR-2, obtiene los permisos previstos para modo A, realiza una captura en primer plano por encima del umbral experimental A-15 y conserva diez eventos SOS locales a través de pérdida de conexión, cierre forzado y reinicio.

Son resultados prometedores para la prueba técnica Android, pero aún no validan el servicio en segundo plano, el consumo de batería, la privacidad mediante inspección del almacenamiento ni el envío/recepción de SOS. La app sigue siendo una herramienta de diagnóstico y no debe utilizarse para emergencias reales.

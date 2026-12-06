# CORA — Acta de primera sesión de pruebas físicas Android

**Fecha:** 2026-12-07  
**App:** CORA Diagnóstico 0.1.0 (APK release instalada localmente)  
**Dispositivo:** HONOR-2 — HONOR RMO-NX1, Android 13 (API 33), MagicOS 7.1, compilación 7.1.0.340 (C430E15R2P1).  
**Participante:** Tester 1 (adulto del equipo; consentimiento explícito para la captura temporal de ubicación durante PT-04).  
**Alcance:** pruebas locales de diagnóstico. No es CORA Familia ni una aplicación de emergencias.

## 1. Resumen ejecutivo

Primera sesión física completada en HONOR-2. Resultados observados:

- PT-01 — permisos de modo A: **PASS**.
- PT-04 — captura de ubicación en primer plano: **PASS**, 69/72 muestras (96 %).
- PT-11 — creación de SOS sin conexión: **PASS**, 10 eventos locales pendientes (5 normales y 5 con ubicación ficticia).
- PT-13 — persistencia tras forzar detención: **PASS para el escenario ejecutado**.
- PT-14 — persistencia tras reinicio: **PASS con limitaciones**; los 10 eventos persistieron y el tester confirmó que el servicio no se reanudó automáticamente.

No se ejecutaron ni se dan por superadas las demás pruebas PT. La transmisión al servidor permaneció desactivada durante toda la sesión por A-08. No se envió ninguna alerta a familiares ni a terceros.

## 2. Configuración y privacidad

- Instalación confirmada mediante ADB; la app abrió y mostró el banner «CORA · PRUEBA TÉCNICA».
- Ubicación precisa: concedida mientras se usa la aplicación.
- Notificaciones: concedidas.
- Ubicación en segundo plano: «No se solicita (A-05)».
- Exención manual de batería: la pantalla de diagnóstico indicó «Sí».
- En PT-04 el participante autorizó expresamente la captura temporal de ubicación real durante 10 minutos. La sesión registrada duró 12 min 05 s; la captura se detuvo manualmente al finalizar.
- Para PT-11 se activó modo avión. La app indicó transmisión al servidor desactivada y los eventos quedaron locales.
- No se compartieron ni registraron coordenadas reales en las evidencias visuales recibidas. Las posiciones simuladas se identificaron en pantalla como ficticias.
- No se inspeccionó directamente la base de datos del dispositivo ni se realizó una auditoría forense del almacenamiento. La ausencia de coordenadas se apoya en el diseño documentado, la interfaz y las evidencias de diagnóstico; la verificación de almacenamiento real queda pendiente en PT-16.

## 3. Resultados por prueba

### PT-01 — Instalación y permisos de modo A

**Resultado: PASS.**

Observado en la pantalla de diagnóstico:
- Fabricante/modelo: HONOR RMO-NX1.
- Android 13 (API 33).
- Versión de app 0.1.0.
- Ubicación: «Precisa, mientras se usa».
- Ubicación precisa: concedida.
- Ubicación aproximada: concedida (permiso del sistema reflejado).
- Notificaciones: concedidas.
- Ubicación en segundo plano: «No se solicita (A-05)».
- Exención de batería (A-06, manual): «Sí».

La app no solicitó permiso «Permitir todo el tiempo». El servicio de captura no se inició durante la comprobación de permisos.

### PT-04 — Captura de ubicación en primer plano

**Resultado: PASS.**

Datos observados en la sesión guardada:
- Intervalo seleccionado: 10 segundos.
- Duración conocida: 12 min 05 s.
- Capturas recibidas: 69 de 72 esperadas.
- Porcentaje: 96 % (supera el umbral A-15 de ≥90 %).
- Huecos: 0 según el contador de la app.
- Separación máxima: 19 segundos.
- Finalización: detenida por el usuario.

La pantalla indicó que solo se conservan metadatos técnicos y no coordenadas. Esta prueba fue con la app visible y no valida todavía captura prolongada con pantalla apagada ni en segundo plano.

### PT-11 — SOS creado sin conexión

**Resultado: PASS.**

Procedimiento observado:
- Modo avión activado.
- Se crearon cinco SOS normales.
- Se crearon cinco SOS con ubicación simulada.
- La pantalla mostró 10 eventos guardados, todos en estado PENDIENTE.
- Eventos antiguos (>24 h): 0.
- Intentos de envío en los eventos visibles: 0.
- Los puntos simulados aparecieron etiquetados como «SIMULADA» y «ficticio».
- La interfaz indicó explícitamente «Envío al servidor DESACTIVADO» y que nadie recibiría avisos.

Esto valida la creación y persistencia local en ausencia de conexión; no valida sincronización ni entrega remota.

### PT-13 — Cierre forzado con SOS pendientes

**Resultado: PASS para el escenario ejecutado; cobertura parcial del caso completo.**

El tester informó que utilizó Ajustes de Android → Aplicaciones → CORA Diagnóstico → Forzar detención, después abrió de nuevo la app. La pantalla posterior mostró:
- 10 eventos guardados.
- 10 eventos PENDIENTE.
- 0 eventos antiguos.

No se ejecutaron las variantes de cerrar desde Recientes ni `adb shell am kill`. La prueba de transmisión tras recuperar la red continúa bloqueada por A-08.

### PT-14 — Reinicio del dispositivo

**Resultado: PASS con limitaciones.**

Después de reiniciar HONOR-2 y abrir CORA Diagnóstico:
- Los 10 eventos seguían guardados.
- Los 10 eventos seguían PENDIENTE.
- Eventos antiguos: 0.
- El tester confirmó que el servicio de captura estaba detenido y que no se había reanudado automáticamente.

Limitaciones:
- No se registró visualmente el contador de arranques.
- La prueba del servicio se confirmó por comprobación del tester; no se adjuntó una captura específica del panel de estado tras reinicio.
- El procedimiento planificado contemplaba captura activa y 3 SOS pendientes; en esta ejecución la captura GPS ya estaba detenida y había 10 SOS pendientes. Por tanto, la persistencia de eventos está comprobada, pero no se ejecutó exactamente la precondición de captura activa indicada en la ficha original.

## 4. Estado de transmisión y seguridad

Durante toda la sesión:
- `TransmissionGate` permaneció desactivado según el estado de la app.
- No se configuró endpoint ni cliente de red.
- No se realizó conexión con Supabase ni con otro backend.
- Los diez SOS permanecieron en el teléfono como pendientes.
- No se afirmó recepción por servidor ni entrega a familiares.

A-08 continúa siendo un bloqueo para implementar o habilitar transmisión. No se autoriza inferir que el flujo de extremo a extremo está probado.

## 5. Matriz de estado tras la sesión

| Caso | Estado actualizado | Nota |
|---|---|---|
| PT-01 | PASS | Permisos precisos, notificaciones y modo A comprobados. |
| PT-02 | NOT RUN | Denegaciones y permiso aproximado no probados. |
| PT-03 | NOT RUN | Revocación de permisos con captura activa no probada. |
| PT-04 | PASS | 69/72; 96 %; 12 min 05 s. |
| PT-05 | NOT RUN | App minimizada durante 30 min no probada. |
| PT-06 | NOT RUN | Pantalla apagada durante ≥60 min no probada. |
| PT-07 | NOT RUN | Restricciones de MagicOS en configuraciones comparadas no probadas. |
| PT-08 | NOT RUN | Medición comparativa de batería de 2 h no probada. |
| PT-09 | BLOCKED (A-08) | Pérdida de Internet local comprobada parcialmente en PT-11; transmisión bloqueada. |
| PT-10 | BLOCKED (A-08) | Recuperación y sincronización remota no probadas. |
| PT-11 | PASS | 5 SOS normales + 5 simulados; 10 pendientes sin conexión. |
| PT-12 | BLOCKED (A-08) | Sin prueba extremo a extremo de idempotencia. |
| PT-13 | PASS parcial de escenarios | Forzar detención y reabrir conservó los 10 eventos. Otras variantes no ejecutadas. |
| PT-14 | PASS con limitaciones | Eventos persistieron tras reinicio; servicio no se reanudó según comprobación del tester. |
| PT-15 | BLOCKED (A-08) | No hubo acuse de servidor porque no existe transmisión habilitada. |
| PT-16 | NOT RUN | Inspección directa de base de datos y auditoría de privacidad del dispositivo pendientes. |

## 6. Próximos pasos recomendados

1. Continuar con PT-02 y PT-03 (permisos denegados, aproximados y revocación).
2. Ejecutar PT-05, PT-06 y PT-07 para validar minimización, pantalla apagada y restricciones de MagicOS.
3. Ejecutar PT-08 con medición comparativa de batería.
4. Completar variantes restantes de PT-13 y PT-14 si se requiere cobertura completa.
5. Ejecutar PT-16: inspección controlada de almacenamiento local en variante debug, sin exportar ni compartir coordenadas.
6. Mantener PT-09/10/12/15 bloqueadas hasta resolver formalmente A-08 y sus requisitos R1/R2 y obtener aprobación expresa del CTO para cualquier transmisión.

## 7. Conclusión

La primera sesión confirma que el APK de diagnóstico instala y arranca en HONOR-2, obtiene los permisos previstos para modo A, realiza una captura en primer plano por encima del umbral experimental A-15 y conserva diez eventos SOS locales a través de la pérdida de conexión, un cierre forzado y un reinicio.

Estos resultados son prometedores para la prueba técnica Android, pero no constituyen todavía validación completa del servicio en segundo plano, del consumo de batería, de la privacidad mediante inspección del almacenamiento, ni del circuito de envío y recepción de SOS. La app sigue siendo una herramienta de diagnóstico y no debe utilizarse para emergencias reales.

# CORA — Actas de las sesiones de pruebas físicas Android del 2026-12-07

> Este documento recoge **dos sesiones** del mismo día en HONOR-2. La primera ocupa las secciones
> originales, que se conservan sin cambios de contenido. La segunda está en «Segunda sesión
> (2026-12-07)». PT-05 se registra en «PT-05 — App minimizada con servicio activo» y la
> repetición de PT-03b en «PT-03b — Repetición con evidencia estructurada». La matriz vigente es
> la «Matriz consolidada vigente».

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

## Matriz de estado (tras la primera sesión; histórica)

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

## Próximos pasos (propuestos tras la primera sesión)

1. PT-02 y PT-03: permisos denegados, aproximados y revocación.
2. PT-05, PT-06 y PT-07: app minimizada, pantalla apagada y restricciones MagicOS.
3. PT-08: consumo de batería comparativo.
4. Completar variantes restantes de PT-13 y PT-14 si se requiere cobertura completa.
5. PT-16: inspección controlada del almacenamiento local en variante debug, sin compartir coordenadas.
6. Mantener PT-09/10/12/15 bloqueadas hasta resolver A-08, cerrar requisitos R1/R2 y obtener aprobación expresa para transmisión.

## Conclusión de la primera sesión

La sesión confirma que el APK de diagnóstico instala y arranca en HONOR-2, obtiene los permisos previstos para modo A, realiza una captura en primer plano por encima del umbral experimental A-15 y conserva diez eventos SOS locales a través de pérdida de conexión, cierre forzado y reinicio.

Son resultados prometedores para la prueba técnica Android, pero aún no validan el servicio en segundo plano, el consumo de batería, la privacidad mediante inspección del almacenamiento ni el envío/recepción de SOS. La app sigue siendo una herramienta de diagnóstico y no debe utilizarse para emergencias reales.

---

# Segunda sesión (2026-12-07)

**Fecha:** 2026-12-07 · **Dispositivo:** HONOR-2 — HONOR Magic5 Lite 5G (RMO-NX1), Android 13
(API 33), MagicOS 7.1.
**App:** CORA Diagnóstico 0.1.0. **Commit de origen del APK instalado: no verificado.** No hay
constancia documental de qué commit se compiló e instaló (C-019, pendiente).
**Fuente de los resultados:** observaciones comunicadas por el propietario al CTO. No se adjuntan
capturas al repositorio. Los textos entre comillas son los que el tester leyó en pantalla.
**Alcance:** PT-02, PT-03, PT-13 (variantes a, b y c) y PT-14 partiendo de captura activa.
Transmisión desactivada durante toda la sesión (A-08). No se borró ningún evento SOS.

## Clasificación de resultados

Estados: PASS, PASS provisional, PASS con limitaciones, FAIL, BLOCKED, NOT RUN y **OBSERVADO
(pendiente de revisión técnica)**. Este último significa que la prueba se ejecutó, pero la evidencia
no basta para declararla PASS ni FAIL hasta que la revise el CTO. **No equivale a PASS.**

| Caso | Resultado |
|---|---|
| PT-02a Ubicación denegada | PASS |
| PT-02b Notificaciones denegadas | PASS provisional, con observación |
| PT-02c Solo aproximada | PASS |
| PT-03a Revocación de ubicación con captura activa | OBSERVADO (pendiente de revisión técnica) |
| PT-03b Ubicación del sistema apagada | OBSERVADO con inconsistencia (pendiente de revisión). **No PASS** |
| PT-03c Paso de precisa a aproximada con captura activa | OBSERVADO (pendiente de revisión técnica) |
| PT-13a Cierre desde Recientes | PASS |
| PT-13b Forzar detención | PASS |
| PT-13c `adb shell am kill` | PASS |
| PT-14 Persistencia SOS tras reinicio | PASS |
| PT-14 Captura no reanudada sola | PASS |
| PT-14 Recuperación de la sesión anterior | OBSERVADO |
| PT-14 Incremento del contador de arranques | NO VERIFICABLE (no se anotó el valor anterior) |

## PT-02 — Permisos denegados o solo aproximada

**PT-02a — Ubicación denegada · PASS.** El usuario denegó la ubicación. CORA mostró el aviso
pidiendo ubicación y el botón «Iniciar captura» quedó desactivado.

**PT-02b — Notificaciones denegadas · PASS provisional, con observación.**
- Con la ubicación denegada y las notificaciones desactivadas, CORA mantuvo bloqueado el inicio.
- Al conceder las notificaciones, con la ubicación aproximada concedida, el botón se habilitó.
- **Observación:** la interfaz exige ubicación y notificaciones para continuar. Coincide con el plan
  (§2.2: «se exige tener las notificaciones concedidas»).
- **Evidencia adicional necesaria:** no se probó por separado el caso de ficha «notificaciones
  denegadas con ubicación concedida». El bloqueo observado también lo explica la ubicación
  denegada. Por eso el resultado es provisional.

**PT-02c — Solo aproximada · PASS.** Ubicación aproximada concedida, precisa desactivada y
notificaciones concedidas. La captura pudo iniciarse y la sesión mostró exactamente «Aproximada».

## PT-03 — Revocación y cambios de permisos con captura activa

**PT-03a — Revocación de la ubicación · OBSERVADO (pendiente de revisión técnica).**
- La captura se detuvo y la sesión quedó «Interrumpida».
- Mensaje: «El proceso terminó sin parada registrada».
- La evidencia demuestra que la sesión terminó sin parada registrada por la app. **No demuestra
  quién terminó el proceso.** No se atribuye a Android.
- Sin verificar: que no se registraran muestras después de la revocación (esperado de la ficha).

**PT-03b — Ubicación del sistema apagada · OBSERVADO con inconsistencia (pendiente de revisión). No
PASS.**
- Con la ubicación del sistema apagada, CORA mostró «Ubicación del sistema: Apagada» y «Sesión en
  curso».
- El contador de muestras se vio con denominadores distintos: 1/33, 1/3, 1/5 y 1/6.
- Con esta evidencia no se puede determinar si se generaron muestras GPS válidas con la ubicación
  apagada.
- Al reactivar la ubicación del sistema, la pantalla principal mostró «Iniciar captura» (es decir,
  captura no activa) mientras la sesión seguía figurando «En curso».
- **Inconsistencias registradas:**
  1. Denominadores distintos para la misma sesión.
  2. Botón «Iniciar captura» visible con una sesión «En curso».
  3. No consta el texto esperado por la ficha («Servicio activo, ubicación NO disponible»).

**PT-03c — Paso de precisa a aproximada · OBSERVADO (pendiente de revisión técnica).**
- Captura iniciada con ubicación precisa. Se desactivó «Usar ubicación precisa», manteniendo la
  aproximada.
- La captura se detuvo y la sesión quedó «Interrumpida», con el mensaje «El proceso terminó sin
  parada registrada».
- Mismo criterio que en PT-03a: no se atribuye a Android el cierre del proceso.

## PT-13 — Cierre del proceso con SOS pendientes · PASS (parte local)

Referencia inicial: los 10 SOS de la primera sesión, identificables por fecha, hora e
identificador. Se crearon tres eventos nuevos, uno por variante. Total final: **13 SOS**.

| Variante | Pasos | Resultado |
|---|---|---|
| PT-13a | Crear el SOS n.º 11 → cerrar CORA desde Recientes → reabrir | El SOS seguía presente con su identificador, fecha y hora. **PASS** |
| PT-13b | Crear el SOS n.º 12 → Ajustes › Forzar detención → reabrir | El SOS seguía presente. **PASS** |
| PT-13c | Crear el SOS n.º 13 → `adb shell am kill digital.joak.cora.spike` → reabrir | El SOS seguía presente con su identificador, fecha y hora. **PASS** |

Los 13 SOS siguen conservados y no se borró ningún evento. Los identificadores, fechas y horas no
se reproducen en este documento. La parte de transmisión al recuperar la red sigue BLOCKED por
A-08.

## PT-14 — Reinicio del dispositivo · PASS con limitaciones

Precondición, esta vez cumplida: captura activa y 13 SOS registrados. Tras reiniciar el HONOR-2 y
abrir CORA:

| Comprobación | Observado | Resultado |
|---|---|---|
| Persistencia SOS | Los 13 SOS seguían presentes | PASS |
| Captura no reanudada sola | La captura aparecía detenida | PASS |
| Sesión anterior | «Interrumpida», motivo «Proceso terminado sin parada registrada» | OBSERVADO |
| Contador de arranques | Valor observado tras el reinicio: 116. No se anotó el valor anterior | NO VERIFICABLE |

**No se afirma que el contador se incrementara.**

## Hallazgos para revisión del CTO (sin cambios de código)

Se registran como hallazgos, no como defectos confirmados. Las hipótesis técnicas salen de una
lectura del código, sin ejecutarlo ni modificarlo, y no están verificadas. Ningún cambio de código
está autorizado hasta que el CTO las revise.

| ID | Prueba | Hallazgo | Hipótesis técnica (no verificada) | Evidencia que falta |
|---|---|---|---|---|
| HF-01 | PT-02b | El caso «notificaciones denegadas con ubicación concedida» no se aisló | El diseño exige ambos permisos (`summarizePermissions`, plan §2.2) | Repetir b) con la ubicación concedida y solo las notificaciones denegadas |
| HF-02 | PT-03a, PT-03c | La sesión termina «sin parada registrada» tras revocar o reducir el permiso | Si el proceso termina antes de que el servicio registre `PERMISO_RETIRADO`, la sesión queda sin cierre y se muestra «Interrumpida». La causa del cierre no está demostrada | Comprobar que no hay muestras posteriores a la revocación (PT-16 o variante debug) y registrar si el proceso siguió vivo |
| HF-03 | PT-03b | Denominadores distintos (1/33, 1/3, 1/5, 1/6). *Actualizado tras la repetición:* la sesión de PT-05, detenida en 4/68, aparecía después como 4/122 | El panel de captura y la lista de sesiones podrían calcular las muestras esperadas con referencias distintas: tiempo transcurrido hasta ahora frente a hasta la última muestra, en sesiones sin cierre | Capturas con hora de cada pantalla (panel y lista) y el intervalo configurado. *Repetición:* la evidencia de campo es coherente con el defecto identificado en el código (el panel sigue contando las esperadas de una sesión detenida). Corrección P-1 autorizada el 2026-12-07 e **implementada** (ver «Correcciones P-1…P-5»); pendiente de verificar en el teléfono |
| HF-04 | PT-03b | «Iniciar captura» visible con la sesión «En curso» tras reactivar la ubicación. *Repetición:* tras detener a mano y **pulsar «Actualizar»**, la lista siguió mostrando «En Curso» | El estado del servicio y el de la sesión guardada podrían desincronizarse si el servicio se detiene sin cerrar la sesión | *Repetición:* la explicación «lista sin refrescar» de la investigación **no basta**: con «Actualizar» pulsado sigue sin explicarse leyendo el código. Causa abierta. P-4 y P-5 autorizadas e **implementadas**; verificar en el teléfono si persiste |
| HF-05 | PT-14 | Contador de arranques no verificable | — | Anotar el contador antes y después del reinicio |
| HF-06 | Todas | Commit de origen del APK instalado no verificado (C-019). *Repetición:* APK instalado idéntico byte a byte al APK local; SHA-256 registrado (ver la sección de PT-03b). El commit sigue sin demostrarse | — | Anotar el commit (`git rev-parse HEAD`) al compilar e instalar |
| HF-07 | PT-05, PT-03b | Tras detener a mano, el estado real era «Detenida» y el motivo «Detenida por el usuario», pero la sesión seguía apareciendo «En Curso». *Repetición:* se reproduce en PT-03b también tras pulsar «Actualizar» | Relacionado con HF-03 y HF-04 (lista de sesiones sin refrescar; ver la investigación de solo lectura del 2026-12-07). **No resuelto** | Captura de la lista tras pulsar «Actualizar», con hora visible |
| HF-08 | PT-05 | En la misma lectura constan «Servicio activo, SIN capturas recientes» y «Última captura: hace 10 segundos». *Repetición:* la captura única de PT-03b (10:45) muestra «SIN capturas recientes» con la última captura hace 4 min 08 s, combinación coherente. No explica retrospectivamente la lectura de PT-05 | Según las reglas de la interfaz, «sin capturas recientes» solo aparece si la última muestra tiene más de 65 s (intervalo de 30 s). Las dos lecturas podrían ser de momentos distintos. **No resuelto** | Captura única del panel completo, con hora visible |

HF-03 y HF-04 afectan a la fiabilidad del estado de captura que muestra la app, de la que dependen
PT-05, PT-06 y PT-07. Se recomienda que el CTO los revise antes de ejecutar esas pruebas.

## Matriz consolidada vigente

*(Actualizada tras PT-05 y la repetición de PT-03b, 2026-12-07.)*

| Caso | Estado |
|---|---|
| PT-01 | PASS (sesión 1) |
| PT-02 | PASS provisional: a) PASS, b) PASS provisional con observación (HF-01), c) PASS |
| PT-03 | OBSERVADO (pendiente de revisión técnica): a) y c) observados (HF-02); b) OBSERVADA / INCIDENCIA tras la repetición, no superada ni resuelta (HF-03, HF-04, HF-07) |
| PT-04 | PASS — 96 % (sesión 1) |
| PT-05 | NO SUPERADA / INCIDENCIA — 4/68 (5,9 %); causa no demostrada (HF-07, HF-08) |
| PT-06 | NOT RUN |
| PT-07 | NOT RUN |
| PT-08 | NOT RUN |
| PT-09 | BLOCKED (A-08) |
| PT-10 | BLOCKED (A-08) |
| PT-11 | PASS — 10/10 (sesión 1) |
| PT-12 | BLOCKED (A-08) |
| PT-13 | PASS (parte local): Recientes, Forzar detención (sesiones 1 y 2) y `am kill`; 13 SOS conservados. Transmisión BLOCKED (A-08) |
| PT-14 | PASS con limitaciones: persistencia y no reanudación PASS; sesión anterior OBSERVADO; contador NO VERIFICABLE (HF-05) |
| PT-15 | BLOCKED (A-08) |
| PT-16 | NOT RUN |

## Transmisión y seguridad (segunda sesión)

`TransmissionGate` permaneció desactivado. No hubo endpoint, cliente de red, Auth anónima ni
conexión con Supabase. Los SOS siguen locales y pendientes. A-08 sigue bloqueada.

---

# PT-05 — App minimizada con servicio activo (2026-12-07)

**Dispositivo:** HONOR-2. **App:** CORA Diagnóstico 0.1.0. **Commit de origen del APK: no
verificado** (C-019, HF-06). **Fuente:** datos confirmados por el propietario al CTO. No se adjuntan
capturas al repositorio. **Transmisión:** desactivada (A-08). Los 13 SOS existentes no se tocaron.

**Resultado: NO SUPERADA / INCIDENCIA.**

## Datos registrados

| Momento | Dato | Valor observado |
|---|---|---|
| Configuración | Intervalo | 30 s |
| Durante la prueba, hacia los 30 min | Estado | «Servicio Activo, SIN capturas recientes» |
| | Contador | 3/60 (5 %) |
| | Última captura | hace 10 s |
| | Servicio Android | Registrado y en primer plano |
| Tras la parada manual | Estado real | «Detenida» |
| | Contador final | 4/68 (5,9 %) |
| | Sesión | «En Curso» |
| | Motivo | «Detenida por el usuario» |

## Valoración

- La ficha espera que se registren las capturas recibidas frente a las esperadas, y que el estado
  nunca sea «Activa» si no llegan capturas.
- Se recibieron 4 de 68 capturas esperadas (5,9 %), muy por debajo del objetivo experimental
  A-15 (≥ 90 %, fijado para primer plano y pantalla apagada). Se clasifica como **NO SUPERADA /
  INCIDENCIA**.
- **Causa no demostrada.** No se atribuye a Android, a MagicOS, al GPS ni a la implementación: la
  evidencia registrada no permite distinguirlas.
- El estado mostrado durante la prueba («SIN capturas recientes») no presentó la captura como
  «Activa» con normalidad. Coexiste con «Última captura: hace 10 s» (HF-08, no resuelto).

## Discrepancia registrada (sin resolver)

Tras detener a mano, el estado real era «Detenida» con motivo «Detenida por el usuario», mientras
la sesión seguía apareciendo **«En Curso»** (HF-07). Se relaciona como observación con HF-03 y
HF-04. La investigación de solo lectura del 2026-12-07 identificó como causa probable una lista de
sesiones sin refrescar, pero **no está confirmada ni corregida**.

## Evidencia que falta

1. Saber si las cuatro capturas llegaron con la app visible o minimizada.
2. Exención de batería (A-06) y nivel de batería al inicio, si se registraron.
3. Capturas con hora del panel completo (HF-08) y de la lista tras «Actualizar» (HF-07).
4. Commit del APK (HF-06).

---

# PT-03b — Repetición con evidencia estructurada (2026-12-07)

**Dispositivo:** HONOR-2. **App:** CORA Diagnóstico 0.1.0. **Fuente:** observaciones del
propietario revisadas por el CTO. Las capturas no se adjuntan al repositorio. Transmisión
desactivada (A-08). Se conservan los 13 SOS.

**Resultado: OBSERVADA / INCIDENCIA.** No superada ni resuelta.

## Identidad del APK instalado

- El APK local y el instalado son idénticos byte a byte.
- Tamaño: 38.099.613 bytes. SHA-256:
  `9DAFD5683A8481C3C675C20711CBB2D5ED3E86C15FD261842FEDC18390DD6FDB`.
- APK local: `apps/mobile/android/app/build/outputs/apk/release/app-release.apk`. El repositorio
  local estaba limpio en `b62c22e` durante la comprobación.
- **El commit exacto de origen del APK no queda demostrado.** C-019 sigue «no verificado».

## Secuencia observada

| # | Momento | Observado |
|---|---|---|
| 1 | Estado inicial | Servicio no registrado en Android. CORA «Detenida», motivo «Detenida por el usuario», contador 4/122 (sesión anterior de PT-05, que se detuvo en 4/68). 13 SOS conservados |
| 2 | Inicio (intervalo 30 s) | «Activa», 1/2, sesión «En curso» |
| 3 | Ubicación del sistema apagada | «Servicio activo, ubicación no disponible»; sesión «En curso»; contador 1/12 y después 1/17 |
| 4 | Ubicación reactivada | «Activa», 2/20. Aproximadamente un minuto después: «Servicio Activo, SIN capturas recientes», 2/22 |
| 5 | Captura única, 10:45 | Servicio activo sin capturas recientes; servicio registrado en Android: Sí; ubicación del sistema: Encendida; notificaciones: Permitidas; intervalo 30 s; duración 13 min 43 s; permiso al iniciar: Aproximada; capturas 2/27 (7 %); huecos 2; hueco máximo 9 min 35 s; última captura hace 4 min 08 s; proveedor Fused (combinado) |
| 6 | ADB | Primera consulta: `(nothing)`. Consulta posterior: `LocationCaptureService` registrado, `isForeground=true`, `startRequested=true`, PID 7172, nuevo ServiceRecord `2f0b2dc`. Demuestra el registro del servicio en esa consulta, **no** la recepción de ubicaciones |
| 7 | Tras detener a mano | «Detenida», contador 2/32, motivo «Detenida por el usuario». **Tras pulsar «Actualizar», la lista sigue mostrando la sesión «En Curso»** |

## Valoración

- Con la ubicación del sistema apagada, el panel mostró lo esperado por la ficha: «Servicio
  activo, ubicación no disponible».
- Tras reactivar la ubicación casi no llegaron capturas (2/27; última captura hace 4 min 08 s;
  hueco máximo 9 min 35 s) aunque el servicio seguía registrado. **Causa no demostrada**; no se
  atribuye a Android, MagicOS, el GPS ni la implementación.
- **HF-03:** el contador 4/122 de una sesión detenida en 4/68 es evidencia de campo coherente con
  el defecto del código (el panel sigue contando tras la parada).
- **HF-04 y HF-07:** la lista mostró «En Curso» con el servicio detenido incluso tras «Actualizar».
  La explicación de la investigación (lista sin refrescar) **no basta para este caso**. Leyendo el
  código, una lectura nueva con el servicio detenido no debería devolver «En curso». Causa abierta.
- **HF-08:** sigue como observación pendiente (ver la tabla de hallazgos).

---

# Correcciones P-1…P-5 (2026-12-07)

Autorizadas expresamente por el CTO el 2026-12-07 tras la repetición de PT-03b. Implementadas en
la rama `feat/android-technical-spike` (commit posterior a este registro; ver Git). **No se han
verificado en el teléfono**: falta compilar el APK en el portátil e instalarlo, con la
autorización correspondiente.

| ID | Cambio | Hallazgo |
|---|---|---|
| P-1 | `CaptureRegistry` guarda el instante de la parada. Con la captura detenida, el panel mide la sesión hasta esa parada: duración y esperadas quedan congeladas. «Última captura: hace N» sigue contando respecto a ahora | HF-03 |
| P-2 | La lista calcula las esperadas hasta ahora para la sesión en marcha, hasta la parada para las detenidas y «hasta la última muestra; fin real desconocido» para las interrumpidas, y lo indica en pantalla | HF-03 |
| P-3 | Función pura `SessionTimeReferences` en `core`, con 9 tests JVM | HF-03 |
| P-4 | La lista se vuelve a leer al cambiar el estado, la sesión o el motivo de parada, o al llegar una muestra (eventos `onCaptureChange`) | HF-04, HF-07 |
| P-5 | La lista muestra el motivo y «parada hace N» de la última parada de este arranque de la app. Para paradas de arranques anteriores indica que el momento es desconocido. Mientras la escritura en la base de datos está en cola, usa la parada registrada en memoria, para no mostrar «Interrumpida» ni «En curso» por error | HF-04, HF-07 |

**Comprobaciones en el entorno de desarrollo (sin teléfono):**
- Se compiló el código real de `CaptureRegistry` y `CaptureStore` con sustitutos mínimos de
  Android y Room y se simuló una sesión:
  - Con el código **anterior**, el panel pasaba de 1/2 a 1/120 una hora después de parar, que es
    el defecto de HF-03.
  - Con el código anterior, la lista mostraba «Interrumpida» justo tras parar y «Detenida por el
    usuario» tras escribir en la base de datos. **Nunca «En curso».**
  - Con el código nuevo, el panel queda congelado y la lista muestra «Detenida por el usuario»
    desde el primer momento.
- **HF-07 sigue sin explicar.** La simulación no reproduce «En curso» tras parar y pulsar
  «Actualizar» en el teléfono. Hipótesis sin verificar:
  - el APK instalado no corresponde al código leído (C-019);
  - una condición de Android o del puente de Expo que la simulación no modela;
  - una lectura distinta de la pantalla.
- Se verificará en el teléfono con el APK corregido.

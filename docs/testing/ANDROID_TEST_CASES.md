# CORA — Fichas de ejecución PT-01…PT-16 (prueba técnica Android)

**Referencia:** `ANDROID_TECHNICAL_TEST_PLAN.md` (§3, umbrales A-15 en §3.2). Formato de `TESTING.md`.
**App:** CORA Diagnóstico 0.1.0 (`apps/mobile`, rama `feat/android-technical-spike`).
**Dispositivos (A-13):** dos HONOR Magic5 Lite 5G (RMO-NX1), Android 13, MagicOS 7.1, compilación
7.1.0.340 (C430E15R2P1). Mismo modelo y fabricante: **no** es una validación multifabricante.

> **Estado global actualizado 2026-12-07 (dos sesiones físicas en HONOR-2):**
> - PASS: PT-01, PT-04, PT-11 y PT-13 (parte local, las tres variantes).
> - PASS provisional: PT-02 (b con observación).
> - PASS con limitaciones: PT-14.
> - NO SUPERADA / INCIDENCIA: PT-05 (4/68, 5,9 %; causa no demostrada).
> - OBSERVADO, pendiente de revisión técnica: PT-03 (b repetida: OBSERVADA / INCIDENCIA, no superada ni resuelta).
> - NOT RUN: PT-06…PT-08 y PT-16.
> - BLOCKED por A-08: PT-09, PT-10, PT-12 y PT-15.
>
> Detalle y hallazgos HF-01…HF-08: `ANDROID_PHYSICAL_TEST_SESSION_2026-12-07.md`. Commit de origen
> del APK instalado: no verificado (C-019); SHA-256 del APK instalado registrado en el acta.

## 1. Reglas comunes a todas las fichas

- Participante: adulto del equipo informado que ha aceptado (A-14). Se registra con un
  identificador funcional («Tester 1»), nunca con su nombre.
- Dispositivo: «HONOR-1» (teléfono personal del propietario) o «HONOR-2» (teléfono de pruebas).
  Antes de usar HONOR-1 se confirma que su propietario acepta esa prueba concreta.
- Registrar: unidad, versión de la app, variante (`debug` con Metro o `release` autónoma), intervalo
  de captura, exención de batería (sí/no, A-06), notificaciones concedidas, nivel de batería inicial.
- Evidencia **no sensible**: capturas de la pantalla de diagnóstico (no muestran coordenadas),
  contadores, tiempos relativos. **Prohibido:** capturas de mapas, Ajustes de ubicación con
  direcciones, logs de sistema completos (`adb logcat` sin filtrar) y cualquier coordenada real (A-04).
- Para ver logs, filtrar solo la app (`adb logcat --pid=$(adb shell pidof digital.joak.cora.spike)`);
  la app no escribe en el log, pero otras capas del sistema podrían hacerlo.
- Resultado: PASS / PASS con limitaciones / FAIL / BLOCKED / NOT RUN. Los criterios de integridad
  de §3.2 del plan son FAIL automático.
- *(Añadido el 2026-12-07 por encargo del CTO.)* «PASS provisional»: el resultado observado es
  correcto, pero falta aislar un caso. «OBSERVADO (pendiente de revisión técnica)»: la prueba se
  ejecutó, pero la evidencia no basta para declarar PASS ni FAIL. Ninguno de los dos equivale a PASS.
  «NO VERIFICABLE»: falta un dato de referencia (por ejemplo, un valor anterior). «NO SUPERADA /
  INCIDENCIA»: no se cumple lo esperado y la causa no está demostrada.
- Antes de cada sesión, registrar el commit de origen del APK (`git rev-parse HEAD` en el equipo que
  compila) y, para PT-14, el contador de arranques antes del reinicio.

## 2. Pruebas automáticas ejecutadas (sin dispositivo)

| Bloque | Herramienta | Cubre | Resultado (2026-12-06, entorno de Claude) |
|---|---|---|---|
| Permisos de modo A | Vitest | PT-01/02 (lógica) | PASS |
| Estado honesto de captura | Vitest | PT-03/05/06 (regla «nunca activa si está detenida») | PASS |
| Textos SOS | Vitest | PT-11, PT-15 (sin «enviado/entregado») | PASS |
| Privacidad estática | Vitest | PT-16 (sin acceso a lat/lon/altitud/velocidad/rumbo, sin logs, sin red, sin claves) | PASS |
| `app.json` | Vitest | Permisos bloqueados, `allowBackup=false` | PASS |
| Medición GPS sin coordenadas | JUnit | PT-04, PT-16 | PASS |
| Cadencia y huecos | JUnit | PT-05, PT-06 (cálculo ≥ 90 %) | PASS |
| Máquina de estados, recuperación, acuse, ANTIGUO | JUnit | PT-09, PT-12 (lógica), PT-13, PT-14, PT-15, A-17 | PASS |
| Cifrado AES-GCM del contenido | JUnit (clave de software) | A-07 (en el teléfono, la clave es de Keystore) | PASS |
| Esquema `spike` | PostgreSQL 17 desechable | PT-12 (unicidad), PT-16 (sin coordenadas) | PASS |

Comandos: `pnpm check` (raíz), `gradle test` en `apps/mobile/modules/cora-diagnostics/jvm-tests`,
`backend/supabase/scripts/verify-spike-schema.sh`.

## 3. Ejecución física registrada (2026-12-07, sesiones 1 y 2)

Detalle, evidencias visuales recibidas y limitaciones: `ANDROID_PHYSICAL_TEST_SESSION_2026-12-07.md`.

| Prueba | Resultado físico | Observación |
|---|---|---|
| PT-01 | PASS | Ubicación precisa mientras se usa; notificaciones concedidas; segundo plano no solicitado. |
| PT-04 | PASS | 69/72 (96 %), intervalo 10 s, duración 12 min 05 s, huecos 0, máximo 19 s. |
| PT-11 | PASS | 5 SOS normales + 5 simulados; 10 PENDIENTE, cero intentos de envío, modo avión. |
| PT-13 | PASS (un escenario) — sesión 1 | Tras Forzar detención y reabrir, los 10 eventos seguían pendientes. No se probaron las variantes Recientes/ADB en la sesión 1. |
| PT-14 | PASS con limitaciones — sesión 1 | Tras reinicio, 10 eventos persistieron; el tester confirmó servicio detenido y sin auto-reanudación. No se documentó contador de arranques. |
| PT-02 | PASS provisional — sesión 2 | a) PASS; b) PASS provisional con observación: la interfaz exige ubicación y notificaciones; caso aislado pendiente (HF-01); c) PASS, sesión «Aproximada». |
| PT-03 | OBSERVADO (pendiente de revisión técnica) — sesión 2 | a) y c): captura detenida, sesión «Interrumpida», «El proceso terminó sin parada registrada»; no se atribuye a Android (HF-02). b) Inconsistencia: denominadores 1/33, 1/3, 1/5 y 1/6; «Iniciar captura» con sesión «En curso» (HF-03, HF-04). **No PASS.** |
| PT-13 | PASS (parte local) — sesión 2 | a) Recientes, b) Forzar detención, c) `am kill`: SOS n.º 11, 12 y 13 conservados tras reabrir. Total 13 SOS; ninguno borrado. |
| PT-03b (repetición) | OBSERVADA / INCIDENCIA | Ubicación apagada: «Servicio activo, ubicación no disponible». Tras reactivarla: 2/27, última captura hace 4 min 08 s, servicio registrado (ADB). Tras detener y pulsar «Actualizar», la lista sigue «En Curso» (HF-04, HF-07). Sesión anterior detenida en 4/68 mostrada como 4/122 (HF-03). |
| PT-05 | NO SUPERADA / INCIDENCIA | Intervalo 30 s. Hacia los 30 min: «Servicio Activo, SIN capturas recientes», 3/60 (5 %), última captura hace 10 s, servicio registrado en primer plano. Al detener: «Detenida», 4/68 (5,9 %), motivo «Detenida por el usuario», sesión todavía «En Curso» (HF-07, HF-08). Causa no demostrada. |
| PT-14 | PASS con limitaciones — sesión 2 | Precondición cumplida (captura activa, 13 SOS). Persistencia PASS; no reanudación PASS; sesión anterior «Interrumpida» OBSERVADO; contador 116 tras el reinicio, incremento NO VERIFICABLE (HF-05). |

## 4. Fichas

Columnas «Observado» y «Evidencia» se rellenan al ejecutar. Estado inicial indicado en cada ficha.

### PT-01 — Permisos concedidos en modo A · PASS (2026-12-07, HONOR-2)
- **Precondiciones:** app recién instalada.
- **Pasos:** 1) Abrir la app. 2) «Pedir ubicación mientras se usa» → elegir *Precisa* y *Mientras se usa la app*. 3) «Pedir notificaciones» → Permitir. 4) Comparar con Ajustes › Apps › CORA Diagnóstico › Permisos.
- **Esperado:** la pantalla coincide con Ajustes; en ningún momento aparece «Permitir todo el tiempo»; la fila «Ubicación en segundo plano» indica «No se solicita (A-05)».

### PT-02 — Permisos denegados o solo aproximada · PASS PROVISIONAL (2026-12-07, sesión 2; b con observación)
- **Pasos:** repetir PT-01 con: a) ubicación denegada; b) notificaciones denegadas; c) solo *Aproximada*.
- **Esperado:** a) y b) botón «Iniciar captura» desactivado y aviso visible; c) la captura puede iniciarse y la sesión figura «Permiso al iniciar: Aproximada»; nunca se muestra una posición como actual sin permiso.

### PT-03 — Revocación con captura activa · OBSERVADO, pendiente de revisión técnica (2026-12-07; b repetida: OBSERVADA / INCIDENCIA)
- **Pasos:** con captura activa: a) revocar ubicación en Ajustes; b) apagar la ubicación del sistema; c) pasar de precisa a aproximada. Volver a la app tras cada caso.
- **Esperado:** a) Android cierra la app; al reabrir, captura «Detenida» y la sesión «Interrumpida» o «Permiso retirado», sin muestras posteriores; b) «Servicio activo, ubicación NO disponible»; c) se registra lo que hace Android (cierre del proceso o cambio de nivel).

### PT-04 — Captura en primer plano · PASS (2026-12-07, HONOR-2; 96 %)
- **Pasos:** intervalo 10 s, app visible 10 min.
- **Esperado:** capturas con «hace N s», precisión redondeada, proveedor y origen «GPS real (sin coordenadas)». Objetivo A-15: ≥ 90 % de las esperadas. Registrar recibidas/esperadas y huecos.

### PT-05 — App minimizada con servicio activo · NO SUPERADA / INCIDENCIA (2026-12-07, HONOR-2; 4/68)
- **Pasos:** iniciar captura (30 s), pulsar Inicio, esperar 30 min, volver.
- **Esperado:** recibidas frente a esperadas y huecos registrados; el estado nunca «Activa» si no llegan capturas.

### PT-06 — Pantalla apagada ≥ 60 min · NOT RUN
- **Variante recomendada:** `release` (no depende de Metro).
- **Pasos:** iniciar captura (30 s), bloquear la pantalla 60 min en reposo. Repetir descartando la notificación (si MagicOS lo permite) y cerrando la app desde Recientes.
- **Esperado:** objetivo A-15 ≥ 90 % de muestras en 60 min; huecos registrados; la interfaz refleja el estado real; se documenta qué pasa al descartar la notificación o cerrar desde Recientes.

### PT-07 — Restricciones del fabricante · NOT RUN
- **Pasos:** repetir PT-06 en dos configuraciones: a) por defecto; b) con exención manual del tester (Ajustes › Batería › Inicio de aplicaciones › CORA Diagnóstico › gestión manual, con *Ejecutar en segundo plano* activado). La app solo muestra si la exención está activa (A-06); no la solicita.
- **Esperado:** comportamiento documentado para MagicOS 7.1 en ambas configuraciones.

### PT-08 — Consumo de batería · NOT RUN
- **Pasos:** 2 h con pantalla apagada sin servicio y 2 h con servicio (30 s), mismo teléfono, carga inicial similar, sin cargar.
- **Esperado:** % de batería por hora en cada caso. Sin umbral máximo (A-15).

### PT-09 — Pérdida de Internet · BLOCKED (A-08)
- Parte local ejecutable ya: crear SOS en modo avión y comprobar que permanecen `PENDIENTE` (ver PT-11).
- La parte de transmisión queda bloqueada hasta la aprobación del CTO de la revisión A-08.

### PT-10 — Recuperación y sincronización · BLOCKED (A-08)

### PT-11 — SOS creado sin Internet · PASS (2026-12-07, HONOR-2; 10/10)
- **Pasos:** modo avión; pulsar «Crear SOS de prueba» 5 veces y «con ubicación simulada» 5 veces.
- **Esperado:** 10 eventos, cada uno «Guardado en el teléfono, pendiente»; ningún texto dice «enviado»; el simulado indica «Posición SIMULADA … (ficticio)».

### PT-12 — Sin duplicados con reintentos · BLOCKED (A-08)
- Unicidad por `idempotency_key` verificada en el esquema (automático). Falta la prueba extremo a extremo.

### PT-13 — Cierre forzado con SOS pendientes · PASS parte local (2026-12-07, sesiones 1 y 2: a, b y c)
- **Pasos:** crear 3 SOS; a) cerrar desde Recientes; b) Ajustes › Apps › Forzar detención; c) `adb shell am kill digital.joak.cora.spike` con la app en segundo plano. Reabrir tras cada caso.
- **Esperado:** los eventos siguen en la cola con su estado; ninguno desaparece. La captura aparece «Detenida» y la sesión anterior «Interrumpida» si no hubo parada registrada. La parte de transmisión al volver la red queda bloqueada (A-08).

### PT-14 — Reinicio del dispositivo · PASS CON LIMITACIONES (2026-12-07, HONOR-2, sesiones 1 y 2; contador NO VERIFICABLE)
- **Pasos:** con captura activa y 3 SOS pendientes, reiniciar el teléfono; abrir la app.
- **Esperado:** eventos conservados; contador de arranques incrementado; captura **no** reanudada sola y mostrada «Detenida» (modo A); sesión anterior «Interrumpida».

### PT-15 — Confirmación honesta del servidor · BLOCKED (A-08)
- Lógica de validación del acuse probada automáticamente. Sin transmisión, ningún evento puede llegar a `RECIBIDO_SERVIDOR`.

### PT-16 — Privacidad · NOT RUN (parte de dispositivo)
- **Pasos:** al final de la campaña: 1) `adb exec-out run-as digital.joak.cora.spike cat databases/cora_spike.db > copia-local.db` solo en una variante `debug`, revisar tablas (`sos_events`, `capture_samples`) y borrar la copia; 2) revisar capturas de pantalla e informes; 3) en el servidor (cuando exista integración) revisar `spike.sos_events`.
- **Esperado:** 0 coordenadas reales. Solo pueden aparecer los puntos ficticios SIM-01…SIM-04 (en el teléfono, cifrados).

## 4. Instalación en los HONOR (MagicOS 7.1)

1. **Opciones de desarrollador:** Ajustes › Acerca del teléfono › tocar 7 veces «Número de compilación».
2. Ajustes › Sistema y actualizaciones › Opciones de desarrollador › activar **Depuración USB**.
   Conectar por USB, elegir «Transferencia de archivos» si lo pide, y aceptar la huella RSA del ordenador.
3. En el ordenador: `adb devices` debe listar el teléfono como `device`.
4. Instalar: `adb install -r app-release.apk` (o `app-debug.apk` + `adb reverse tcp:8081 tcp:8081` y `pnpm start` en `apps/mobile`).
   MagicOS puede pedir confirmar la instalación por USB en el propio teléfono.
5. Abrir «CORA Diagnóstico» y comprobar que el banner dice «PRUEBA TÉCNICA».
6. Al terminar cada sesión: `adb reverse --remove-all`; al terminar la campaña, desactivar la depuración USB y revocar autorizaciones.
7. Para desinstalar y borrar todos los datos locales: `adb uninstall digital.joak.cora.spike`.

No usar ubicaciones simuladas de una app externa salvo que el CTO lo pida: la app ya incluye su
propio conjunto ficticio para el flujo SOS.

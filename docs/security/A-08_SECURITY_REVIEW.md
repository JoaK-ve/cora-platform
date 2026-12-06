# CORA — Revisión de seguridad A-08: recepción de SOS de prueba en Supabase local

**Estado:** PROPUESTA para revisión del CTO. **El endpoint no está implementado** y la app no
transmite nada (`TransmissionGate.ENABLED = false`). Nada de este documento levanta el bloqueo
A-08: hace falta la aprobación expresa del CTO.
**Fecha:** 2026-12-06 · **Rama:** `feat/android-technical-spike` · **Autor:** ingeniero de implementación (Claude)
**Alcance:** solo la prueba técnica Android (Fase 1). No define la seguridad del producto CORA Familia.

## 1. Contexto y decisiones de partida

| Decisión | Qué fija |
|---|---|
| A-08 | Función SQL idempotente con confirmación de recepción. Diseño aprobado; revisión de seguridad pendiente (este documento) |
| A-09 | Esquema separado `spike` |
| A-10 | Transporte: USB mediante ADB hasta Supabase local en Docker. Sin LAN/Wi-Fi ni endpoints remotos. Credenciales exclusivas de prueba, mínimas y revocables. Sin claves privilegiadas en la app |
| F-005 | Supabase exclusivamente local |
| A-04 | Cero coordenadas reales almacenadas, transmitidas o registradas |
| C-012 | En el cliente solo la clave publicable; la secreta nunca |
| A-15 | Cero duplicados por `idempotency_key`; cero `RECIBIDO_SERVIDOR` sin confirmación válida |

## 2. Activos y superficie

- **Activos:** integridad de la cola (ningún evento perdido ni confirmado en falso), datos de
  prueba del servidor, credenciales del dispositivo de prueba, el ordenador de desarrollo.
- **Superficie:** la API local de Supabase (Kong en el puerto 54321) en el ordenador, alcanzable
  desde el teléfono por `adb reverse tcp:54321 tcp:54321`. En el teléfono, el túnel es
  `127.0.0.1:54321`.

## 3. Amenazas consideradas

| ID | Amenaza | Vía |
|---|---|---|
| T1 | Otra app del teléfono llama al endpoint mientras el túnel ADB está activo | Cualquier app puede conectar a `127.0.0.1:54321` del teléfono |
| T2 | Un equipo de la LAN/Wi-Fi alcanza Supabase | Docker publica puertos en todas las interfaces si no se restringe |
| T3 | Falsificación de identidad del dispositivo | Tokens forjados, clave publicable reutilizada |
| T4 | Duplicados por reintentos o doble envío | Red inestable, cierre del proceso durante `ENVIANDO` |
| T5 | Reutilización de una `idempotency_key` con otro contenido | Error de cliente o ataque |
| T6 | Confirmación falsa | El cliente marca `RECIBIDO_SERVIDOR` con una respuesta que no corresponde |
| T7 | Entrada maliciosa o mal formada | Campos fuera de rango, coordenadas reales, tamaños excesivos |
| T8 | Fuga de credenciales | Clave secreta en el APK, en Git o en logs |
| T9 | Secretos por defecto de Supabase local | El CLI usa claves JWT de demostración conocidas públicamente |
| T10 | Coordenadas o datos personales en el servidor o en logs | Diseño de payload, logs de PostgREST/Kong |
| T11 | Tráfico en claro | HTTP sin TLS dentro del túnel USB |
| T12 | Abuso de la depuración USB | ADB da acceso amplio al teléfono |

## 4. Revisión por área y diseño propuesto

### 4.1 Autenticación del dispositivo (T1, T3)

Opciones evaluadas:

| Opción | Valoración |
|---|---|
| A. Solo clave publicable + función invocable por `anon` | **Rechazada.** La clave publicable es pública por diseño; con el túnel activo cualquier app del teléfono podría insertar eventos |
| B. Usuario de Auth con contraseña por dispositivo | Válida, pero obliga a guardar una contraseña en el teléfono y a gestionarla |
| C. **Inicio de sesión anónimo de Supabase Auth + lista de dispositivos autorizados** | **Recomendada.** No guarda contraseñas; cada teléfono obtiene un `auth.uid()` propio; el operador lo autoriza a mano en `spike.test_devices`; se revoca marcando `revoked_at` o borrando el usuario de Auth |
| D. Firma ECDSA con clave de Android Keystore verificada en Edge Function | La más fuerte, pero añade Edge Functions y más código; desproporcionada para una prueba local |

Diseño C propuesto:

1. `auth.enable_anonymous_sign_ins = true` **solo cuando el CTO apruebe**; `enable_signup` sigue
   en `false` para altas con correo.
2. El teléfono inicia sesión anónima una vez y muestra su `uid` en pantalla.
3. El operador, desde el ordenador y con `psql` local, inserta ese `uid` en `spike.test_devices`
   con una etiqueta funcional (`HONOR-1`, `HONOR-2`).
4. El token de refresco se guarda cifrado con una clave de Android Keystore (mismo esquema que la
   cola). El JWT de acceso caduca en 1 h (`jwt_expiry = 3600`).
5. Revocación: `update spike.test_devices set revoked_at = now()`; al terminar la prueba, borrado
   completo del backend local.

### 4.2 Autorización (T1, T3)

- Una única función `spike.receive_test_sos(...)`, `SECURITY DEFINER`, con `search_path` fijado
  (`pg_catalog, spike`), propiedad de un rol sin login `spike_writer` que solo tiene `INSERT` y
  `SELECT` sobre `spike.sos_events` y `SELECT` sobre `spike.test_devices`.
- `revoke execute ... from public, anon`; `grant execute ... to authenticated`.
- La función exige `auth.uid()` presente, registrado en `spike.test_devices` y con
  `revoked_at is null`; el `device_id` de la fila es siempre `auth.uid()`, **nunca** un valor
  enviado por el cliente.
- Las tablas siguen sin políticas RLS y sin permisos para `anon`/`authenticated`: el único camino
  de escritura es la función. Para invocarla por la API hay que exponer el esquema `spike` en
  `api.schemas`; como alternativa equivalente, un envoltorio mínimo en `public` que solo llama a
  la función. **Decisión pendiente del CTO** (ver §6).

### 4.3 Idempotencia (T4, T5, T6)

- Restricción `unique (idempotency_key)` (ya en el esquema preparado; verificado en §7).
- La función hace `insert ... on conflict (idempotency_key) do nothing` y después lee la fila:
  - si no existía → inserta y devuelve el acuse;
  - si existía con el mismo `id`, el mismo dispositivo y la misma huella `content_sha256` →
    devuelve **el mismo acuse** (reintento legítimo);
  - si existía con otro `id`, otro dispositivo u otra huella → error de conflicto, **sin acuse**.
- Acuse: `{ event_id, idempotency_key, received_at_server }`. La app solo pasa a
  `RECIBIDO_SERVIDOR` si coinciden `event_id` e `idempotency_key` (ya implementado y probado:
  `ReceiptValidator`, `SendResultPolicy`).
- `ENVIANDO` interrumpido vuelve a `PENDIENTE` al reabrir; el reintento es seguro por lo anterior.

### 4.4 Validación de entrada (T7, T10)

Parámetros tipados y cerrados (no se acepta JSON libre):

| Campo | Regla |
|---|---|
| `p_id`, `p_idempotency_key` | `uuid` |
| `p_created_at_device` | `timestamptz`; se guarda tal cual (hora del teléfono, A-17); no se usa para autorizar |
| `p_is_test` | debe ser `true` |
| `p_had_position` | `boolean` |
| `p_accuracy_bucket_m` | `null` o 5–5000 múltiplo de 5; `null` si no había posición |
| `p_position_age_ms` | `null` o 0–7 días; `null` si no había posición |
| `p_simulated_point_id` | `null` o `SIM-01`…`SIM-04` |

- **No hay ningún parámetro de coordenadas.** Las ubicaciones simuladas viajan como identificador
  de punto ficticio. Por construcción, el servidor no puede recibir coordenadas reales (PT-16).
- `content_sha256` lo calcula **la función** sobre la representación canónica de los campos, no
  el cliente.
- Límites de tamaño: los propios tipos; `api.max_rows = 1000` ya configurado.

### 4.5 Protección de credenciales (T8, T9)

- En la app solo la clave publicable de la instancia local, inyectada en tiempo de compilación
  desde un `.env` local no versionado. La clave secreta no existe en el cliente ni en el
  repositorio; un test de la app ya falla si aparece `sb_secret_`, `service_role` o
  `SUPABASE_*KEY` en el código JS.
- **Hallazgo T9 (alto):** Supabase local usa por defecto claves JWT de demostración que son
  públicas; con ellas cualquiera puede forjar un token, incluido uno de `service_role`.
  Mitigación propuesta: generar claves de firma locales propias (`auth.signing_keys_path`,
  fichero ignorado por Git) antes de habilitar el endpoint, y limitar el alcance de red (§4.6).
- `.env.example` conserva nombres antiguos (`EXPO_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`): propuesta de renombrarlos a `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  y retirar la variable secreta del ejemplo de cliente (C-012), en el PR que habilite la integración.

### 4.6 Red y transporte (T2, T11, T12)

- **Hallazgo T2 (alto):** el CLI de Supabase no documenta una opción para publicar los puertos
  solo en `127.0.0.1`; Docker puede publicarlos en todas las interfaces. Antes de la integración
  hay que **verificar** en el ordenador (`docker ps`, `netstat -ano`) a qué dirección quedan
  publicados 54321–54323 y, si es `0.0.0.0`, bloquear en el Firewall de Windows las conexiones
  entrantes a esos puertos. Sin esa verificación no se debe arrancar la integración.
- Tráfico HTTP en claro solo dentro del túnel USB hacia `127.0.0.1`. La app limitaría el tráfico
  en claro a `127.0.0.1` mediante `network_security_config` (todo lo demás, prohibido).
- Depuración USB activa solo durante las sesiones de prueba; revocar las autorizaciones de ADB
  al terminar. `adb reverse --remove-all` al acabar cada sesión.

### 4.7 Logs y retención (T10)

- El payload no contiene coordenadas ni datos personales. No se activa `log_statement` en
  PostgreSQL. Studio sin asistente de IA (ya configurado).
- Al terminar la prueba: `supabase stop --no-backup` y borrado de volúmenes (plan §6).

## 5. Riesgos encontrados

| ID | Riesgo | Severidad | Mitigación | Estado |
|---|---|---|---|---|
| R1 | Claves JWT de demostración conocidas (T9) | Alta | Claves de firma locales propias, no versionadas | Pendiente (requisito para levantar A-08) |
| R2 | Puertos publicados en todas las interfaces (T2) | Alta | Verificación + regla de firewall | Pendiente (requisito) |
| R3 | Apps del teléfono acceden al túnel (T1) | Media | Auth anónima + lista de dispositivos + función única | Diseño propuesto |
| R4 | Reutilización de clave con otro contenido (T5) | Media | Huella en servidor + conflicto sin acuse | Diseño propuesto; columna ya preparada |
| R5 | Confirmación falsa (T6) | Alta | Validación del acuse en la app | **Implementado y probado** |
| R6 | Coordenadas en el servidor (T10) | Alta | Sin parámetros ni columnas de coordenadas | **Esquema preparado y verificado** |
| R7 | Tráfico en claro (T11) | Baja | Solo loopback por USB; `network_security_config` restrictivo | Diseño propuesto |
| R8 | Depuración USB (T12) | Media | Solo durante sesiones; revocar al final | Procedimiento |
| R9 | Token de refresco en el teléfono | Baja | Cifrado con Keystore; revocación en servidor | Diseño propuesto |

## 6. Decisiones que se piden al CTO

1. Aprobar la opción C (Auth anónima + `spike.test_devices`) o elegir otra.
2. Exponer `spike` en `api.schemas` solo para la función, o usar un envoltorio en `public`.
3. Aprobar que las ubicaciones simuladas viajen como identificador de punto ficticio, sin coordenadas.
4. Aprobar R1 y R2 como requisitos previos a habilitar el endpoint.
5. Aprobar el renombrado de variables de `.env.example` (C-012).

Hasta esa aprobación: sin función de recepción, sin Auth anónima, sin cliente HTTP en la app.

## 7. Qué está preparado (sin endpoint)

- `backend/supabase/supabase/config.jsonc` (CLI 3.5.0): solo local; sin realtime, storage,
  correo, Edge Functions, analítica ni IA; altas desactivadas; `spike` no expuesto.
- `backend/supabase/supabase/migrations/20261206120000_spike_schema.sql`: esquema `spike` con
  `test_devices` y `sos_events`, RLS forzado sin políticas y sin permisos para `anon` ni
  `authenticated`. Sin columnas de coordenadas.
- `backend/supabase/scripts/verify-spike-schema.sh`: aplica la migración en un PostgreSQL 17
  desechable y comprueba duplicados, `is_test`, puntos ficticios, coherencia de posición,
  etiquetas funcionales y denegación de acceso a `anon`/`authenticated`. Ejecutado el
  2026-12-06 en el entorno de Claude: 7 rechazos esperados y 1 fila válida.

`supabase start` completo **no** se ha ejecutado en el entorno de Claude (la red bloquea las
imágenes de `ghcr.io`); se ejecutará en el ordenador local cuando se autorice la integración.

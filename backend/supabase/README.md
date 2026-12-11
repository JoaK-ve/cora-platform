# backend/supabase

Backend Supabase independiente y exclusivo de CORA (D-007, D-008). **Solo local** (A-10): nunca
`supabase link` ni puertos expuestos fuera del equipo: la red Docker `cora_local` los limita a
`127.0.0.1` (R2, `scripts/supabase-local.mjs`). Datos siempre ficticios.

## Estado: I1 del circuito SOS (aprobado por el CTO el 2026-12-08)

- `supabase/migrations/20261208100000_sos_core.sql`: familias, miembros, permisos, personas
  protegidas, dispositivos, alertas SOS, pulsaciones, historial y auditoría. RLS y operaciones.
- `supabase/tests/`: pgTAP. Se ejecutan en CI (job «Base de datos»).

## I2: OTP de familiares y emparejamiento de CORA Protegido

- `supabase/migrations/20261208110000_auth_pairing.sql`: `create_workspace`, `create_protected_person`,
  `create_pairing_code`, `revoke_device` (familiares) y `check_pairing_code`, `redeem_pairing_code`
  (solo `service_role`). Tabla `pairing_codes` (solo hash, sin acceso desde la API).
- `supabase/functions/pair-device`: canjea el código, crea la cuenta técnica del teléfono en el
  servidor y devuelve la primera sesión. La contraseña se descarta; el teléfono guarda solo el
  refresh token (cifrado con Keystore cuando se conecte la app, I5).
- Auth: OTP de 6 cifras por correo (10 min), sesiones de 15 min con rotación de refresh token,
  confirmación de correo obligatoria para contraseñas, sin Auth anónima.
- Revocar un dispositivo: `revoked_at`, cierre de sesiones y cuenta bloqueada. Un token aún
  vigente no sirve porque cada política y operación comprueba `revoked_at`.
- `tests-integration/`: OTP real (Mailpit), emparejamiento, refresh y revocación por HTTP.

## I3: escalado SOS y notificaciones simuladas

- `supabase/migrations/20261208120000_escalation_outbox.sql`:
  - `notification_outbox`: un aviso por alerta, destinatario y motivo (`sos_created`,
    `escalation_first`, `escalation_admin`), creado en la misma transacción que la alerta o el
    escalado. Estados `pending` → `processed`.
  - `notification_attempts`: historial de intentos (solo INSERT) con resultado SIMULADO
    (`simulated_accepted`, `skipped_alert_closed`, `skipped_recipient_revoked`). Nada significa
    «entregado».
  - `private.process_escalations()` y `private.process_outbox()`: `FOR UPDATE SKIP LOCKED`,
    idempotentes. pg_cron los ejecuta cada 10 s en local.
  - `private.now()`: reloj controlable con `set local cora.clock_offset_seconds = N` (tests).
- `tests/04_escalation_test.sql` y `tests-integration/escalation-concurrency.test.ts` (dos
  sesiones reales con `psql`).

Fuera de I2: invitaciones de familiares, escalado y outbox (I3), conexión de apps (I4/I5,
bloqueados por A-08), push (I6). Sin teléfonos, sin GPS, sin Firebase.

## Uso local

Requiere Docker y Supabase CLI 3.5.0. **Siempre en la red `cora_local` (R2):** publica los puertos
solo en `127.0.0.1`. Desde la raíz del repositorio:

```sh
node scripts/supabase-local.mjs start      # red cora_local + DB, API, Auth, Mailpit y Edge Functions + verificación de puertos
node scripts/supabase-local.mjs test       # pgTAP (supabase test db --network-id cora_local)
node scripts/supabase-local.mjs verificar  # ningún puerto fuera de 127.0.0.1 (si no, para Supabase)
node scripts/supabase-local.mjs stop       # para (conserva los datos)
node scripts/supabase-local.mjs reset      # BORRA los datos de prueba y vuelve a verificar
(cd backend/supabase && SUPABASE_NETWORK_ID=cora_local supabase db lint)
# Integración: exportar API_URL, ANON_KEY, SERVICE_ROLE_KEY y MAILPIT_URL de `node scripts/supabase-local.mjs status -o env`
# como SUPABASE_API_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY y MAILPIT_URL.
pnpm test:backend
```

## Reglas del esquema

- **Sin coordenadas.** La ubicación es `sim_location_code` (`SIM-01…04`). Un test falla si aparece
  una columna con nombre de coordenada o de tipo geométrico.
- **Solo pruebas.** `sos_events.is_drill` es siempre `true` (CHECK).
- **Los clientes solo leen** (RLS). Toda escritura pasa por funciones `SECURITY DEFINER` con
  `search_path` vacío. `anon` no tiene acceso a nada.
- **Una alerta activa por persona protegida** (índice único parcial). Las pulsaciones repetidas se
  suman a la alerta activa (`press_count`, evento `repeated_press`) sin mover sus temporizadores.
- **Idempotencia:** único `(device_id, idempotency_key)` en `sos_presses`; reenviar devuelve lo mismo.
- **Solo INSERT** en `sos_presses`, `sos_event_updates` y `audit_logs` (triggers).
- **Ajustes configurables** en `private.settings`: escalado 120 s / 300 s, límite 5 pulsaciones
  por dispositivo cada 600 s.

## Diagrama ER

```mermaid
erDiagram
  workspaces ||--o{ workspace_members : tiene
  workspace_members ||--o{ member_permissions : concede
  workspace_members ||--o| protected_people : es
  protected_people ||--o{ devices : usa
  protected_people ||--o{ sos_events : origina
  devices ||--o{ sos_presses : envia
  sos_events ||--o{ sos_presses : agrupa
  sos_events ||--o{ sos_event_updates : historial
  workspaces ||--o{ audit_logs : registra
```

## Matriz de acceso (rol `authenticated`; todo lo demás denegado)

| Tabla / operación | Admin | Cuidador con `receive_sos` | Cuidador sin permiso | Protegida | Otra familia / revocado |
|---|---|---|---|---|---|
| `workspaces`, `workspace_members`, `protected_people` (leer) | Sí | Sí | Sí | Sí | No |
| `member_permissions` (leer) | Todos | Los suyos | Los suyos | Los suyos | No |
| `devices` (leer) | Sí | No | No | Los suyos | No |
| `sos_events`, `sos_presses`, `sos_event_updates` (leer) | Si tiene `receive_sos` | Sí | No | Las suyas | No |
| `audit_logs` (leer) | Sí | No | No | No | No |
| `create_sos` | No | No | No | Con su dispositivo no revocado | No |
| `cancel_sos` (solo `received`) | No | No | No | Sí | No (`not_found`) |
| `accept_sos` (solo `received`) | Si tiene `receive_sos` | Sí | No (`not_found`) | No | No (`not_found`) |
| `resolve_sos` (solo `accepted`) | Sí | Si la aceptó | No | No | No (`not_found`) |

Errores: `28000 not_authenticated`, `42501 forbidden`, `P0002 not_found` (no revela si la alerta
existe), `55000 invalid_transition`, `22023 invalid_input`.

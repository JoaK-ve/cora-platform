# backend/supabase

Backend Supabase independiente y exclusivo de CORA (D-007, D-008). **Solo local** (A-10): nunca
`supabase link` ni puertos expuestos fuera del equipo. Datos siempre ficticios.

## Estado: I1 del circuito SOS (aprobado por el CTO el 2026-12-08)

- `supabase/migrations/20261208100000_sos_core.sql`: familias, miembros, permisos, personas
  protegidas, dispositivos, alertas SOS, pulsaciones, historial y auditoría. RLS y operaciones.
- `supabase/tests/`: pgTAP. Se ejecutan en CI (job «Base de datos»).
- Fuera de I1: Auth OTP y emparejamiento (I2), escalado y outbox (I3), Realtime y conexión de
  apps (I4/I5, bloqueados por A-08), push (I6). Sin teléfonos, sin GPS, sin Firebase.

## Uso local

Requiere Docker y Supabase CLI 3.5.0.

```sh
cd backend/supabase
supabase db start      # solo PostgreSQL, aplica migraciones
supabase test db       # pgTAP
supabase db lint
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

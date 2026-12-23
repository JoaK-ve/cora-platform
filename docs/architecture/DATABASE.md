# CORA — Modelo de datos inicial

## Estado
Modelo conceptual preliminar. No aplicar migraciones de producción sin revisión de seguridad, constraints, índices, políticas RLS y estrategia de retención.

## Principios
- PostgreSQL es la fuente de verdad.
- PostGIS para consultas geoespaciales.
- UUID para identificadores internos.
- Timestamps UTC (`timestamptz`).
- Cada dato de negocio debe tener contexto de espacio (`workspace_id`) cuando corresponda.
- No almacenar más datos personales de los necesarios.
- Las ubicaciones y eventos SOS requieren acceso restringido y retención limitada.

## Entidades propuestas

### `profiles`
Perfil mínimo vinculado a `auth.users`.
- `id` UUID, PK/FK a auth.users.
- `display_name` opcional.
- `created_at`, `updated_at`.

Evitar almacenar datos sanitarios en esta tabla.

### `workspaces`
Espacio familiar/organizativo.
- `id` UUID.
- `name`.
- `created_by`.
- `created_at`, `updated_at`.

### `workspace_members`
Relación de usuarios con espacios.
- `id` UUID.
- `workspace_id`.
- `user_id`.
- `role` (enum controlado).
- `status`.
- `joined_at`.

Constraint único para evitar membresías duplicadas por usuario/espacio.

### `protected_people`
Persona cuya ubicación/estado se comparte.
- `id` UUID.
- `workspace_id`.
- `profile_user_id` nullable si la persona no tiene cuenta propia.
- `display_name`.
- `status`.
- `created_at`, `updated_at`.

La relación entre persona protegida y usuario autenticado debe ser explícita y autorizada.

### `devices`
Dispositivos registrados.
- `id` UUID.
- `workspace_id`.
- `user_id` o vínculo autorizado con persona protegida.
- `platform`.
- `device_label`.
- `last_seen_at`.
- `revoked_at`.
- `created_at`.

No guardar tokens push en texto accesible a usuarios. Diseñar almacenamiento y rotación de tokens con permisos restrictivos.

### `location_points`
Historial de posiciones sujeto a política de retención.
- `id` UUID.
- `workspace_id`.
- `protected_person_id`.
- `device_id`.
- `position` geography(Point, 4326).
- `captured_at`.
- `received_at`.
- `accuracy_m`.
- `source`.
- `metadata` estrictamente limitada y validada.

Índices geoespaciales y temporales según consultas reales. No almacenar historial indefinido.

### `latest_locations`
Puede ser una vista/materialización o tabla de estado derivada, solo si se justifica.
No duplicar sin necesidad el historial. Definir estrategia de consistencia antes de implementarla.

### `sos_events`
- `id` UUID.
- `workspace_id`.
- `protected_person_id`.
- `device_id`.
- `created_at_device`.
- `received_at_server` nullable.
- `status`.
- `idempotency_key`.
- `location_point_id` nullable.
- `cancelled_at` nullable.
- `closed_at` nullable.

Estados técnicos mínimos a definir: local/pending, received, failed, cancelled. La entrega de notificaciones y atención humana se modelan aparte.

Correspondencia con la terminología común de estados de transmisión (C-011; detalle en `docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md` §4):

| Nombre conceptual en este modelo | Estado común | Nota |
|---|---|---|
| `local` | `LOCAL` | Solo existe en el dispositivo; el servidor no lo ve |
| `pending` | `PENDIENTE` | En el dispositivo; esperando envío o reintento |
| — (solo dispositivo) | `ENVIANDO` | Intento en curso sin confirmación; no se persiste en servidor |
| `received` | `RECIBIDO_SERVIDOR` | El servidor guardó el evento con ese `idempotency_key`. No implica entrega, lectura ni atención |
| `failed` | `FALLIDO` | Error que impide continuar el envío según las reglas documentadas |
| `cancelled` | — | No es un estado de transmisión: es el ciclo de vida del evento (`cancelled_at`), registrado también en `sos_event_updates`. Cómo se registra la cancelación en la prueba (por ejemplo, como evento nuevo) es una propuesta pendiente de decisión |

`ANTIGUO` es solo una etiqueta del entorno de pruebas para eventos en `PENDIENTE` durante más de 24 h (A-17); no se aplica a `ENVIANDO`, no es un estado de este modelo, no significa entrega ni define retención. Los nombres internos definitivos se fijarán al diseñar el esquema.

### `sos_event_updates`
Registro cronológico inmutable de cambios relevantes:
- `id` UUID.
- `workspace_id`.
- `sos_event_id`.
- `actor_user_id` nullable.
- `event_type`.
- `created_at`.
- `details` JSONB limitado y sin secretos.

### `notification_deliveries`
Registro de intentos por canal y destinatario:
- `id` UUID.
- `workspace_id`.
- `sos_event_id`.
- `recipient_user_id`.
- `channel`.
- `provider_message_id` nullable.
- `status`.
- `attempted_at`.
- `confirmed_at` nullable.
- `failure_code` nullable.

No interpretar aceptación por proveedor como lectura humana.

### `wellbeing_checkins`
- `id` UUID.
- `workspace_id`.
- `protected_person_id`.
- `created_at`.
- `source`.
- `note` opcional y limitada.

No respuesta no equivale automáticamente a emergencia.

### `medications`, `medication_doses` y `medication_clocks` (0.9.0)
- `medications`: pauta por persona protegida (nombre, dosis en texto libre, horas locales, días como máscara de bits lunes = 1, pausa, activada, borrado lógico). Desde 0.10.0, `starts_on` / `ends_on` (los dos incluidos, fecha local; vacíos = de por vida). Solo cambia con `save_medications` (varias a la vez, todas o ninguna), `save_medication` (app 0.9.0; no toca las fechas) y `set_medication_state`, que exigen gestionar miembros.
- `medication_doses`: una fila por medicina, día y hora local, con `due_at`, `deadline_at` (30 min, ajuste `medication_response_minutes`), `taken_at` y `missed_at`. Copia el nombre y la dosis para que el historial no cambie al editar la pauta. Se borra a los 90 días.
- `medication_clocks`: zona horaria que declara el teléfono de la persona protegida.

`private.process_medications()` (pg_cron, cada minuto) crea las tomas de su hora, manda el aviso de respaldo al teléfono y, pasado el plazo, un solo aviso por toma a la familia. «Sin confirmar» no significa «no tomada».

### `audit_logs`
Registro de acciones sensibles:
- `id` UUID.
- `workspace_id`.
- `actor_user_id` nullable.
- `action`.
- `resource_type`.
- `resource_id`.
- `created_at`.
- `metadata` minimizada.

No registrar coordenadas completas en auditoría salvo necesidad aprobada.

## Reglas de seguridad obligatorias
1. RLS habilitada en todas las tablas expuestas.
2. Políticas explícitas de lectura/escritura por membresía y rol.
3. No confiar en `workspace_id` enviado por el cliente sin validar membresía.
4. Las operaciones sensibles se realizan mediante funciones/servicios con autorización explícita.
5. La clave secreta de Supabase (`sb_secret_…`, o la antigua service role key) nunca llega al cliente. En el cliente solo puede usarse la clave publicable (`sb_publishable_…`, antes `anon`), cuya protección depende de RLS (C-012).
6. Pruebas negativas de aislamiento entre dos workspaces.
7. Retención y borrado verificable de ubicaciones.
8. Índices y restricciones para idempotencia de SOS.

## Antes de migrar
El implementador debe producir:
- Diagrama ER.
- Matriz tabla/rol/operación.
- Políticas RLS explicadas.
- Índices y constraints.
- Plan de retención.
- Tests de acceso cruzado.
Solicitar revisión del CTO antes de aplicar migraciones a cualquier entorno compartido.

-- CORA · Prueba técnica Android · Esquema `spike` (A-09). SOLO Supabase local (F-005).
--
-- Estado: preparado para la integración. NO incluye la función ni el endpoint de recepción SOS:
-- A-08 tiene la revisión de seguridad pendiente de aprobación del CTO
-- (docs/security/A-08_SECURITY_REVIEW.md). Sin políticas RLS: ningún rol de la API (anon,
-- authenticated) puede leer ni escribir. El esquema no figura en `api.schemas`.
--
-- Privacidad (A-04): no hay columnas de coordenadas. Las ubicaciones simuladas se referencian
-- por el identificador de un punto del conjunto ficticio de la app (SIM-01…SIM-04).

create schema if not exists spike;

revoke all on schema spike from public;
revoke all on schema spike from anon, authenticated;

-- Dispositivos de prueba registrados a mano por el operador. Identificador funcional, sin nombres.
create table spike.test_devices (
  device_id uuid primary key,
  label text not null unique check (label ~ '^HONOR-[0-9]{1,2}$'),
  registered_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- Eventos SOS de prueba recibidos. Exactamente una fila por idempotency_key (PT-12).
create table spike.sos_events (
  id uuid primary key,
  idempotency_key uuid not null unique,
  device_id uuid not null references spike.test_devices (device_id),
  is_test boolean not null check (is_test),
  created_at_device timestamptz not null,
  received_at_server timestamptz not null default now(),
  had_position boolean not null,
  accuracy_bucket_m integer check (accuracy_bucket_m between 5 and 5000 and accuracy_bucket_m % 5 = 0),
  position_age_ms bigint check (position_age_ms between 0 and 604800000),
  simulated_point_id text check (simulated_point_id in ('SIM-01', 'SIM-02', 'SIM-03', 'SIM-04')),
  -- Huella del contenido canónico del evento: detecta la reutilización de una clave con otro contenido.
  content_sha256 bytea not null check (octet_length(content_sha256) = 32),
  check (had_position or (accuracy_bucket_m is null and position_age_ms is null))
);

create index sos_events_device_idx on spike.sos_events (device_id);

alter table spike.test_devices enable row level security;
alter table spike.test_devices force row level security;
alter table spike.sos_events enable row level security;
alter table spike.sos_events force row level security;

revoke all on all tables in schema spike from public, anon, authenticated;
revoke all on all sequences in schema spike from public, anon, authenticated;
revoke all on all functions in schema spike from public, anon, authenticated;
alter default privileges in schema spike revoke all on tables from public, anon, authenticated;
alter default privileges in schema spike revoke all on functions from public, anon, authenticated;

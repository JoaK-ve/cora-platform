-- Comprobaciones del esquema `spike` sobre un PostgreSQL desechable (sin datos reales).
-- Uso: ver verify-spike-schema.sh. Cada bloque marcado «debe fallar» debe dar ERROR.
\set ON_ERROR_STOP 1
insert into spike.test_devices (device_id, label) values ('00000000-0000-4000-8000-000000000001', 'HONOR-1');
insert into spike.sos_events (id, idempotency_key, device_id, is_test, created_at_device, had_position, accuracy_bucket_m, position_age_ms, content_sha256)
values (gen_random_uuid(), '11111111-1111-4111-8111-111111111111', '00000000-0000-4000-8000-000000000001', true, now(), true, 15, 4000, decode(repeat('ab', 32), 'hex'));
\set ON_ERROR_STOP 0
\echo 'debe fallar: duplicado por idempotency_key'
insert into spike.sos_events (id, idempotency_key, device_id, is_test, created_at_device, had_position, content_sha256)
values (gen_random_uuid(), '11111111-1111-4111-8111-111111111111', '00000000-0000-4000-8000-000000000001', true, now(), false, decode(repeat('ab', 32), 'hex'));
\echo 'debe fallar: evento que no es de prueba'
insert into spike.sos_events (id, idempotency_key, device_id, is_test, created_at_device, had_position, content_sha256)
values (gen_random_uuid(), gen_random_uuid(), '00000000-0000-4000-8000-000000000001', false, now(), false, decode(repeat('ab', 32), 'hex'));
\echo 'debe fallar: punto simulado fuera del conjunto ficticio'
insert into spike.sos_events (id, idempotency_key, device_id, is_test, created_at_device, had_position, simulated_point_id, content_sha256)
values (gen_random_uuid(), gen_random_uuid(), '00000000-0000-4000-8000-000000000001', true, now(), false, 'SIM-99', decode(repeat('ab', 32), 'hex'));
\echo 'debe fallar: precisión sin posición'
insert into spike.sos_events (id, idempotency_key, device_id, is_test, created_at_device, had_position, accuracy_bucket_m, content_sha256)
values (gen_random_uuid(), gen_random_uuid(), '00000000-0000-4000-8000-000000000001', true, now(), false, 10, decode(repeat('ab', 32), 'hex'));
\echo 'debe fallar: etiqueta de dispositivo no funcional'
insert into spike.test_devices (device_id, label) values (gen_random_uuid(), 'Movil personal');
\echo 'debe fallar: anon y authenticated no acceden al esquema'
set role anon;
select count(*) from spike.sos_events;
reset role;
set role authenticated;
select count(*) from spike.sos_events;
reset role;
\echo 'filas en spike.sos_events (debe ser 1):'
select count(*) from spike.sos_events;

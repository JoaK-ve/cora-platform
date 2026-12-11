-- I1 · Circuito SOS: aislamiento entre familias, autorización, idempotencia, agrupación,
-- límite de pulsaciones, transiciones de estado y auditoría. Datos ficticios.
begin;
create extension if not exists pgtap with schema extensions;
select plan(62);

-- ------------------------------------------------------------------ Datos ficticios
-- Familia 1: A admin (receive_sos), B cuidador (receive_sos), C cuidador sin permiso,
--            R cuidador revocado (tenía receive_sos), P protegida. Dispositivos D1 y D1x (revocado).
-- Familia 2: A2 admin (receive_sos), P2 protegida. Dispositivo D2.
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'familiar-a@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b1', 'familiar-b@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c1', 'familiar-c@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d1', 'familiar-r@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e1', 'protegida-1@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a2', 'familiar-a2@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e2', 'protegida-2@ejemplo.test', 'authenticated', 'authenticated');

insert into public.workspaces (id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Familia ficticia 1'),
  ('10000000-0000-0000-0000-000000000002', 'Familia ficticia 2');

insert into public.workspace_members (id, workspace_id, user_id, role, status, display_name) values
  ('20000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'admin', 'active', 'Familiar A'),
  ('20000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', 'caregiver', 'active', 'Familiar B'),
  ('20000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', 'caregiver', 'active', 'Familiar C'),
  ('20000000-0000-0000-0000-0000000000d1', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d1', 'caregiver', 'revoked', 'Familiar R'),
  ('20000000-0000-0000-0000-0000000000e1', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e1', 'protected', 'active', 'Persona protegida 1'),
  ('20000000-0000-0000-0000-0000000000a2', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2', 'admin', 'active', 'Familiar A2'),
  ('20000000-0000-0000-0000-0000000000e2', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000e2', 'protected', 'active', 'Persona protegida 2');

insert into public.member_permissions (member_id, capability) values
  ('20000000-0000-0000-0000-0000000000a1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000000a1', 'manage_members'),
  ('20000000-0000-0000-0000-0000000000b1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000000d1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000000a2', 'receive_sos');

insert into public.protected_people (id, workspace_id, member_id, display_name) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-0000000000e1', 'Persona protegida 1'),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-0000000000e2', 'Persona protegida 2');

insert into public.devices (id, workspace_id, protected_person_id, user_id, platform, revoked_at) values
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e1', 'android', null),
  ('40000000-0000-0000-0000-00000000001f', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000e1', 'android', now()),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000e2', 'android', null);

-- Sesión simulada: rol authenticated con el sub del usuario (equivalente a un JWT de Supabase Auth).
create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.login(uuid) to authenticated, anon;
create temp table ids (name text primary key, id uuid);
grant all on ids to authenticated;

-- ------------------------------------------------------------------ Autenticación
set local role anon;
select throws_ok(
  $$ select public.create_sos('40000000-0000-0000-0000-000000000001', gen_random_uuid(), 'SIM-01', now()) $$,
  '42501', null, 'anon no puede crear alertas');

set local role authenticated;
select set_config('request.jwt.claims', '', true);
select throws_ok(
  $$ select public.create_sos('40000000-0000-0000-0000-000000000001', gen_random_uuid(), 'SIM-01', now()) $$,
  '28000', 'not_authenticated', 'Sin sesión no se puede crear una alerta');

-- ------------------------------------------------------------------ Creación e idempotencia
select pg_temp.login('00000000-0000-0000-0000-0000000000e1');
select throws_ok(
  $$ select public.create_sos('40000000-0000-0000-0000-00000000001f', gen_random_uuid(), 'SIM-01', now()) $$,
  '42501', 'forbidden', 'Un dispositivo revocado no puede crear alertas');
select throws_ok(
  $$ select public.create_sos('40000000-0000-0000-0000-000000000002', gen_random_uuid(), 'SIM-01', now()) $$,
  '42501', 'forbidden', 'P no puede usar el dispositivo de otra familia');
select throws_ok(
  $$ select public.create_sos('40000000-0000-0000-0000-000000000001', gen_random_uuid(), 'SIM-01', now() + interval '1 hour') $$,
  '22023', 'invalid_input', 'Se rechaza una hora de dispositivo en el futuro');

insert into ids
select 'alert1', (public.create_sos('40000000-0000-0000-0000-000000000001',
  '50000000-0000-0000-0000-000000000001', 'SIM-02', now() - interval '10 seconds') ->> 'alert_id')::uuid;
select ok((select id from ids where name = 'alert1') is not null, 'P crea la alerta 1');

select is(
  public.create_sos('40000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'SIM-02', now()),
  jsonb_build_object('result', 'duplicate', 'alert_id', (select id from ids where name = 'alert1'),
                     'status', 'received', 'press_count', 1),
  'Reenviar la misma pulsación devuelve la misma alerta sin duplicar');

select is(
  public.create_sos('40000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000002', 'SIM-03', now()),
  jsonb_build_object('result', 'grouped', 'alert_id', (select id from ids where name = 'alert1'),
                     'status', 'received', 'press_count', 2),
  'Una pulsación nueva con alerta activa se agrupa en ella');

select is(
  public.create_sos('40000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000002', 'SIM-03', now()) ->> 'result',
  'duplicate', 'Reenviar la pulsación agrupada tampoco duplica');

select is((select count(*)::int from public.sos_events), 1, 'Solo existe una alerta para P');
select is((select count(*)::int from public.sos_presses where sos_event_id = (select id from ids where name = 'alert1')),
  2, 'Se registran 2 pulsaciones distintas, no 4 envíos');
select is((select press_count from public.sos_events where id = (select id from ids where name = 'alert1')),
  2, 'press_count refleja las pulsaciones reales');
select is(
  (select escalation_first_at - received_at from public.sos_events where id = (select id from ids where name = 'alert1')),
  interval '120 seconds', 'Temporizador fijado al crear (120 s) y no reiniciado por la pulsación repetida');
select is(
  (select sim_location_code::text from public.sos_events where id = (select id from ids where name = 'alert1')),
  'SIM-02', 'La ubicación de la alerta es la simulada de la primera pulsación');

-- ------------------------------------------------------------------ Aislamiento entre familias
select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
select is((select count(*)::int from public.sos_events), 0, 'Familia 2 no ve alertas de la familia 1');
select is((select count(*)::int from public.sos_event_updates), 0, 'Familia 2 no ve el historial de la familia 1');
select is((select count(*)::int from public.sos_presses), 0, 'Familia 2 no ve pulsaciones de la familia 1');
select is((select count(*)::int from public.workspaces), 1, 'Familia 2 solo ve su familia');
select is((select count(*)::int from public.workspace_members), 2, 'Familia 2 solo ve sus miembros');
select is((select count(*)::int from public.devices), 1, 'Familia 2 solo ve su dispositivo');
select is((select count(*)::int from public.audit_logs), 0, 'Familia 2 no ve la auditoría de la familia 1');
select throws_ok(format('select public.accept_sos(%L)', (select id from ids where name = 'alert1')),
  'P0002', 'not_found', 'Familia 2 no puede aceptar alertas de la familia 1');
select throws_ok(format('select public.resolve_sos(%L, %L)', (select id from ids where name = 'alert1'), 'attended'),
  'P0002', 'not_found', 'Familia 2 no puede resolver alertas de la familia 1');

select pg_temp.login('00000000-0000-0000-0000-0000000000e2');
select throws_ok(format('select public.cancel_sos(%L)', (select id from ids where name = 'alert1')),
  'P0002', 'not_found', 'La protegida de la familia 2 no puede cancelar alertas de la familia 1');

-- ------------------------------------------------------------------ Autorización dentro de la familia
select pg_temp.login('00000000-0000-0000-0000-0000000000c1');
select is((select count(*)::int from public.sos_events), 0, 'Un familiar sin receive_sos no ve alertas');
select throws_ok(format('select public.accept_sos(%L)', (select id from ids where name = 'alert1')),
  'P0002', 'not_found', 'Un familiar sin receive_sos no puede aceptar');

select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
select is((select count(*)::int from public.sos_events), 0, 'Un familiar revocado no ve alertas');
select is((select count(*)::int from public.workspace_members), 0, 'Un familiar revocado no ve la familia');
select throws_ok(format('select public.accept_sos(%L)', (select id from ids where name = 'alert1')),
  'P0002', 'not_found', 'Un familiar revocado no puede aceptar');

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from public.devices), 0, 'Un cuidador no ve los dispositivos de la protegida');
select is((select count(*)::int from public.audit_logs), 0, 'Un cuidador no ve la auditoría');
select throws_ok(
  $$ select public.create_sos('40000000-0000-0000-0000-000000000001', gen_random_uuid(), 'SIM-01', now()) $$,
  '42501', 'forbidden', 'Un cuidador no puede crear alertas con el dispositivo de la protegida');
select throws_ok(format('select public.cancel_sos(%L)', (select id from ids where name = 'alert1')),
  '42501', 'forbidden', 'Solo la protegida puede cancelar');
select throws_ok(format('select public.resolve_sos(%L, %L)', (select id from ids where name = 'alert1'), 'attended'),
  '42501', 'forbidden', 'No se puede resolver una alerta que uno no ha aceptado');
select throws_ok(
  format($$ update public.sos_events set status = 'resolved' where id = %L $$, (select id from ids where name = 'alert1')),
  '42501', null, 'Los clientes no pueden modificar alertas directamente');
select throws_ok(
  $$ insert into public.sos_event_updates (workspace_id, sos_event_id, event_type)
     values ('10000000-0000-0000-0000-000000000001', gen_random_uuid(), 'accepted') $$,
  '42501', null, 'Los clientes no pueden escribir en el historial directamente');

select pg_temp.login('00000000-0000-0000-0000-0000000000e1');
select throws_ok(format('select public.accept_sos(%L)', (select id from ids where name = 'alert1')),
  '42501', 'forbidden', 'La protegida no puede aceptar su propia alerta');

-- ------------------------------------------------------------------ Transiciones de estado
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is(public.accept_sos((select id from ids where name = 'alert1')) ->> 'status', 'accepted',
  'B acepta la alerta');

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select throws_ok(format('select public.accept_sos(%L)', (select id from ids where name = 'alert1')),
  '55000', 'invalid_transition', 'Una alerta aceptada no se puede volver a aceptar (gana el primero)');
select is((select accepted_by from public.sos_events where id = (select id from ids where name = 'alert1')),
  '00000000-0000-0000-0000-0000000000b1'::uuid, 'Todos ven quién la atiende');

select pg_temp.login('00000000-0000-0000-0000-0000000000e1');
select throws_ok(format('select public.cancel_sos(%L)', (select id from ids where name = 'alert1')),
  '55000', 'invalid_transition', 'No se puede cancelar una alerta ya aceptada');

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is(public.resolve_sos((select id from ids where name = 'alert1'), 'false_alarm') ->> 'status', 'resolved',
  'Quien aceptó la resuelve');
select throws_ok(format('select public.resolve_sos(%L, %L)', (select id from ids where name = 'alert1'), 'attended'),
  '55000', 'invalid_transition', 'Una alerta resuelta no se puede volver a resolver');

select is(
  (select array_agg(event_type::text order by created_at) from public.sos_event_updates
   where sos_event_id = (select id from ids where name = 'alert1')),
  array['created', 'repeated_press', 'accepted', 'resolved'],
  'El historial conserva creación, pulsación repetida, aceptación y resolución');

-- Nueva alerta tras resolver; la protegida la cancela.
select pg_temp.login('00000000-0000-0000-0000-0000000000e1');
insert into ids
select 'alert2', (public.create_sos('40000000-0000-0000-0000-000000000001',
  '50000000-0000-0000-0000-000000000003', 'SIM-01', now()) ->> 'alert_id')::uuid;
select isnt((select id from ids where name = 'alert2'), (select id from ids where name = 'alert1'),
  'Tras resolver, una pulsación nueva crea otra alerta');
select is(public.cancel_sos((select id from ids where name = 'alert2')) ->> 'status', 'cancelled',
  'La protegida cancela antes de que alguien acepte');

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select throws_ok(format('select public.accept_sos(%L)', (select id from ids where name = 'alert2')),
  '55000', 'invalid_transition', 'Una alerta cancelada no se puede aceptar');
select throws_ok(format('select public.resolve_sos(%L, %L)', (select id from ids where name = 'alert2'), 'attended'),
  '55000', 'invalid_transition', 'Una alerta cancelada no se puede resolver');
select ok((select count(*) from public.audit_logs) = 6, 'El administrador ve la auditoría de su familia');

-- ------------------------------------------------------------------ Límite de pulsaciones
-- Pulsaciones distintas de D1 hasta ahora: 3. Dos más llegan al límite (5 en 10 min).
select pg_temp.login('00000000-0000-0000-0000-0000000000e1');
insert into ids
select 'alert3', (public.create_sos('40000000-0000-0000-0000-000000000001',
  '50000000-0000-0000-0000-000000000004', 'SIM-01', now()) ->> 'alert_id')::uuid;
select public.create_sos('40000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000005', 'SIM-01', now());
select is(
  public.create_sos('40000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000006', 'SIM-01', now()),
  jsonb_build_object('result', 'rate_limited', 'alert_id', (select id from ids where name = 'alert3'),
                     'status', 'received', 'press_count', 2),
  'La 6.ª pulsación en 10 min se registra como limitada y no cambia la alerta');
select is(
  (select count(*)::int from public.sos_event_updates
   where sos_event_id = (select id from ids where name = 'alert3') and event_type = 'rate_limited'),
  1, 'La pulsación limitada queda en el historial');

reset role;
update private.settings set value = 10 where key = 'press_rate_limit_count';
set local role authenticated;
select is(
  public.create_sos('40000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000007', 'SIM-01', now()) ->> 'result',
  'grouped', 'El límite es configurable');

-- Desbloqueo y no prolongación (familia 2, dispositivo D2). Como propietario se simulan pulsaciones
-- antiguas: 5 válidas fuera de la ventana (hace 11 min) y 5 limitadas dentro (hace 2 min).
reset role;
update private.settings set value = 5 where key = 'press_rate_limit_count';
insert into public.sos_presses (workspace_id, device_id, idempotency_key, created_at_device, received_at, rate_limited)
select '10000000-0000-0000-0000-000000000002'::uuid, '40000000-0000-0000-0000-000000000002'::uuid, gen_random_uuid(),
       now() - interval '11 minutes', now() - interval '11 minutes', false from generate_series(1, 5)
union all
select '10000000-0000-0000-0000-000000000002'::uuid, '40000000-0000-0000-0000-000000000002'::uuid, gen_random_uuid(),
       now() - interval '2 minutes', now() - interval '2 minutes', true from generate_series(1, 5);

set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000e2');
insert into ids
select 'alert4', (public.create_sos('40000000-0000-0000-0000-000000000002',
  '60000000-0000-0000-0000-000000000001', 'SIM-04', now()) ->> 'alert_id')::uuid;
select ok((select id from ids where name = 'alert4') is not null,
  'Expirada la ventana se desbloquea, y los intentos limitados recientes no prolongan el bloqueo');
select is(public.cancel_sos((select id from ids where name = 'alert4')) ->> 'status', 'cancelled',
  'P2 cancela la alerta (queda sin alerta activa)');

-- 4 pulsaciones válidas más dentro de la ventana: 5 válidas en total, límite alcanzado.
reset role;
insert into public.sos_presses (workspace_id, device_id, idempotency_key, created_at_device, received_at)
select '10000000-0000-0000-0000-000000000002'::uuid, '40000000-0000-0000-0000-000000000002'::uuid, gen_random_uuid(),
       now() - interval '1 minute', now() - interval '1 minute' from generate_series(1, 4);
set local role authenticated;

select is(
  public.create_sos('40000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000002', 'SIM-04', now()),
  jsonb_build_object('result', 'rate_limited', 'alert_id', null, 'status', null, 'press_count', null),
  'Limitada sin alerta activa: no se crea alerta ni se presenta como SOS recibido');
select is((select count(*)::int from public.sos_events where protected_person_id = '30000000-0000-0000-0000-000000000002'),
  1, 'Solo existe la alerta cancelada de P2');
select is(
  public.create_sos('40000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000002', 'SIM-04', now()) ->> 'result',
  'duplicate', 'Reenviar una pulsación limitada es idempotente');
select is(
  public.create_sos('40000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000003', 'SIM-04', now()) ->> 'result',
  'rate_limited', 'Sigue limitado mientras haya 5 pulsaciones válidas en la ventana');

reset role;
select is(
  (select count(*)::int from public.sos_presses
   where device_id = '40000000-0000-0000-0000-000000000002' and rate_limited and sos_event_id is null
     and received_at = now()),
  2, 'Los intentos limitados quedan registrados para auditoría');

-- ------------------------------------------------------------------ Integridad (como propietario)
reset role;
select throws_ok(
  format($$ insert into public.sos_events (workspace_id, protected_person_id, device_id, sim_location_code,
            created_at_device, escalation_first_at, escalation_admin_at)
            values ('10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001',
                    '40000000-0000-0000-0000-000000000001', 'SIM-01', now(), now(), now()) $$),
  '23505', null, 'Nunca hay dos alertas activas para la misma persona protegida');
select throws_ok($$ update public.sos_event_updates set event_type = 'cancelled' $$,
  '42501', 'append_only', 'El historial no se puede modificar');
select throws_ok($$ delete from public.audit_logs $$,
  '42501', 'append_only', 'La auditoría no se puede borrar');

select * from finish();
rollback;

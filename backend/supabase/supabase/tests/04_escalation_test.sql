-- I3 · Outbox transaccional, escalado 120/300 s con reloj controlado y procesado simulado.
-- Datos ficticios. La concurrencia real entre sesiones se prueba en tests-integration.
begin;
create extension if not exists pgtap with schema extensions;
select plan(39);

-- Familia: A admin (receive_sos), B cuidador (receive_sos), C cuidador sin permiso.
-- Dos personas protegidas (P1, P2) con un teléfono cada una (D1, D2).
insert into auth.users (id, email, aud, role, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'familiar-a@ejemplo.test', 'authenticated', 'authenticated', '{}'),
  ('00000000-0000-0000-0000-0000000000b1', 'familiar-b@ejemplo.test', 'authenticated', 'authenticated', '{}'),
  ('00000000-0000-0000-0000-0000000000c1', 'familiar-c@ejemplo.test', 'authenticated', 'authenticated', '{}'),
  ('00000000-0000-0000-0000-0000000000d1', 'device-1@devices.cora.invalid', 'authenticated', 'authenticated', '{"cora_kind":"device"}'),
  ('00000000-0000-0000-0000-0000000000d2', 'device-2@devices.cora.invalid', 'authenticated', 'authenticated', '{"cora_kind":"device"}');
insert into public.workspaces (id, name) values ('10000000-0000-0000-0000-000000000001', 'Familia ficticia');
insert into public.workspace_members (id, workspace_id, user_id, role, display_name) values
  ('20000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'admin', 'Familiar A'),
  ('20000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', 'caregiver', 'Familiar B'),
  ('20000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', 'caregiver', 'Familiar C');
insert into public.member_permissions (member_id, capability) values
  ('20000000-0000-0000-0000-0000000000a1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000000a1', 'manage_members'),
  ('20000000-0000-0000-0000-0000000000b1', 'receive_sos');
insert into public.protected_people (id, workspace_id, display_name) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Persona protegida 1'),
  ('30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Persona protegida 2');
insert into public.devices (id, workspace_id, protected_person_id, user_id, platform) values
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d1', 'android'),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000d2', 'android');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.clock(p_seconds integer) returns void language sql as $$
  select set_config('cora.clock_offset_seconds', p_seconds::text, true);
$$;
grant execute on function pg_temp.login(uuid) to authenticated;
create temp table v (name text primary key, id uuid);
grant all on v to authenticated;
create function pg_temp.v(p text) returns uuid language sql as $$ select id from v where name = p $$;
grant execute on function pg_temp.v(text) to authenticated;
create function pg_temp.outbox(p_event uuid, p_reason text) returns text[] language sql as $$
  select coalesce(array_agg(recipient_user_id::text order by recipient_user_id), '{}')
  from public.notification_outbox where sos_event_id = p_event and reason::text = p_reason
$$;

-- ------------------------------------------------------------------ Acceso
select ok(
  not has_table_privilege('authenticated', 'public.notification_outbox', 'insert, update, delete')
  and not has_table_privilege('authenticated', 'public.notification_attempts', 'insert, update, delete')
  and not has_table_privilege('anon', 'public.notification_outbox', 'select'),
  'Los clientes no escriben en el outbox ni en los intentos; anon no los lee');
select ok(
  not has_function_privilege('authenticated', 'private.process_escalations(integer)', 'execute')
  and not has_function_privilege('authenticated', 'private.process_outbox(integer)', 'execute')
  and not has_function_privilege('authenticated', 'private.now()', 'execute'),
  'Los clientes no ejecutan los trabajadores ni el reloj');
select is(
  (select array_agg(e.enumlabel::text order by e.enumsortorder) from pg_enum e
   join pg_type t on t.oid = e.enumtypid where t.typname = 'notification_result'),
  array['simulated_accepted', 'skipped_alert_closed', 'skipped_recipient_revoked',
        'provider_accepted', 'provider_failed', 'no_push_token'],
  'Ningún resultado significa entregado, visto ni atendido');
select ok((select count(*) = 1 from cron.job where jobname = 'cora-sos-workers'), 'Trabajadores programados con pg_cron');

-- ------------------------------------------------------------------ Outbox en la misma transacción
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
insert into v select 'e1', (public.create_sos('40000000-0000-0000-0000-000000000001',
  '50000000-0000-0000-0000-000000000001', 'SIM-01', now()) ->> 'alert_id')::uuid;
reset role;
select is(pg_temp.outbox(pg_temp.v('e1'), 'sos_created'),
  array['00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1'],
  'Al crear la alerta se registra un aviso pendiente para cada familiar con receive_sos (no C)');
select is((select count(*)::int from public.notification_outbox where sos_event_id = pg_temp.v('e1') and status = 'pending'),
  2, 'Los avisos nacen pendientes');

set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
select public.create_sos('40000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000002', 'SIM-01', now());
select public.create_sos('40000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000002', 'SIM-01', now());
reset role;
select is((select count(*)::int from public.notification_outbox where sos_event_id = pg_temp.v('e1')),
  2, 'Pulsación repetida y reenvío no crean avisos nuevos');

-- ------------------------------------------------------------------ Escalado con reloj controlado
select pg_temp.clock(119);
select is(private.process_escalations(), 0, 'A los 119 s no hay escalado');
select pg_temp.clock(120);
select is(private.process_escalations(), 1, 'A los 120 s se produce el primer escalado');
select is(pg_temp.outbox(pg_temp.v('e1'), 'escalation_first'),
  array['00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1'],
  'El primer escalado vuelve a avisar a todos los familiares con receive_sos');
select is(private.process_escalations(), 0, 'Repetir la ejecución no vuelve a escalar');
select is((select count(*)::int from public.sos_event_updates where sos_event_id = pg_temp.v('e1') and event_type = 'escalated_first'),
  1, 'Un único evento escalated_first en el historial');

select pg_temp.clock(299);
select is(private.process_escalations(), 0, 'A los 299 s no hay segundo escalado');
select pg_temp.clock(300);
select is(private.process_escalations(), 1, 'A los 300 s se produce el segundo escalado');
select is(pg_temp.outbox(pg_temp.v('e1'), 'escalation_admin'),
  array['00000000-0000-0000-0000-0000000000a1'], 'El segundo escalado avisa al administrador');
select pg_temp.clock(3600);
select is(private.process_escalations(), 0, 'Más tarde no hay más escalados');

set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
select is(
  (select array_agg(event_type::text order by created_at) from public.sos_event_updates
   where sos_event_id = pg_temp.v('e1') and event_type::text like 'escalated%'),
  array['escalated_first', 'escalated_admin'],
  'El teléfono de la persona protegida ve que nadie ha confirmado todavía');
reset role;

-- Configurable desde private.settings.
update private.settings set value = 30 where key = 'escalation_first_seconds';
select pg_temp.clock(0);
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000d2');
insert into v select 'e2', (public.create_sos('40000000-0000-0000-0000-000000000002',
  '50000000-0000-0000-0000-000000000003', 'SIM-02', now()) ->> 'alert_id')::uuid;
reset role;
select pg_temp.clock(30);
select is(private.process_escalations(), 1, 'Con el ajuste a 30 s, el primer escalado llega a los 30 s');
update private.settings set value = 120 where key = 'escalation_first_seconds';

-- ------------------------------------------------------------------ Sin escalado tras cancelar, aceptar o resolver
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000d2');
select public.cancel_sos(pg_temp.v('e2'));
reset role;
select pg_temp.clock(3600);
select is(private.process_escalations(), 0, 'Una alerta cancelada no escala');
select is(pg_temp.outbox(pg_temp.v('e2'), 'escalation_admin'), '{}'::text[], 'Sin aviso al administrador tras cancelar');

select pg_temp.clock(0);
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000d2');
insert into v select 'e3', (public.create_sos('40000000-0000-0000-0000-000000000002',
  '50000000-0000-0000-0000-000000000004', 'SIM-02', now()) ->> 'alert_id')::uuid;
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select public.accept_sos(pg_temp.v('e3'));
reset role;
select pg_temp.clock(3600);
select is(private.process_escalations(), 0, 'Una alerta aceptada no escala');
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select public.resolve_sos(pg_temp.v('e3'), 'attended');
reset role;
select is(private.process_escalations(), 0, 'Una alerta resuelta no escala');
select is((select count(*)::int from public.notification_outbox where sos_event_id = pg_temp.v('e3') and reason <> 'sos_created'),
  0, 'Sin avisos de escalado para alertas aceptadas o resueltas');

-- ------------------------------------------------------------------ Procesado simulado
-- Alerta e4: primer escalado registrado y, antes de procesarlo, alguien acepta.
select pg_temp.clock(0);
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000d2');
insert into v select 'e4', (public.create_sos('40000000-0000-0000-0000-000000000002',
  '50000000-0000-0000-0000-000000000005', 'SIM-03', now()) ->> 'alert_id')::uuid;
reset role;
select pg_temp.clock(120);
select is(private.process_escalations(), 1, 'e4 escala a los 120 s');
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select public.accept_sos(pg_temp.v('e4'));
reset role;
-- B pierde receive_sos antes de que se procese su aviso.
delete from public.member_permissions where member_id = '20000000-0000-0000-0000-0000000000b1';

select is(private.process_outbox(), (select count(*)::int from public.notification_outbox), 'El trabajador procesa todos los avisos pendientes');
select is(private.process_outbox(), 0, 'Volver a ejecutarlo no procesa nada');
select is((select count(*)::int from public.notification_outbox where status <> 'processed' or processed_at is null),
  0, 'Todos quedan como procesados, con hora');
select is(
  (select count(*)::int from public.notification_outbox o
   where (select count(*) from public.notification_attempts a where a.outbox_id = o.id) <> 1),
  0, 'Cada aviso tiene exactamente un intento registrado');
select ok(
  (select bool_and(provider = 'simulated') from public.notification_attempts),
  'Todos los intentos son del proveedor simulado');
select is(
  (select a.result::text from public.notification_attempts a join public.notification_outbox o on o.id = a.outbox_id
   where o.sos_event_id = pg_temp.v('e4') and o.reason = 'escalation_first'
     and o.recipient_user_id = '00000000-0000-0000-0000-0000000000a1'),
  'skipped_alert_closed', 'Un escalado de una alerta ya aceptada no se envía');
select is(
  (select a.result::text from public.notification_attempts a join public.notification_outbox o on o.id = a.outbox_id
   where o.sos_event_id = pg_temp.v('e1') and o.reason = 'sos_created'
     and o.recipient_user_id = '00000000-0000-0000-0000-0000000000b1'),
  'skipped_recipient_revoked', 'Un destinatario que perdió el permiso no recibe el aviso');
select is(
  (select a.result::text from public.notification_attempts a join public.notification_outbox o on o.id = a.outbox_id
   where o.sos_event_id = pg_temp.v('e1') and o.reason = 'escalation_admin'),
  'simulated_accepted', 'El aviso válido queda como aceptado por el proveedor simulado (no entregado)');
-- ------------------------------------------------------------------ create_sos usa el mismo reloj
insert into auth.users (id, email, aud, role, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000d3', 'device-3@devices.cora.invalid', 'authenticated', 'authenticated', '{"cora_kind":"device"}');
insert into public.protected_people (id, workspace_id, display_name) values
  ('30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'Persona protegida 3');
insert into public.devices (id, workspace_id, protected_person_id, user_id, platform) values
  ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000d3', 'android');
select pg_temp.clock(1000);
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000d3');
insert into v select 'e5', (public.create_sos('40000000-0000-0000-0000-000000000003',
  '50000000-0000-0000-0000-000000000006', 'SIM-04', now()) ->> 'alert_id')::uuid;
reset role;
select is((select escalation_first_at from public.sos_events where id = pg_temp.v('e5')),
  private.now() + interval '120 seconds', 'create_sos fija el primer escalado con private.now()');
select pg_temp.clock(1119);
select is(private.process_escalations(), 0, 'Con el reloj adelantado, a los 119 s de crearla no escala');
select pg_temp.clock(1120);
select is(private.process_escalations(), 1, 'Con el reloj adelantado, a los 120 s de crearla escala');

-- ------------------------------------------------------------------ Bandeja propia (demo web)
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select ok((select count(*) > 0 and bool_and(recipient_user_id = '00000000-0000-0000-0000-0000000000a1')
           from public.notification_outbox), 'Un familiar solo lee sus propios avisos');
select pg_temp.login('00000000-0000-0000-0000-0000000000c1');
select is((select count(*)::int from public.notification_outbox), 0, 'Sin receive_sos no ve avisos');
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
select is((select count(*)::int from public.notification_outbox), 0, 'El teléfono de la persona protegida no ve avisos de la familia');
reset role;

select throws_ok($$ update public.notification_attempts set result = 'simulated_accepted' $$,
  '42501', 'append_only', 'El historial de intentos no se puede modificar');

select * from finish();
rollback;

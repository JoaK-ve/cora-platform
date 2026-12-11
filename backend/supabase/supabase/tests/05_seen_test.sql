-- Apps Android · acuse «recibida» (mark_sos_seen): permiso, un acuse por familiar, sin cambiar
-- el estado ni los temporizadores, visible para el teléfono protegido. Datos ficticios.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000005a1', 'seen-a@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000005c1', 'seen-c@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000005e1', 'seen-p@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000005a2', 'seen-x@ejemplo.test', 'authenticated', 'authenticated');
insert into public.workspaces (id, name) values
  ('10000000-0000-0000-0000-000000000051', 'Familia ficticia S'),
  ('10000000-0000-0000-0000-000000000052', 'Familia ficticia X');
insert into public.workspace_members (id, workspace_id, user_id, role, status, display_name) values
  ('20000000-0000-0000-0000-0000000005a1', '10000000-0000-0000-0000-000000000051', '00000000-0000-0000-0000-0000000005a1', 'admin', 'active', 'Familiar A'),
  ('20000000-0000-0000-0000-0000000005c1', '10000000-0000-0000-0000-000000000051', '00000000-0000-0000-0000-0000000005c1', 'caregiver', 'active', 'Familiar C'),
  ('20000000-0000-0000-0000-0000000005e1', '10000000-0000-0000-0000-000000000051', '00000000-0000-0000-0000-0000000005e1', 'protected', 'active', 'Persona protegida'),
  ('20000000-0000-0000-0000-0000000005a2', '10000000-0000-0000-0000-000000000052', '00000000-0000-0000-0000-0000000005a2', 'admin', 'active', 'Familiar X');
insert into public.member_permissions (member_id, capability) values
  ('20000000-0000-0000-0000-0000000005a1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000005a2', 'receive_sos');
insert into public.protected_people (id, workspace_id, member_id, display_name) values
  ('30000000-0000-0000-0000-000000000051', '10000000-0000-0000-0000-000000000051', '20000000-0000-0000-0000-0000000005e1', 'Persona protegida');
insert into public.devices (id, workspace_id, protected_person_id, user_id, platform) values
  ('40000000-0000-0000-0000-000000000051', '10000000-0000-0000-0000-000000000051', '30000000-0000-0000-0000-000000000051', '00000000-0000-0000-0000-0000000005e1', 'android');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.login(uuid) to authenticated, anon;
create temp table ids (name text primary key, id uuid);
grant all on ids to authenticated;

set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000005e1');
insert into ids select 'alert', (public.create_sos('40000000-0000-0000-0000-000000000051', gen_random_uuid(), 'SIM-01', now()) ->> 'alert_id')::uuid;

-- Anónimo: sin acceso.
reset role;
set local role anon;
select throws_ok($$ select public.mark_sos_seen(gen_random_uuid()) $$, '42501', null, 'anon no puede marcar como vista');

set local role authenticated;
-- Otra familia no ve la alerta.
select pg_temp.login('00000000-0000-0000-0000-0000000005a2');
select throws_ok(format('select public.mark_sos_seen(%L)', (select id from ids where name = 'alert')),
  'P0002', null, 'otra familia: not_found');
-- Familiar sin receive_sos tampoco.
select pg_temp.login('00000000-0000-0000-0000-0000000005c1');
select throws_ok(format('select public.mark_sos_seen(%L)', (select id from ids where name = 'alert')),
  'P0002', null, 'sin receive_sos: not_found');
-- El teléfono protegido no puede acusar recibo en nombre de la familia.
select pg_temp.login('00000000-0000-0000-0000-0000000005e1');
select throws_ok(format('select public.mark_sos_seen(%L)', (select id from ids where name = 'alert')),
  '42501', null, 'el protegido no puede marcarla como vista');

-- Familiar con permiso: primer acuse registrado, el segundo no duplica.
select pg_temp.login('00000000-0000-0000-0000-0000000005a1');
select is((public.mark_sos_seen((select id from ids where name = 'alert')) ->> 'recorded')::boolean, true, 'primer acuse registrado');
select is((public.mark_sos_seen((select id from ids where name = 'alert')) ->> 'recorded')::boolean, false, 'segundo acuse no se duplica');
select is((select count(*)::int from public.sos_event_updates where sos_event_id = (select id from ids where name = 'alert') and event_type = 'seen'), 1, 'un único acuse por familiar');
select is((select status::text from public.sos_events where id = (select id from ids where name = 'alert')), 'received', 'el acuse no cambia el estado');

-- El teléfono protegido ve el acuse en el historial de su alerta.
select pg_temp.login('00000000-0000-0000-0000-0000000005e1');
select is((select count(*)::int from public.sos_event_updates where sos_event_id = (select id from ids where name = 'alert') and event_type = 'seen'), 1, 'el protegido ve el acuse');

-- Sin escritura directa.
select throws_ok(format($$insert into public.sos_event_updates (workspace_id, sos_event_id, event_type) values ('10000000-0000-0000-0000-000000000051', %L, 'seen')$$, (select id from ids where name = 'alert')),
  '42501', null, 'sin INSERT directo en el historial');

-- Alerta cerrada: no se registra.
select pg_temp.login('00000000-0000-0000-0000-0000000005a1');
select public.accept_sos((select id from ids where name = 'alert'));
select public.resolve_sos((select id from ids where name = 'alert'), 'attended');
select is((public.mark_sos_seen((select id from ids where name = 'alert')) ->> 'recorded')::boolean, false, 'alerta resuelta: no se registra');
select is((select count(*)::int from public.sos_event_updates where sos_event_id = (select id from ids where name = 'alert') and event_type = 'seen'), 1, 'sigue habiendo un solo acuse');

select * from finish();
rollback;

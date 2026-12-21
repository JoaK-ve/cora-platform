-- 0.7.0: zonas seguras (entrar/salir, permisos DP-06) y «¿Estás bien?». Datos ficticios.
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000012a1', 'zb-a@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000012b1', 'zb-b@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000012c1', 'zb-c@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000012e1', 'zb-p@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000012f1', 'zb-x@ejemplo.test', 'authenticated', 'authenticated');
insert into public.workspaces (id, name) values
  ('10000000-0000-0000-0000-000000000121', 'Familia ficticia Z'),
  ('10000000-0000-0000-0000-000000000122', 'Familia ficticia Y');
insert into public.workspace_members (id, workspace_id, user_id, role, status, display_name) values
  ('20000000-0000-0000-0000-0000000012a1', '10000000-0000-0000-0000-000000000121', '00000000-0000-0000-0000-0000000012a1', 'admin', 'active', 'Ana Ficticia'),
  ('20000000-0000-0000-0000-0000000012b1', '10000000-0000-0000-0000-000000000121', '00000000-0000-0000-0000-0000000012b1', 'caregiver', 'active', 'Bea Ficticia'),
  ('20000000-0000-0000-0000-0000000012c1', '10000000-0000-0000-0000-000000000121', '00000000-0000-0000-0000-0000000012c1', 'caregiver', 'active', 'Carla Ficticia'),
  ('20000000-0000-0000-0000-0000000012e1', '10000000-0000-0000-0000-000000000121', '00000000-0000-0000-0000-0000000012e1', 'protected', 'active', 'Persona'),
  ('20000000-0000-0000-0000-0000000012f1', '10000000-0000-0000-0000-000000000122', '00000000-0000-0000-0000-0000000012f1', 'admin', 'active', 'Xavi Ficticio');
-- Bea ve la ubicación; Carla no (DP-06). Las dos reciben SOS.
insert into public.member_permissions (member_id, capability) values
  ('20000000-0000-0000-0000-0000000012a1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000012a1', 'manage_members'),
  ('20000000-0000-0000-0000-0000000012b1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000012b1', 'view_location'),
  ('20000000-0000-0000-0000-0000000012c1', 'receive_sos');
insert into public.protected_people (id, workspace_id, member_id, display_name) values
  ('30000000-0000-0000-0000-000000000121', '10000000-0000-0000-0000-000000000121', '20000000-0000-0000-0000-0000000012e1', 'Abuela');
insert into public.devices (id, workspace_id, protected_person_id, user_id, platform) values
  ('40000000-0000-0000-0000-000000000121', '10000000-0000-0000-0000-000000000121', '30000000-0000-0000-0000-000000000121', '00000000-0000-0000-0000-0000000012e1', 'android');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.login(uuid) to authenticated, anon;
create function pg_temp.n(p_kind text) returns integer language sql security definer as $$
  select count(*)::int from public.family_notices
  where kind = p_kind and workspace_id = '10000000-0000-0000-0000-000000000121';
$$;
grant execute on function pg_temp.n(text) to authenticated;
-- Posición a `m` metros al norte del centro de la zona (1° de latitud ≈ 111 195 m).
create function pg_temp.at(m double precision, p_ago interval, p_acc int default 10) returns jsonb language sql as $$
  select public.report_locations('40000000-0000-0000-0000-000000000121', jsonb_build_array(
    jsonb_build_object('lat', 40.0 + m / 111195.0, 'lon', -3.0, 'accuracy_m', p_acc, 'recorded_at', now() - p_ago)));
$$;
grant execute on function pg_temp.at(double precision, interval, int) to authenticated;

set local role authenticated;
-- Zonas: el administrador y quien ve la ubicación las crean; Carla y otra familia no.
select pg_temp.login('00000000-0000-0000-0000-0000000012a1');
select ok((public.save_safe_zone(null, '30000000-0000-0000-0000-000000000121', 'Casa', 40.0, -3.0, 100, true, true) ->> 'zone_id') is not null,
  'el administrador crea la zona «Casa»');
select throws_ok($$ select public.save_safe_zone(null, '30000000-0000-0000-0000-000000000121', 'X', 40, -3, 10, true, true) $$,
  '22023', null, 'radio menor de 50 m: no válido');
select pg_temp.login('00000000-0000-0000-0000-0000000012c1');
select throws_ok($$ select public.save_safe_zone(null, '30000000-0000-0000-0000-000000000121', 'Iglesia', 40.01, -3, 100, true, true) $$,
  '42501', null, 'sin permiso de ubicación no se crean zonas');
select is((select count(*)::int from public.safe_zones), 0, 'sin permiso de ubicación no ve las zonas');
select pg_temp.login('00000000-0000-0000-0000-0000000012f1');
select is((select count(*)::int from public.safe_zones), 0, 'otra familia no ve las zonas');
select pg_temp.login('00000000-0000-0000-0000-0000000012e1');
select is((select count(*)::int from public.safe_zones), 1, 'la persona protegida ve sus zonas');

-- Entrar / salir: la primera posición solo se anota; después avisa a quien ve la ubicación.
select pg_temp.at(10, '10 minutes');
select is(pg_temp.n('zone_enter') + pg_temp.n('zone_exit'), 0, 'primera posición dentro: sin aviso');
select pg_temp.at(120, '9 minutes');
select is(pg_temp.n('zone_exit'), 0, 'a 120 m de una zona de 100 m (borde): sin aviso');
select pg_temp.at(400, '8 minutes', 600);
select is(pg_temp.n('zone_exit'), 0, 'posición con precisión de 600 m: no cuenta');
select pg_temp.at(400, '7 minutes');
select is(pg_temp.n('zone_exit'), 2, 'sale de «Casa»: aviso a Ana y Bea');
reset role;
select is((select array_agg(recipient_user_id order by recipient_user_id) from public.family_notices where kind = 'zone_exit'),
  array['00000000-0000-0000-0000-0000000012a1', '00000000-0000-0000-0000-0000000012b1']::uuid[],
  'Carla (sin permiso de ubicación) no recibe avisos de zona');
select ok((select title from public.family_notices where kind = 'zone_exit' limit 1) = '🚶 Abuela ha salido de Casa', 'texto del aviso');
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000012e1');
select pg_temp.at(500, '6 minutes');
select is(pg_temp.n('zone_exit'), 2, 'sigue fuera: no se repite');
select pg_temp.at(5, '20 minutes');
select is(pg_temp.n('zone_enter'), 0, 'posición atrasada: no cuenta');
select pg_temp.at(5, '5 minutes');
select is(pg_temp.n('zone_enter'), 2, 'vuelve a «Casa»: aviso de llegada');

-- Borrar zona: solo con permiso.
select pg_temp.login('00000000-0000-0000-0000-0000000012c1');
select throws_ok($$ select public.delete_safe_zone((select id from public.safe_zones limit 1)) $$, '42501', null,
  'sin permiso de ubicación no se borran zonas');

-- «¿Estás bien?»: solo el administrador lo configura.
select pg_temp.login('00000000-0000-0000-0000-0000000012b1');
select throws_ok($$ select public.save_wellbeing('30000000-0000-0000-0000-000000000121', true, '10:00', 'Europe/Madrid', 30) $$,
  '42501', null, 'un cuidador no configura el «¿Estás bien?»');
select pg_temp.login('00000000-0000-0000-0000-0000000012a1');
select throws_ok($$ select public.save_wellbeing('30000000-0000-0000-0000-000000000121', true, '25:00', 'Europe/Madrid', 30) $$,
  '22023', null, 'hora imposible');
select throws_ok($$ select public.save_wellbeing('30000000-0000-0000-0000-000000000121', true, '10:00', 'Marte/Base', 30) $$,
  '22023', null, 'zona horaria desconocida');
select lives_ok(format($$ select public.save_wellbeing('30000000-0000-0000-0000-000000000121', true, %L, 'Europe/Madrid', 30) $$,
  to_char((now() at time zone 'Europe/Madrid') - interval '1 minute', 'HH24:MI')), 'se configura a la hora actual');
reset role;
select is(private.process_wellbeing(), 1, 'a su hora se crea la pregunta del día');
select is(private.process_wellbeing(), 0, 'una sola vez al día');
select is(pg_temp.n('wellbeing_ask'), 1, '0.7.1: aviso de Google al teléfono a la hora de la pregunta');
select is((select recipient_user_id from public.family_notices where kind = 'wellbeing_ask'),
  '00000000-0000-0000-0000-0000000012e1'::uuid, 'el aviso va a la cuenta del teléfono, no a la familia');
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000012e1');
select ok(public.pending_wellbeing('40000000-0000-0000-0000-000000000121') ->> 'prompt_id' is not null, 'el teléfono ve la pregunta pendiente');
-- Sin respuesta a tiempo: aviso a la familia.
reset role;
update public.wellbeing_prompts set deadline_at = now() - interval '1 minute'
  where protected_person_id = '30000000-0000-0000-0000-000000000121';
select private.process_wellbeing();
select is(pg_temp.n('wellbeing_missed'), 3, 'no contesta: aviso a los 3 familiares que reciben SOS');
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000012e1');
select is((public.answer_wellbeing('40000000-0000-0000-0000-000000000121',
  (select id from public.wellbeing_prompts where answered_at is null limit 1), 'ok') ->> 'recorded')::boolean, true, 'contesta «Estoy bien»');
select is(public.pending_wellbeing('40000000-0000-0000-0000-000000000121'), null, 'ya no queda nada pendiente');
select is(pg_temp.n('wellbeing_late'), 3, '0.7.1: contesta tarde → la familia sabe que ya está bien');
-- Desactivado: la pregunta pendiente desaparece y no se avisa a nadie.
reset role;
insert into public.wellbeing_prompts (workspace_id, protected_person_id, local_date, deadline_at)
values ('10000000-0000-0000-0000-000000000121', '30000000-0000-0000-0000-000000000121', current_date - 1, now() - interval '1 minute');
update public.wellbeing_settings set enabled = false where protected_person_id = '30000000-0000-0000-0000-000000000121';
select private.process_wellbeing();
select is(pg_temp.n('wellbeing_missed'), 3, 'desactivado: no avisa de «no ha contestado»');
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000012e1');
select is(public.pending_wellbeing('40000000-0000-0000-0000-000000000121'), null, 'desactivado: el teléfono ya no ve la pregunta');
select pg_temp.login('00000000-0000-0000-0000-0000000012f1');
select is((select count(*)::int from public.wellbeing_prompts), 0, 'otra familia no ve las preguntas');

select * from finish();
rollback;

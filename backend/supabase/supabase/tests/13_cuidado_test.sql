-- 0.8.0: «Cuidado» (avisos automáticos por persona, días/pausa/«Preguntar ahora»/«Estoy bien»
-- cuando quiera) y «Mis notificaciones». Datos ficticios.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000013a1', 'cu-a@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000013b1', 'cu-b@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000013e1', 'cu-p@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000013f1', 'cu-x@ejemplo.test', 'authenticated', 'authenticated');
insert into public.workspaces (id, name) values
  ('10000000-0000-0000-0000-000000000131', 'Familia ficticia C'),
  ('10000000-0000-0000-0000-000000000132', 'Familia ficticia D');
insert into public.workspace_members (id, workspace_id, user_id, role, status, display_name) values
  ('20000000-0000-0000-0000-0000000013a1', '10000000-0000-0000-0000-000000000131', '00000000-0000-0000-0000-0000000013a1', 'admin', 'active', 'Ana Ficticia'),
  ('20000000-0000-0000-0000-0000000013b1', '10000000-0000-0000-0000-000000000131', '00000000-0000-0000-0000-0000000013b1', 'caregiver', 'active', 'Bea Ficticia'),
  ('20000000-0000-0000-0000-0000000013e1', '10000000-0000-0000-0000-000000000131', '00000000-0000-0000-0000-0000000013e1', 'protected', 'active', 'Persona'),
  ('20000000-0000-0000-0000-0000000013f1', '10000000-0000-0000-0000-000000000132', '00000000-0000-0000-0000-0000000013f1', 'admin', 'active', 'Xavi Ficticio');
insert into public.member_permissions (member_id, capability) values
  ('20000000-0000-0000-0000-0000000013a1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000013a1', 'manage_members'),
  ('20000000-0000-0000-0000-0000000013b1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000013b1', 'view_location');
insert into public.protected_people (id, workspace_id, member_id, display_name) values
  ('30000000-0000-0000-0000-000000000131', '10000000-0000-0000-0000-000000000131', '20000000-0000-0000-0000-0000000013e1', 'Abuela');
insert into public.devices (id, workspace_id, protected_person_id, user_id, platform) values
  ('40000000-0000-0000-0000-000000000131', '10000000-0000-0000-0000-000000000131', '30000000-0000-0000-0000-000000000131', '00000000-0000-0000-0000-0000000013e1', 'android');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.login(uuid) to authenticated, anon;
create function pg_temp.n(p_kind text, p_user uuid default null) returns integer language sql security definer as $$
  select count(*)::int from public.family_notices
  where kind = p_kind and workspace_id = '10000000-0000-0000-0000-000000000131'
    and (p_user is null or recipient_user_id = p_user);
$$;
grant execute on function pg_temp.n(text, uuid) to authenticated;
create function pg_temp.battery(p_pct int) returns jsonb language sql as $$
  select public.report_locations('40000000-0000-0000-0000-000000000131', jsonb_build_array(
    jsonb_build_object('lat', 40.0, 'lon', -3.0, 'accuracy_m', 10, 'battery_pct', p_pct, 'recorded_at', clock_timestamp())));
$$;
grant execute on function pg_temp.battery(int) to authenticated;

set local role authenticated;

-- 1. Avisos automáticos por persona.
select pg_temp.login('00000000-0000-0000-0000-0000000013b1');
select throws_ok($$ select public.save_person_notices('30000000-0000-0000-0000-000000000131', false, true) $$,
  '42501', null, 'un familiar no cambia los avisos automáticos');
select pg_temp.login('00000000-0000-0000-0000-0000000013a1');
select lives_ok($$ select public.save_person_notices('30000000-0000-0000-0000-000000000131', false, true) $$,
  'el administrador apaga «batería baja»');
select pg_temp.login('00000000-0000-0000-0000-0000000013e1');
select pg_temp.battery(10);
select is(pg_temp.n('battery_low'), 0, 'batería baja apagada: nadie recibe el aviso');
select pg_temp.login('00000000-0000-0000-0000-0000000013a1');
select lives_ok($$ select public.save_person_notices('30000000-0000-0000-0000-000000000131', true, true) $$,
  'se vuelve a encender');

-- 2. «Mis notificaciones»: Bea apaga los del teléfono para ella.
select pg_temp.login('00000000-0000-0000-0000-0000000013b1');
select lives_ok($$ select public.set_notice_pref('10000000-0000-0000-0000-000000000131', 'device', false) $$,
  'Bea apaga para sí los avisos del teléfono');
select throws_ok($$ select public.set_notice_pref('10000000-0000-0000-0000-000000000131', 'sos', false) $$,
  '22023', null, 'el SOS no se puede apagar');
select is((select count(*)::int from public.notice_prefs), 1, 'cada uno ve solo sus preferencias');
select pg_temp.login('00000000-0000-0000-0000-0000000013f1');
select throws_ok($$ select public.set_notice_pref('10000000-0000-0000-0000-000000000131', 'zones', false) $$,
  '42501', null, 'otra familia no puede');
select is((select count(*)::int from public.notice_prefs), 0, 'ni ve las preferencias ajenas');
select is((select count(*)::int from public.person_notice_settings), 0, 'ni los ajustes de otra familia');
select pg_temp.login('00000000-0000-0000-0000-0000000013e1');
select pg_temp.battery(50);
select pg_temp.battery(10);
select is(pg_temp.n('battery_low', '00000000-0000-0000-0000-0000000013a1'), 1, 'Ana recibe «batería baja»');
select is(pg_temp.n('battery_low', '00000000-0000-0000-0000-0000000013b1'), 0, 'Bea no, porque lo apagó');

-- 3. «¿Estás bien?»: días y pausa.
select pg_temp.login('00000000-0000-0000-0000-0000000013b1');
select throws_ok($$ select public.save_wellbeing_schedule('30000000-0000-0000-0000-000000000131', true, '10:00', 'Europe/Madrid', 30, 127::smallint) $$,
  '42501', null, 'un familiar no cambia el horario');
select pg_temp.login('00000000-0000-0000-0000-0000000013a1');
select throws_ok($$ select public.save_wellbeing_schedule('30000000-0000-0000-0000-000000000131', true, '10:00', 'Europe/Madrid', 30, 200::smallint) $$,
  '22023', null, 'días imposibles');
-- Todos los días menos hoy.
select lives_ok(format($$ select public.save_wellbeing_schedule('30000000-0000-0000-0000-000000000131', true, %L, 'Europe/Madrid', 30, %s::smallint) $$,
  to_char((now() at time zone 'Europe/Madrid') - interval '1 minute', 'HH24:MI'),
  127 - (1 << (extract(isodow from now() at time zone 'Europe/Madrid')::int - 1))), 'horario sin el día de hoy');
reset role;
select is(private.process_wellbeing(), 0, 'hoy no toca: no se pregunta');
update public.wellbeing_settings set days = 127;
set local role authenticated;
select lives_ok($$ select public.pause_wellbeing('30000000-0000-0000-0000-000000000131', current_date + 1) $$,
  'pausa hasta mañana');
reset role;
select is(private.process_wellbeing(), 0, 'en pausa: no se pregunta');
set local role authenticated;
select lives_ok($$ select public.pause_wellbeing('30000000-0000-0000-0000-000000000131', null) $$, 'quitar la pausa');
reset role;
select is(private.process_wellbeing(), 1, 'sin pausa y hoy toca: se pregunta');

-- 4. «Preguntar ahora» y «Estoy bien» cuando quiera.
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000013b1');
select is((public.ask_wellbeing_now('30000000-0000-0000-0000-000000000131') ->> 'already')::boolean, true,
  'con una pregunta pendiente no se repite');
select pg_temp.login('00000000-0000-0000-0000-0000000013e1');
select is((public.checkin_wellbeing('40000000-0000-0000-0000-000000000131') ->> 'recorded')::boolean, true,
  '«Estoy bien» contesta la pregunta pendiente');
select pg_temp.login('00000000-0000-0000-0000-0000000013b1');
select is((public.ask_wellbeing_now('30000000-0000-0000-0000-000000000131') ->> 'already')::boolean, false,
  'un familiar pregunta ahora (además de la diaria)');
select is(pg_temp.n('wellbeing_ask'), 2, 'aviso al teléfono por la diaria y por la de ahora');
select pg_temp.login('00000000-0000-0000-0000-0000000013a1');
select lives_ok($$ select public.save_wellbeing_schedule('30000000-0000-0000-0000-000000000131', false, '10:00', 'Europe/Madrid', 30, 127::smallint) $$,
  'se apaga el diario');
select pg_temp.login('00000000-0000-0000-0000-0000000013e1');
select ok(public.pending_wellbeing('40000000-0000-0000-0000-000000000131') is not null,
  'la pregunta hecha a mano sigue a la vista aunque el diario esté apagado');

select * from finish();
rollback;

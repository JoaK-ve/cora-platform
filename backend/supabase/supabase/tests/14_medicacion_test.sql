-- 0.9.0: alertas de medicación (pautas, tomas, confirmación, aviso a la familia y aislamiento).
-- Datos ficticios.
begin;
create extension if not exists pgtap with schema extensions;
select plan(40);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000014a1', 'me-a@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000014b1', 'me-b@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000014e1', 'me-p@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000014f1', 'me-x@ejemplo.test', 'authenticated', 'authenticated');
insert into public.workspaces (id, name) values
  ('10000000-0000-0000-0000-000000000141', 'Familia ficticia M'),
  ('10000000-0000-0000-0000-000000000142', 'Familia ficticia N');
insert into public.workspace_members (id, workspace_id, user_id, role, status, display_name) values
  ('20000000-0000-0000-0000-0000000014a1', '10000000-0000-0000-0000-000000000141', '00000000-0000-0000-0000-0000000014a1', 'admin', 'active', 'Ana Ficticia'),
  ('20000000-0000-0000-0000-0000000014b1', '10000000-0000-0000-0000-000000000141', '00000000-0000-0000-0000-0000000014b1', 'caregiver', 'active', 'Bea Ficticia'),
  ('20000000-0000-0000-0000-0000000014e1', '10000000-0000-0000-0000-000000000141', '00000000-0000-0000-0000-0000000014e1', 'protected', 'active', 'Persona'),
  ('20000000-0000-0000-0000-0000000014f1', '10000000-0000-0000-0000-000000000142', '00000000-0000-0000-0000-0000000014f1', 'admin', 'active', 'Xavi Ficticio');
insert into public.member_permissions (member_id, capability) values
  ('20000000-0000-0000-0000-0000000014a1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000014a1', 'manage_members'),
  ('20000000-0000-0000-0000-0000000014b1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000014f1', 'manage_members');
insert into public.protected_people (id, workspace_id, member_id, display_name) values
  ('30000000-0000-0000-0000-000000000141', '10000000-0000-0000-0000-000000000141', '20000000-0000-0000-0000-0000000014e1', 'Abuela');
insert into public.devices (id, workspace_id, protected_person_id, user_id, platform) values
  ('40000000-0000-0000-0000-000000000141', '10000000-0000-0000-0000-000000000141', '30000000-0000-0000-0000-000000000141', '00000000-0000-0000-0000-0000000014e1', 'android');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.login(uuid) to authenticated, anon;
create function pg_temp.n(p_kind text, p_user uuid default null) returns integer language sql security definer as $$
  select count(*)::int from public.family_notices
  where kind = p_kind and workspace_id = '10000000-0000-0000-0000-000000000141'
    and (p_user is null or recipient_user_id = p_user);
$$;
grant execute on function pg_temp.n(text, uuid) to authenticated;
-- Hora local de hace p_min minutos y su toma, en la zona del teléfono (Nueva York en esta prueba).
create function pg_temp.hm(p_min int) returns text language sql as $$
  select to_char((now() at time zone 'America/New_York') - make_interval(mins => p_min), 'HH24:MI');
$$;
create function pg_temp.slot(p_min int) returns text language sql as $$
  select to_char((now() at time zone 'America/New_York') - make_interval(mins => p_min), 'YYYY-MM-DD HH24:MI');
$$;
grant execute on function pg_temp.hm(int), pg_temp.slot(int) to authenticated;
create function pg_temp.save(p_id uuid, p_name text, p_times text[], p_days int default 127) returns uuid language sql as $$
  select (public.save_medication('30000000-0000-0000-0000-000000000141', p_id, p_name, '1 pastilla', p_times, p_days::smallint) ->> 'id')::uuid;
$$;
grant execute on function pg_temp.save(uuid, text, text[], int) to authenticated;
create temporary table t (k text primary key, id uuid);
grant all on t to authenticated;

set local role authenticated;

-- 1. Quién puede poner pautas y qué se admite.
select pg_temp.login('00000000-0000-0000-0000-0000000014b1');
select throws_ok($$ select pg_temp.save(null, 'Tensión', '{09:00}') $$, '42501', null, 'un familiar no pone pautas');
select pg_temp.login('00000000-0000-0000-0000-0000000014f1');
select throws_ok($$ select pg_temp.save(null, 'Tensión', '{09:00}') $$, '42501', null, 'otra familia tampoco');
select pg_temp.login('00000000-0000-0000-0000-0000000014e1');
select throws_ok($$ select pg_temp.save(null, 'Tensión', '{09:00}') $$, '42501', null, 'ni el teléfono de la persona');
select pg_temp.login('00000000-0000-0000-0000-0000000014a1');
select throws_ok($$ select pg_temp.save(null, '  ', '{09:00}') $$, '22023', null, 'sin nombre no');
select throws_ok($$ select pg_temp.save(null, 'Tensión', '{}') $$, '22023', null, 'sin horas no');
select throws_ok($$ select pg_temp.save(null, 'Tensión', '{25:00}') $$, '22023', null, 'hora imposible no');
select throws_ok($$ select pg_temp.save(null, 'Tensión', '{09:00}', 0) $$, '22023', null, 'sin días no');

-- 2. El teléfono dice su zona horaria: las horas son las suyas.
select pg_temp.login('00000000-0000-0000-0000-0000000014e1');
select is(public.my_medications('40000000-0000-0000-0000-000000000141', 'America/New_York'),
  '{"items": [], "pending": []}'::jsonb, 'sin pautas');
select is((select time_zone from public.medication_clocks), 'America/New_York', 'zona del teléfono guardada');
select lives_ok($$ select public.my_medications('40000000-0000-0000-0000-000000000141', 'Marte/Olimpo') $$, 'zona inventada: se ignora');
select is((select time_zone from public.medication_clocks), 'America/New_York', 'y no cambia la guardada');

-- 3. Guardar: horas ordenadas y sin repetir, y aviso de cambio al teléfono.
select pg_temp.login('00000000-0000-0000-0000-0000000014a1');
insert into t select 'orden', pg_temp.save(null, 'Orden', '{21:00,09:00,21:00}');
select is((select times from public.medications where name = 'Orden'), '{09:00,21:00}'::time[], 'horas ordenadas sin repetir');
select is(pg_temp.n('med_sync', '00000000-0000-0000-0000-0000000014e1'), 1, 'el teléfono recibe la pauta nueva');
select lives_ok($$ select public.set_medication_state((select id from t where k = 'orden'), 'delete') $$, 'borrar');
reset role;
select is((select payload ->> 'active' from public.family_notices where kind = 'med_sync' order by created_at desc limit 1), 'false',
  'el teléfono recibe el borrado');
set local role authenticated;

-- 4. Guardada después de su hora: hoy no se pide.
insert into t select 'a', pg_temp.save(null, 'Tensión', array[pg_temp.hm(5)]);
insert into t select 'b', pg_temp.save(null, 'Vitamina', array[pg_temp.hm(5)]);
reset role;
select is(private.process_medications(), 0, 'pauta puesta después de la hora: no se pide hoy');

-- 5. A su hora: una toma con las dos medicinas y un solo aviso de respaldo.
update public.medications set updated_at = now() - interval '1 day';
select is(private.process_medications(), 1, 'a su hora: una toma');
select is((select count(*)::int from public.medication_doses), 2, 'con las dos medicinas');
select is(pg_temp.n('med_ask', '00000000-0000-0000-0000-0000000014e1'), 1, 'un solo aviso al teléfono');
select is((select jsonb_array_length(payload -> 'items') from public.family_notices where kind = 'med_ask'), 2, 'con la lista');
select is((select payload ->> 'slot' from public.family_notices where kind = 'med_ask'), pg_temp.slot(5), 'y la hora del teléfono');
select is(private.process_medications(), 0, 'no se repite');

-- 6. Confirmar.
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000014a1');
select throws_ok($$ select public.confirm_medication('40000000-0000-0000-0000-000000000141', pg_temp.slot(5), now()) $$,
  '42501', null, 'la familia no confirma por ella');
select pg_temp.login('00000000-0000-0000-0000-0000000014e1');
select is(jsonb_array_length(public.my_medications('40000000-0000-0000-0000-000000000141', null) -> 'pending'), 1, 'una toma pendiente');
select is((public.confirm_medication('40000000-0000-0000-0000-000000000141', pg_temp.slot(5), now() - interval '1 minute') ->> 'recorded')::boolean,
  true, '«Ya las tomé»');
select is((public.confirm_medication('40000000-0000-0000-0000-000000000141', pg_temp.slot(5), now()) ->> 'recorded')::boolean,
  false, 'repetir no cambia nada');
select is((select count(*)::int from public.medication_doses where taken_at = now() - interval '1 minute'), 2, 'las dos, con la hora del teléfono');
select throws_ok($$ select public.confirm_medication('40000000-0000-0000-0000-000000000141', pg_temp.slot(-60), now()) $$,
  '22023', null, 'una toma futura no');
select throws_ok($$ select public.confirm_medication('40000000-0000-0000-0000-000000000141', '2026-02-31 09:00', now()) $$,
  '22023', null, 'fecha imposible no');

-- 7. Sin confirmar en 30 min: un aviso por toma, sin el nombre de la medicina; y luego «ya».
reset role;
update public.medications set times = array[pg_temp.hm(40)::time], updated_at = now() - interval '1 day' where deleted_at is null;
select private.process_medications();
select is(pg_temp.n('med_missed', '00000000-0000-0000-0000-0000000014a1'), 1, 'Ana recibe un solo «no ha confirmado»');
select is((select count(*)::int from public.family_notices where kind = 'med_missed' and (title || body) ~ 'Tensión|Vitamina'), 0,
  'sin nombrar la medicina');
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000014e1');
select public.confirm_medication('40000000-0000-0000-0000-000000000141', pg_temp.slot(40), now());
select is(pg_temp.n('med_late', '00000000-0000-0000-0000-0000000014a1'), 1, 'confirma tarde: «ya ha confirmado»');

-- 8. El teléfono confirma antes de que el servidor apunte la toma (sin conexión, relojes).
reset role;
update public.medications set times = array[pg_temp.hm(2)::time], updated_at = now() - interval '1 day' where deleted_at is null;
set local role authenticated;
select is((public.confirm_medication('40000000-0000-0000-0000-000000000141', pg_temp.slot(2), now()) ->> 'recorded')::boolean, true,
  'se apunta aunque el servidor no la hubiera creado');
reset role;
select is(private.process_medications(), 0, 'y el servidor ya no la pide');

-- 9. Pausa y apagado; «Mis notificaciones».
update public.medications set times = array[pg_temp.hm(3)::time], updated_at = now() - interval '1 day' where deleted_at is null;
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000014a1');
select public.set_medication_state((select id from t where k = 'a'), 'pause', current_date + 1);
select public.set_medication_state((select id from t where k = 'b'), 'off');
reset role;
update public.medications set updated_at = now() - interval '1 day';
select is(private.process_medications(), 0, 'en pausa o apagada: no se pide');
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000014b1');
select throws_ok($$ select public.set_medication_state((select id from t where k = 'a'), 'delete') $$, '42501', null, 'un familiar no borra');
select lives_ok($$ select public.set_notice_pref('10000000-0000-0000-0000-000000000141', 'medication', false) $$, 'Bea apaga para sí estos avisos');
select is((select count(*)::int from public.medications where deleted_at is null), 2, 'la familia ve las pautas');
select pg_temp.login('00000000-0000-0000-0000-0000000014f1');
select is((select count(*)::int from public.medications) + (select count(*)::int from public.medication_doses)
  + (select count(*)::int from public.medication_clocks), 0, 'otra familia no ve nada');
select throws_ok($$ insert into public.medication_doses (name) values ('x') $$, '42501', null, 'nadie escribe directamente en las tablas');

select * from finish();
rollback;

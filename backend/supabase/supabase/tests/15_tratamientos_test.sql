-- 0.10.0: tratamientos con inicio y fin, y varias medicinas en un guardado. Datos ficticios.
begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000015a1', 'tr-a@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000015b1', 'tr-b@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000015e1', 'tr-p@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000015f1', 'tr-x@ejemplo.test', 'authenticated', 'authenticated');
insert into public.workspaces (id, name) values
  ('10000000-0000-0000-0000-000000000151', 'Familia ficticia M'),
  ('10000000-0000-0000-0000-000000000152', 'Familia ficticia N');
insert into public.workspace_members (id, workspace_id, user_id, role, status, display_name) values
  ('20000000-0000-0000-0000-0000000015a1', '10000000-0000-0000-0000-000000000151', '00000000-0000-0000-0000-0000000015a1', 'admin', 'active', 'Ana Ficticia'),
  ('20000000-0000-0000-0000-0000000015b1', '10000000-0000-0000-0000-000000000151', '00000000-0000-0000-0000-0000000015b1', 'caregiver', 'active', 'Bea Ficticia'),
  ('20000000-0000-0000-0000-0000000015e1', '10000000-0000-0000-0000-000000000151', '00000000-0000-0000-0000-0000000015e1', 'protected', 'active', 'Persona'),
  ('20000000-0000-0000-0000-0000000015f1', '10000000-0000-0000-0000-000000000152', '00000000-0000-0000-0000-0000000015f1', 'admin', 'active', 'Xavi Ficticio');
insert into public.member_permissions (member_id, capability) values
  ('20000000-0000-0000-0000-0000000015a1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000015a1', 'manage_members'),
  ('20000000-0000-0000-0000-0000000015b1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000015f1', 'manage_members');
insert into public.protected_people (id, workspace_id, member_id, display_name) values
  ('30000000-0000-0000-0000-000000000151', '10000000-0000-0000-0000-000000000151', '20000000-0000-0000-0000-0000000015e1', 'Abuela');
insert into public.devices (id, workspace_id, protected_person_id, user_id, platform) values
  ('40000000-0000-0000-0000-000000000151', '10000000-0000-0000-0000-000000000151', '30000000-0000-0000-0000-000000000151', '00000000-0000-0000-0000-0000000015e1', 'android');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.login(uuid) to authenticated, anon;
create function pg_temp.n(p_kind text, p_user uuid default null) returns integer language sql security definer as $$
  select count(*)::int from public.family_notices
  where kind = p_kind and workspace_id = '10000000-0000-0000-0000-000000000151'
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
  select (public.save_medication('30000000-0000-0000-0000-000000000151', p_id, p_name, '1 pastilla', p_times, p_days::smallint) ->> 'id')::uuid;
$$;
grant execute on function pg_temp.save(uuid, text, text[], int) to authenticated;
-- Guarda como la app: p_from y p_to en días desde hoy (null = de por vida).
create function pg_temp.today() returns date language sql as $$ select (now() at time zone 'America/New_York')::date $$;
create function pg_temp.saves(p_id uuid, p_items text, p_times text[], p_from int default null, p_to int default null, p_enabled boolean default null)
returns jsonb language sql as $$
  select public.save_medications('30000000-0000-0000-0000-000000000151', p_id, p_items::jsonb, p_times, 127::smallint,
    pg_temp.today() + p_from, pg_temp.today() + p_to, p_enabled) -> 'ids';
$$;
grant execute on function pg_temp.today(), pg_temp.saves(uuid, text, text[], int, int, boolean) to authenticated;

set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000015e1');
select public.my_medications('40000000-0000-0000-0000-000000000151', 'America/New_York');

-- 1. Permisos y validación: o todas o ninguna.
select pg_temp.login('00000000-0000-0000-0000-0000000015b1');
select throws_ok($$ select pg_temp.saves(null, '[{"name":"A"}]', '{09:00}') $$, '42501', null, 'un familiar no pone pautas');
select pg_temp.login('00000000-0000-0000-0000-0000000015f1');
select throws_ok($$ select pg_temp.saves(null, '[{"name":"A"}]', '{09:00}') $$, '42501', null, 'otra familia tampoco');
select pg_temp.login('00000000-0000-0000-0000-0000000015a1');
select throws_ok($$ select pg_temp.saves(null, '[]', '{09:00}') $$, '22023', null, 'sin medicinas no');
select throws_ok($$ select pg_temp.saves(null, '{"name":"A"}', '{09:00}') $$, '22023', null, 'lista mal formada no');
select throws_ok($$ select pg_temp.saves(null, '[{"name":"A"},{"name":" "}]', '{09:00}') $$, '22023', null, 'una sin nombre: ninguna');
select is((select count(*)::int from public.medications), 0, 'no se guardó la otra');
select throws_ok($$ select pg_temp.saves(null, '[{"name":"A"}]', '{09:00}', 0, null) $$, '22023', null, 'inicio sin fin no');
select throws_ok($$ select pg_temp.saves(null, '[{"name":"A"}]', '{09:00}', 3, 2) $$, '22023', null, 'fin antes del inicio no');
select throws_ok($$ select pg_temp.saves(null, '[{"name":"A"}]', '{09:00}', -5, -1) $$, '22023', null, 'ya terminado no');
select throws_ok($$ select pg_temp.saves(null, '[{"name":"A"}]', '{09:00}', 61, 62) $$, '22023', null, 'inicio a más de 60 días no');

-- 2. Varias a la vez, de por vida.
select is(jsonb_array_length(pg_temp.saves(null, '[{"name":"Tensión","dose":"1 pastilla"},{"name":"Vitamina"}]', array[pg_temp.hm(5)])), 2, 'dos medicinas de una vez');
select is(pg_temp.n('med_sync', '00000000-0000-0000-0000-0000000015e1'), 2, 'el teléfono recibe las dos');
select is((select count(*)::int from public.medications where starts_on is null and ends_on is null and enabled), 2, 'de por vida y encendidas');

-- 3. Tratamientos: el que toca, el que empieza mañana y el que terminó ayer.
select pg_temp.saves(null, '[{"name":"Antibiótico"}]', array[pg_temp.hm(5)], 0, 6);
select pg_temp.saves(null, '[{"name":"Mañana"}]', array[pg_temp.hm(5)], 1, 7);
select pg_temp.saves(null, '[{"name":"Ayer"}]', array[pg_temp.hm(5)], 0, 6);
reset role;
update public.medications set starts_on = pg_temp.today() - 7, ends_on = (now() at time zone 'America/New_York' - interval '5 minutes')::date - 1 where name = 'Ayer';
update public.medications set starts_on = (now() at time zone 'America/New_York' - interval '5 minutes')::date where name = 'Antibiótico';
update public.medications set starts_on = (now() at time zone 'America/New_York' - interval '5 minutes')::date + 1 where name = 'Mañana';
update public.medications set updated_at = now() - interval '1 day';
select is(private.process_medications(), 1, 'una sola toma a su hora');
select is((select string_agg(name, ',' order by name) from public.medication_doses), 'Antibiótico,Tensión,Vitamina',
  'ni el que no ha empezado ni el terminado');
select is((select payload ->> 'ends_on' from public.family_notices where kind = 'med_sync' and payload ->> 'name' = 'Antibiótico'),
  (pg_temp.today() + 6)::text, 'el teléfono sabe cuándo termina');
update public.medications set ends_on = pg_temp.today() - 3 where name = 'Ayer';
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000015e1');
select is(jsonb_array_length(public.my_medications('40000000-0000-0000-0000-000000000151', null) -> 'items'), 4, 'el terminado no va al teléfono');

-- 4. Cambiar, repetir y pasar a «de por vida».
select pg_temp.login('00000000-0000-0000-0000-0000000015a1');
create temporary table ids as select name, id from public.medications;
select throws_ok($$ select pg_temp.saves((select id from ids where name = 'Ayer'), '[{"name":"A"},{"name":"B"}]', '{09:00}') $$, '22023', null,
  'cambiar es de una en una');
select public.set_medication_state((select id from ids where name = 'Ayer'), 'off');
select lives_ok($$ select pg_temp.saves((select id from ids where name = 'Ayer'), '[{"name":"Ayer"}]', '{09:00}', 0, 4) $$, 'cambiar fechas');
select is((select enabled from public.medications where name = 'Ayer'), false, 'cambiar no la enciende');
select lives_ok($$ select pg_temp.saves((select id from ids where name = 'Ayer'), '[{"name":"Ayer"}]', '{09:00}', 0, 4, true) $$, 'repetir');
select is((select enabled from public.medications where name = 'Ayer'), true, 'repetir sí');
select lives_ok($$ select pg_temp.saves((select id from ids where name = 'Antibiótico'), '[{"name":"Antibiótico"}]', '{09:00}') $$, 'a de por vida');
select is((select ends_on from public.medications where name = 'Antibiótico'), null, 'sin fecha de fin');

-- 5. La app 0.9.0 (función antigua) no borra las fechas de un tratamiento.
select public.save_medication('30000000-0000-0000-0000-000000000151', (select id from ids where name = 'Ayer'), 'Ayer', '', '{10:00}', 127::smallint);
select is((select ends_on from public.medications where name = 'Ayer'), pg_temp.today() + 4, 'la app anterior respeta las fechas');

-- 6. Tope.
select throws_ok($$ select pg_temp.saves(null, (select jsonb_agg(jsonb_build_object('name', 'M' || g)) from generate_series(1, 10) g)::text, '{09:00}')
  from generate_series(1, 2) $$, '22023', null, 'no más de 20 en marcha');

select * from finish();
rollback;

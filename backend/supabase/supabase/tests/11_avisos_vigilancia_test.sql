-- 0.6.0: avisos a la familia (batería, sin señales, atendida/resuelta), vigilancia interna,
-- borrado de ubicaciones a los 7 días y tiempos del SOS. Datos ficticios.
begin;
create extension if not exists pgtap with schema extensions;
select plan(32);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000011a1', 'av-a@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000011b1', 'av-b@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000011e1', 'av-p@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000011f1', 'av-x@ejemplo.test', 'authenticated', 'authenticated');
insert into public.workspaces (id, name) values
  ('10000000-0000-0000-0000-000000000111', 'Familia ficticia V'),
  ('10000000-0000-0000-0000-000000000112', 'Familia ficticia W');
insert into public.workspace_members (id, workspace_id, user_id, role, status, display_name) values
  ('20000000-0000-0000-0000-0000000011a1', '10000000-0000-0000-0000-000000000111', '00000000-0000-0000-0000-0000000011a1', 'admin', 'active', 'Ana Ficticia'),
  ('20000000-0000-0000-0000-0000000011b1', '10000000-0000-0000-0000-000000000111', '00000000-0000-0000-0000-0000000011b1', 'caregiver', 'active', 'Bea Ficticia'),
  ('20000000-0000-0000-0000-0000000011e1', '10000000-0000-0000-0000-000000000111', '00000000-0000-0000-0000-0000000011e1', 'protected', 'active', 'Persona'),
  ('20000000-0000-0000-0000-0000000011f1', '10000000-0000-0000-0000-000000000112', '00000000-0000-0000-0000-0000000011f1', 'admin', 'active', 'Xavi Ficticio');
insert into public.member_permissions (member_id, capability) values
  ('20000000-0000-0000-0000-0000000011a1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000011b1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000011f1', 'receive_sos');
insert into public.protected_people (id, workspace_id, member_id, display_name) values
  ('30000000-0000-0000-0000-000000000111', '10000000-0000-0000-0000-000000000111', '20000000-0000-0000-0000-0000000011e1', 'Abuela');
insert into public.devices (id, workspace_id, protected_person_id, user_id, platform) values
  ('40000000-0000-0000-0000-000000000111', '10000000-0000-0000-0000-000000000111', '30000000-0000-0000-0000-000000000111', '00000000-0000-0000-0000-0000000011e1', 'android');
delete from private.platform_admins;
insert into private.platform_admins (user_id) values ('00000000-0000-0000-0000-0000000011a1');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.login(uuid) to authenticated, anon;
create function pg_temp.notices(p_kind text) returns integer language sql security definer as $$
  select count(*)::int from public.family_notices where kind = p_kind;
$$;
grant execute on function pg_temp.notices(text) to authenticated;
create function pg_temp.body(p_kind text) returns text language sql security definer as $$
  select body from public.family_notices where kind = p_kind limit 1;
$$;
grant execute on function pg_temp.body(text) to authenticated;
create function pg_temp.pt(p_bat int, p_ago interval) returns jsonb language sql as $$
  select public.report_locations('40000000-0000-0000-0000-000000000111', jsonb_build_array(
    jsonb_build_object('lat', 40.1, 'lon', -3.7, 'battery_pct', p_bat, 'recorded_at', now() - p_ago)));
$$;
grant execute on function pg_temp.pt(int, interval) to authenticated;
create temp table ids (name text primary key, id uuid);
grant all on ids to authenticated, service_role;

-- Batería: un aviso por bajada (a los 2 familiares), sin repetir hasta recuperarse.
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000011e1');
select pg_temp.pt(50, '30 minutes');
select is(pg_temp.notices('battery_low'), 0, 'batería al 50 %: sin aviso');
select pg_temp.pt(18, '20 minutes');
select is(pg_temp.notices('battery_low'), 2, 'batería al 18 %: aviso a los 2 familiares');
select pg_temp.pt(12, '10 minutes');
select is(pg_temp.notices('battery_low'), 2, 'sigue baja: no se repite');
select pg_temp.pt(25, '9 minutes');
select pg_temp.pt(15, '8 minutes');
select is(pg_temp.notices('battery_low'), 2, 'sube al 25 % (no llega al 30 %) y baja: no se repite');
select pg_temp.pt(80, '7 minutes');
select pg_temp.pt(19, '6 minutes');
select is(pg_temp.notices('battery_low'), 4, 'recuperada y vuelve a bajar: nuevo aviso');
-- Una posición antigua que llega tarde no cuenta.
select pg_temp.pt(5, '3 hours');
select is(pg_temp.notices('battery_low'), 4, 'posición atrasada: no cuenta');
select ok(pg_temp.body('battery_low') like '%Abuela%',
  'el aviso lleva el nombre del perfil');

-- Cada familiar ve solo sus avisos; otra familia no ve nada.
select pg_temp.login('00000000-0000-0000-0000-0000000011a1');
select is((select count(*)::int from public.family_notices), 2, 'Ana ve sus 2 avisos');
select pg_temp.login('00000000-0000-0000-0000-0000000011f1');
select is((select count(*)::int from public.family_notices), 0, 'otra familia no ve avisos');
select throws_ok($$ insert into public.family_notices (recipient_user_id, kind, title, body) values (auth.uid(), 'battery_low', 'x', 'y') $$,
  '42501', null, 'los clientes no crean avisos');
select throws_ok($$ select public.claim_notice_batch(10) $$, '42501', null, 'los clientes no reservan avisos');

-- Sin señales: sin posiciones en 60 min → un aviso; vuelve → aviso de vuelta.
reset role;
update public.location_samples set received_at = now() - interval '90 minutes';
select is(private.check_offline(), 0, 'app anterior a 0.6.0 (sin envío periódico): no se vigila');
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000011e1');
select lives_ok($$ select public.device_hello('40000000-0000-0000-0000-000000000111', '0.6.0') $$, 'el teléfono dice su versión');
reset role;
select is(private.check_offline(), 1, 'sin señales 90 min: se detecta');
select is(private.check_offline(), 0, 'no se repite');
select is(pg_temp.notices('device_offline'), 2, 'aviso «sin noticias» a los 2 familiares');
select ok(pg_temp.body('device_offline') like 'Hace 90 min%',
  'el aviso dice cuánto tiempo lleva');
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000011e1');
select pg_temp.pt(70, '1 minute');
select is(pg_temp.notices('device_back'), 2, 'vuelve a dar señales: aviso');
reset role;
-- Con el consentimiento retirado no se avisa (no comparte ubicación a propósito).
insert into public.protected_consents (workspace_id, protected_person_id, device_id, text_version, accepted_at, withdrawn_at)
values ('10000000-0000-0000-0000-000000000111', '30000000-0000-0000-0000-000000000111',
        '40000000-0000-0000-0000-000000000111', 'v1', now() - interval '1 day', now());
update public.location_samples set received_at = now() - interval '3 hours';
select is(private.check_offline(), 0, 'consentimiento retirado: sin aviso');
delete from public.protected_consents;

-- Atender / resolver: aviso a los demás (no a quien lo hace), en modo simulado sale «sent».
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000011e1');
insert into ids select 'sos', (public.create_sos('40000000-0000-0000-0000-000000000111', gen_random_uuid(), 'SIM-01', now()) ->> 'alert_id')::uuid;
select lives_ok($$ select public.set_sos_source('40000000-0000-0000-0000-000000000111', (select id from ids where name = 'sos'), 'widget') $$,
  'el teléfono indica que salió del widget');
select pg_temp.login('00000000-0000-0000-0000-0000000011a1');
select public.accept_sos((select id from ids where name = 'sos'));
reset role;
select is((select array_agg(recipient_user_id) from public.family_notices where kind = 'sos_accepted'),
  array['00000000-0000-0000-0000-0000000011b1'::uuid], 'atiende Ana: avisa solo a Bea');
select is((select title from public.family_notices where kind = 'sos_accepted'), '👍 Ana atiende a Abuela',
  'texto con el nombre de pila');
select is((select count(*)::int from public.family_notices where status = 'pending'), 0,
  'modo simulado: ningún aviso queda pendiente');

-- Tiempos: confirmación por teléfono y línea de tiempos para la familia.
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000011b1');
insert into ids select 'ob', id from public.notification_outbox
  where sos_event_id = (select id from ids where name = 'sos') and recipient_user_id = auth.uid() and reason = 'sos_created';
select is((public.confirm_push_delivery((select id from ids where name = 'ob'), 'HONOR X5c') ->> 'recorded')::boolean, true,
  'primer teléfono confirma');
select is((public.confirm_push_delivery((select id from ids where name = 'ob'), 'Xiaomi 13') ->> 'recorded')::boolean, false,
  'segundo teléfono del mismo familiar también queda registrado');
select is(jsonb_array_length(public.sos_timing((select id from ids where name = 'sos')) -> 'receipts'), 2,
  'sos_timing: un recibo por teléfono');
select is(public.sos_timing((select id from ids where name = 'sos')) ->> 'source', 'widget', 'sos_timing: origen');
select pg_temp.login('00000000-0000-0000-0000-0000000011f1');
select throws_ok($$ select public.sos_timing((select id from ids where name = 'sos')) $$, 'P0002', null,
  'otra familia no ve los tiempos');

-- Vigilancia: ubicaciones de más de 8 días sin borrar = problema → push al admin de plataforma.
reset role;
insert into public.location_samples (workspace_id, protected_person_id, device_id, lat, lon, recorded_at)
values ('10000000-0000-0000-0000-000000000111', '30000000-0000-0000-0000-000000000111',
        '40000000-0000-0000-0000-000000000111', 1, 1, now() - interval '9 days');
select is((private.health_check() ->> 'ok')::boolean, false, 'vigilancia detecta ubicaciones sin borrar');
select is((select array_agg(recipient_user_id) from public.family_notices where kind = 'server_problem'),
  array['00000000-0000-0000-0000-0000000011a1'::uuid], 'aviso solo al administrador de la plataforma');
select private.purge_locations();
select is((private.health_check() ->> 'ok')::boolean, true, 'tras el borrado diario, todo en orden');
select is(pg_temp.notices('server_ok'), 1, 'aviso de recuperación');

select * from finish();
rollback;

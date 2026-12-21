-- Ubicación real (report_locations, RLS, retención) y push (tokens, lote solo service_role). Datos ficticios.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000006a1', 'loc-a@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000006c1', 'loc-c@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000006e1', 'loc-p@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000006a2', 'loc-x@ejemplo.test', 'authenticated', 'authenticated');
insert into public.workspaces (id, name) values
  ('10000000-0000-0000-0000-000000000061', 'Familia ficticia L'),
  ('10000000-0000-0000-0000-000000000062', 'Familia ficticia X');
insert into public.workspace_members (id, workspace_id, user_id, role, status, display_name) values
  ('20000000-0000-0000-0000-0000000006a1', '10000000-0000-0000-0000-000000000061', '00000000-0000-0000-0000-0000000006a1', 'admin', 'active', 'Familiar A'),
  ('20000000-0000-0000-0000-0000000006c1', '10000000-0000-0000-0000-000000000061', '00000000-0000-0000-0000-0000000006c1', 'caregiver', 'active', 'Familiar C'),
  ('20000000-0000-0000-0000-0000000006e1', '10000000-0000-0000-0000-000000000061', '00000000-0000-0000-0000-0000000006e1', 'protected', 'active', 'Persona protegida'),
  ('20000000-0000-0000-0000-0000000006a2', '10000000-0000-0000-0000-000000000062', '00000000-0000-0000-0000-0000000006a2', 'admin', 'active', 'Familiar X');
insert into public.member_permissions (member_id, capability) values
  ('20000000-0000-0000-0000-0000000006a1', 'receive_sos'),
  ('20000000-0000-0000-0000-0000000006c1', 'view_location'),
  ('20000000-0000-0000-0000-0000000006a2', 'receive_sos');
insert into public.protected_people (id, workspace_id, member_id, display_name) values
  ('30000000-0000-0000-0000-000000000061', '10000000-0000-0000-0000-000000000061', '20000000-0000-0000-0000-0000000006e1', 'Persona protegida');
insert into public.devices (id, workspace_id, protected_person_id, user_id, platform) values
  ('40000000-0000-0000-0000-000000000061', '10000000-0000-0000-0000-000000000061', '30000000-0000-0000-0000-000000000061', '00000000-0000-0000-0000-0000000006e1', 'android');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.login(uuid) to authenticated, anon;
create temp table ids (name text primary key, id uuid);
grant all on ids to authenticated, service_role;

set local role authenticated;
-- El teléfono protegido envía posiciones (una futura y una duplicada se ignoran).
select pg_temp.login('00000000-0000-0000-0000-0000000006e1');
select is((public.report_locations('40000000-0000-0000-0000-000000000061', jsonb_build_array(
  jsonb_build_object('lat', 40.1, 'lon', -3.7, 'accuracy_m', 10, 'battery_pct', 80, 'recorded_at', now() - interval '10 minutes'),
  jsonb_build_object('lat', 40.2, 'lon', -3.6, 'recorded_at', now() - interval '1 minute'),
  jsonb_build_object('lat', 40.2, 'lon', -3.6, 'recorded_at', now() - interval '1 minute'),
  jsonb_build_object('lat', 40.3, 'lon', -3.5, 'recorded_at', now() + interval '1 hour'),
  jsonb_build_object('lat', 40.3, 'lon', -3.5, 'recorded_at', now() - interval '30 days')
)) ->> 'accepted')::int, 2, 'se aceptan 2 posiciones válidas');
select throws_ok($$ select public.report_locations('40000000-0000-0000-0000-000000000061', jsonb_build_array(jsonb_build_object('lat', 95, 'lon', 0, 'recorded_at', now() - interval '1 minute'))) $$,
  '22023', null, 'latitud imposible: invalid_input');
select throws_ok($$ select public.report_locations('40000000-0000-0000-0000-000000000061', '[]') $$,
  '22023', null, 'lote vacío: invalid_input');
select throws_ok($$ insert into public.location_samples (workspace_id, protected_person_id, device_id, lat, lon, recorded_at) values ('10000000-0000-0000-0000-000000000061', '30000000-0000-0000-0000-000000000061', '40000000-0000-0000-0000-000000000061', 1, 1, now()) $$,
  '42501', null, 'sin INSERT directo');

-- Un familiar no puede enviar posiciones con el dispositivo del protegido.
select pg_temp.login('00000000-0000-0000-0000-0000000006a1');
select throws_ok($$ select public.report_locations('40000000-0000-0000-0000-000000000061', '[{"lat": 1, "lon": 1, "recorded_at": "2026-12-09T10:00:00Z"}]') $$,
  '42501', null, 'un familiar no envía posiciones ajenas');
-- Familiares con permiso de ubicación la ven (también un cuidador sin receive_sos).
select is((select count(*)::int from public.location_samples), 2, 'el administrador ve el historial');
select is((select lat from public.latest_locations()), 40.2::double precision, 'latest_locations da la última posición');
select pg_temp.login('00000000-0000-0000-0000-0000000006c1');
select is((select count(*)::int from public.location_samples), 2, 'el cuidador ve el historial');
-- Otra familia no ve nada.
select pg_temp.login('00000000-0000-0000-0000-0000000006a2');
select is((select count(*)::int from public.location_samples), 0, 'otra familia no ve ubicaciones');
select is((select count(*)::int from public.latest_locations()), 0, 'otra familia: latest_locations vacío');

-- Tokens push: registro propio, sin lectura directa, sin acceso al lote.
select pg_temp.login('00000000-0000-0000-0000-0000000006a1');
select is((public.register_push_token('token-ficticio-familiar-a') ->> 'registered')::boolean, true, 'registra su token');
select throws_ok($$ select * from public.push_tokens $$, '42501', null, 'los clientes no leen tokens');
select throws_ok($$ select public.claim_push_batch(10) $$, '42501', null, 'los clientes no reservan avisos');
select throws_ok($$ select public.record_push_results('[]') $$, '42501', null, 'los clientes no registran resultados');

-- Modo FCM: el lote lleva el token del familiar con receive_sos y resuelve el resto.
reset role;
update private.settings set value = 2 where key = 'push_mode';
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000006e1');
insert into ids select 'alert', (public.create_sos('40000000-0000-0000-0000-000000000061', gen_random_uuid(), 'SIM-01', now()) ->> 'alert_id')::uuid;
reset role;
select is(private.process_outbox(), 0, 'en modo FCM el trabajador simulado no procesa');
set local role service_role;

select is(jsonb_array_length(public.claim_push_batch(10)), 1, 'el lote trae el aviso del familiar con token');
select is(jsonb_array_length(public.claim_push_batch(10)), 0, 'un aviso reservado no se reserva dos veces');
select is(public.record_push_results(jsonb_build_array(jsonb_build_object(
  'outbox_id', (select id from public.notification_outbox where sos_event_id = (select id from ids where name = 'alert')),
  'result', 'provider_accepted', 'invalid_tokens', jsonb_build_array('token-ficticio-familiar-a')))), 1, 'resultado registrado');
reset role;
select is((select count(*)::int from public.push_tokens), 0, 'un token inválido se borra');

-- Confirmación de entrega: solo el destinatario, una vez.
select ok(exists (select 1 from pg_trigger where tgname = 'notification_outbox_kick_push'), 'el outbox despierta el envío al insertar');
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000006a2');
select throws_ok(format('select public.confirm_push_delivery(%L)', (select id from public.notification_outbox where sos_event_id = (select id from ids where name = 'alert'))),
  'P0002', null, 'otro usuario no confirma avisos ajenos');
select pg_temp.login('00000000-0000-0000-0000-0000000006a1');
select is((public.confirm_push_delivery((select id from public.notification_outbox where sos_event_id = (select id from ids where name = 'alert'))) ->> 'recorded')::boolean, true, 'el destinatario confirma la entrega');
select is((public.confirm_push_delivery((select id from public.notification_outbox where sos_event_id = (select id from ids where name = 'alert'))) ->> 'recorded')::boolean, false, 'la segunda confirmación no cambia nada');
select isnt((select delivered_at from public.notification_outbox where sos_event_id = (select id from ids where name = 'alert')), null, 'delivered_at registrado');

select * from finish();
rollback;

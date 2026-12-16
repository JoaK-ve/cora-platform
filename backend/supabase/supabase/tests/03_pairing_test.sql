-- I2 · Alta de familia, persona protegida, emparejamiento y revocación de dispositivos.
-- Datos ficticios. Las cuentas de dispositivo las crea en la realidad la función `pair-device`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(52);

insert into auth.users (id, email, aud, role, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'familiar-a@ejemplo.test', 'authenticated', 'authenticated', '{}'),
  ('00000000-0000-0000-0000-0000000000b1', 'familiar-b@ejemplo.test', 'authenticated', 'authenticated', '{}'),
  ('00000000-0000-0000-0000-0000000000a2', 'familiar-a2@ejemplo.test', 'authenticated', 'authenticated', '{}'),
  ('00000000-0000-0000-0000-0000000000f1', 'familiar-f@ejemplo.test', 'authenticated', 'authenticated', '{}'),
  ('00000000-0000-0000-0000-0000000000d1', 'device-1@devices.cora.invalid', 'authenticated', 'authenticated', '{"cora_kind":"device"}'),
  ('00000000-0000-0000-0000-0000000000d2', 'device-2@devices.cora.invalid', 'authenticated', 'authenticated', '{"cora_kind":"device"}'),
  ('00000000-0000-0000-0000-0000000000d3', 'device-3@devices.cora.invalid', 'authenticated', 'authenticated', '{"cora_kind":"device"}');
-- 0.5.0 (DP-02): crear familias sin código de alta es solo del propietario de la plataforma.
insert into private.platform_admins (user_id) values
  ('00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-0000000000a2');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.login(uuid) to authenticated, service_role;
create temp table v (name text primary key, val text);
grant all on v to authenticated, service_role;
create function pg_temp.v(p text) returns text language sql as $$ select val from v where name = p $$;
grant execute on function pg_temp.v(text) to authenticated, service_role;

-- ------------------------------------------------------------------ Alta de familia
set local role authenticated;
select set_config('request.jwt.claims', '', true);
select throws_ok($$ select public.create_workspace('Familia ficticia', 'Familiar A') $$,
  '28000', 'not_authenticated', 'Sin sesión no se crea una familia');

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
insert into v select 'w1', public.create_workspace('Familia ficticia 1', 'Familiar A') ->> 'workspace_id';
select ok(pg_temp.v('w1') is not null, 'Un familiar crea su familia');
select is(
  (select array_agg(p.capability::text order by p.capability) from public.member_permissions p
   join public.workspace_members m on m.id = p.member_id
   where m.workspace_id = pg_temp.v('w1')::uuid and m.user_id = auth.uid() and m.role = 'admin'),
  array['receive_sos', 'manage_members'], 'Quien crea la familia es administrador con ambos permisos');
select throws_ok($$ select public.create_workspace('', 'Familiar A') $$,
  '22023', 'invalid_input', 'Nombre vacío rechazado');
select public.create_workspace('Familia extra 1', 'Familiar A');
select public.create_workspace('Familia extra 2', 'Familiar A');
select throws_ok($$ select public.create_workspace('Familia extra 3', 'Familiar A') $$,
  '54000', 'limit_reached', 'Máximo de familias por cuenta (configurable)');

select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
insert into v select 'w2', public.create_workspace('Familia ficticia 2', 'Familiar A2') ->> 'workspace_id';

-- Cuidador B sin manage_members en la familia 1 (las invitaciones llegan en un incremento posterior).
reset role;
insert into public.workspace_members (id, workspace_id, user_id, role, display_name)
values ('20000000-0000-0000-0000-0000000000b1', pg_temp.v('w1')::uuid, '00000000-0000-0000-0000-0000000000b1', 'caregiver', 'Familiar B');
insert into public.member_permissions (member_id, capability) values ('20000000-0000-0000-0000-0000000000b1', 'receive_sos');
set local role authenticated;

-- ------------------------------------------------------------------ Persona protegida y código
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
insert into v select 'p1', public.create_protected_person(pg_temp.v('w1')::uuid, 'Persona protegida 1') ->> 'protected_person_id';
select ok(pg_temp.v('p1') is not null, 'El administrador da de alta a la persona protegida');

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select throws_ok(format('select public.create_protected_person(%L, %L)', pg_temp.v('w1'), 'Otra'),
  '42501', 'forbidden', 'Un cuidador sin manage_members no da de alta personas protegidas');
select throws_ok(format('select public.create_pairing_code(%L)', pg_temp.v('p1')),
  '42501', 'forbidden', 'Un cuidador sin manage_members no genera códigos');

select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
select throws_ok(format('select public.create_protected_person(%L, %L)', pg_temp.v('w1'), 'Intrusa'),
  '42501', 'forbidden', 'Otra familia no puede dar de alta personas en la familia 1');
select throws_ok(format('select public.create_pairing_code(%L)', pg_temp.v('p1')),
  '42501', 'forbidden', 'Otra familia no puede generar códigos para la familia 1');

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
insert into v select 'c1', public.create_pairing_code(pg_temp.v('p1')::uuid) ->> 'code';
select matches(pg_temp.v('c1'), '^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$', 'Código XXXX-XXXX con alfabeto Crockford');
reset role;
select is(
  (select expires_at - created_at from public.pairing_codes where protected_person_id = pg_temp.v('p1')::uuid
   and used_at is null and invalidated_at is null),
  interval '10 minutes', 'El código caduca a los 10 minutos');
select is((select count(*)::int from public.pairing_codes where code_hash = convert_to(pg_temp.v('c1'), 'UTF8')),
  0, 'El código no se guarda en claro');
set local role authenticated;
select throws_ok($$ select count(*) from public.pairing_codes $$, '42501', null,
  'Los clientes no pueden leer los códigos');
select ok(
  not has_function_privilege('authenticated', 'public.redeem_pairing_code(text, uuid, text, text)', 'execute')
  and not has_function_privilege('anon', 'public.redeem_pairing_code(text, uuid, text, text)', 'execute')
  and not has_function_privilege('authenticated', 'public.check_pairing_code(text)', 'execute')
  and not has_function_privilege('anon', 'public.check_pairing_code(text)', 'execute'),
  'Solo el servidor puede validar y canjear códigos');

-- ------------------------------------------------------------------ Canje (service_role)
set local role service_role;
select ok(public.check_pairing_code(pg_temp.v('c1')), 'El código recién creado es válido');
select ok(public.check_pairing_code(lower(replace(pg_temp.v('c1'), '-', ' '))), 'Se acepta en minúsculas y sin guion');
select ok(not public.check_pairing_code('ZZZZ-ZZZZ'), 'Un código inventado no es válido');
select throws_ok(format('select public.redeem_pairing_code(%L, %L, %L, null)', pg_temp.v('c1'), '00000000-0000-0000-0000-0000000000f1', 'android'),
  '42501', 'forbidden', 'Una cuenta de familiar no se puede convertir en dispositivo');
select throws_ok(format('select public.redeem_pairing_code(%L, %L, %L, null)', pg_temp.v('c1'), '00000000-0000-0000-0000-0000000000d1', 'ios'),
  '22023', 'invalid_input', 'Plataforma no admitida');

insert into v select 'dev1', public.redeem_pairing_code(pg_temp.v('c1'), '00000000-0000-0000-0000-0000000000d1', 'android', 'Teléfono de prueba') ->> 'device_id';
select ok(pg_temp.v('dev1') is not null, 'Un código válido empareja el dispositivo');
select is((select protected_person_id::text from public.devices where id = pg_temp.v('dev1')::uuid),
  pg_temp.v('p1'), 'El dispositivo queda vinculado a la persona protegida');

select throws_ok(format('select public.redeem_pairing_code(%L, %L, %L, null)', pg_temp.v('c1'), '00000000-0000-0000-0000-0000000000d2', 'android'),
  'P0002', 'invalid_code', 'Un código usado no se puede reutilizar');
select ok(not public.check_pairing_code(pg_temp.v('c1')), 'Un código usado ya no es válido');
select throws_ok(format('select public.redeem_pairing_code(%L, %L, %L, null)', 'ZZZZ-ZZZZ', '00000000-0000-0000-0000-0000000000d2', 'android'),
  'P0002', 'invalid_code', 'Un código inventado no empareja');

-- Un código nuevo invalida el anterior sin usar.
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
insert into v select 'c2', public.create_pairing_code(pg_temp.v('p1')::uuid) ->> 'code';
insert into v select 'c3', public.create_pairing_code(pg_temp.v('p1')::uuid) ->> 'code';
set local role service_role;
select throws_ok(format('select public.redeem_pairing_code(%L, %L, %L, null)', pg_temp.v('c2'), '00000000-0000-0000-0000-0000000000d2', 'android'),
  'P0002', 'invalid_code', 'Generar un código nuevo invalida el anterior');
select throws_ok(format('select public.redeem_pairing_code(%L, %L, %L, null)', pg_temp.v('c3'), '00000000-0000-0000-0000-0000000000d1', 'android'),
  '42501', 'forbidden', 'Una cuenta que ya tiene dispositivo no puede emparejar otro');

-- Caducidad (se simula moviendo expires_at como propietario).
reset role;
update public.pairing_codes set expires_at = now() where code_hash = private.pairing_code_hash(pg_temp.v('c3'));
set local role service_role;
select ok(not public.check_pairing_code(pg_temp.v('c3')), 'Un código caducado no es válido');
select throws_ok(format('select public.redeem_pairing_code(%L, %L, %L, null)', pg_temp.v('c3'), '00000000-0000-0000-0000-0000000000d2', 'android'),
  'P0002', 'invalid_code', 'Un código caducado no empareja');
reset role;
update public.pairing_codes set expires_at = now() + interval '1 second' where code_hash = private.pairing_code_hash(pg_temp.v('c3'));
set local role service_role;
insert into v select 'dev2', public.redeem_pairing_code(pg_temp.v('c3'), '00000000-0000-0000-0000-0000000000d2', 'android', null) ->> 'device_id';
select ok(pg_temp.v('dev2') is not null, 'Antes de caducar sí empareja (segundo teléfono de la misma persona)');

-- ------------------------------------------------------------------ El teléfono emparejado
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
select is((select count(*)::int from public.workspaces), 1, 'El teléfono ve solo su familia');
select is((select count(*)::int from public.workspace_members), 2, 'El teléfono ve los nombres de su familia');
select is((select count(*)::int from public.protected_people), 1, 'El teléfono ve solo a su persona protegida');
select is((select count(*)::int from public.devices), 1, 'El teléfono ve solo su dispositivo');
insert into v select 'alert', public.create_sos(pg_temp.v('dev1')::uuid, gen_random_uuid(), 'SIM-01', now()) ->> 'alert_id';
select ok(pg_temp.v('alert') is not null, 'El teléfono emparejado puede crear una alerta de prueba');
select throws_ok(format('select public.create_sos(%L, gen_random_uuid(), %L, now())', pg_temp.v('dev2'), 'SIM-01'),
  '42501', 'forbidden', 'Un teléfono no puede usar otro dispositivo, aunque sea de la misma persona');
select throws_ok($$ select public.create_workspace('Familia del teléfono', 'Teléfono') $$,
  '42501', 'forbidden', 'Una cuenta de dispositivo no puede crear familias');
select throws_ok(format('select public.create_pairing_code(%L)', pg_temp.v('p1')),
  '42501', 'forbidden', 'Una cuenta de dispositivo no puede generar códigos');
select throws_ok(format('select public.revoke_device(%L)', pg_temp.v('dev2')),
  '42501', 'forbidden', 'Una cuenta de dispositivo no puede revocar dispositivos');

select pg_temp.login('00000000-0000-0000-0000-0000000000a2');
select is((select count(*)::int from public.devices where id = pg_temp.v('dev1')::uuid), 0,
  'Otra familia no ve el dispositivo');

-- ------------------------------------------------------------------ Revocación
select throws_ok(format('select public.revoke_device(%L)', pg_temp.v('dev1')),
  '42501', 'forbidden', 'Otra familia no puede revocar el dispositivo');
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select throws_ok(format('select public.revoke_device(%L)', pg_temp.v('dev1')),
  '42501', 'forbidden', 'Un cuidador sin manage_members no puede revocar');

reset role;
insert into auth.sessions (id, user_id, created_at, updated_at)
values (gen_random_uuid(), '00000000-0000-0000-0000-0000000000d1', now(), now());
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select is(public.revoke_device(pg_temp.v('dev1')::uuid) ->> 'result', 'revoked', 'El administrador revoca el dispositivo');
select is(public.revoke_device(pg_temp.v('dev1')::uuid) ->> 'result', 'already_revoked', 'Revocar dos veces es idempotente');
reset role;
select is((select count(*)::int from auth.sessions where user_id = '00000000-0000-0000-0000-0000000000d1'), 0,
  'La revocación cierra las sesiones del teléfono');
select is((select banned_until from auth.users where id = '00000000-0000-0000-0000-0000000000d1'), 'infinity'::timestamptz,
  'La cuenta del teléfono queda bloqueada');

set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
select throws_ok(format('select public.create_sos(%L, gen_random_uuid(), %L, now())', pg_temp.v('dev1'), 'SIM-01'),
  '42501', 'forbidden', 'Un dispositivo revocado no puede crear alertas aunque su token siga vigente');
select is((select count(*)::int from public.workspaces), 0, 'Un dispositivo revocado deja de ver la familia');
select is((select count(*)::int from public.sos_events), 0, 'Un dispositivo revocado deja de ver las alertas');
select throws_ok(format('select public.cancel_sos(%L)', pg_temp.v('alert')),
  'P0002', 'not_found', 'Un dispositivo revocado no puede cancelar');

select pg_temp.login('00000000-0000-0000-0000-0000000000d2');
select is((select count(*)::int from public.sos_events), 1, 'El otro teléfono de la persona sigue funcionando');

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select is(
  (select array_agg(distinct action order by action) from public.audit_logs
   where workspace_id = pg_temp.v('w1')::uuid and action like any (array['device.%', 'pairing_code.%', 'protected_person.%'])),
  array['device.paired', 'device.revoked', 'pairing_code.created', 'protected_person.created'],
  'Alta, códigos, emparejamiento y revocación quedan auditados');

select * from finish();
rollback;

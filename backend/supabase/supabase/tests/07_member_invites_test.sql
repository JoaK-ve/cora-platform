-- 0.3.0 · Invitar a un familiar: código de un solo uso, canje con cuenta propia, recibe SOS.
-- Datos ficticios.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email, aud, role, raw_app_meta_data) values
  ('00000000-0000-0000-0000-0000000007a1', 'admin-7@ejemplo.test', 'authenticated', 'authenticated', '{}'),
  ('00000000-0000-0000-0000-0000000007b1', 'familiar-7b@ejemplo.test', 'authenticated', 'authenticated', '{}'),
  ('00000000-0000-0000-0000-0000000007c1', 'intruso-7@ejemplo.test', 'authenticated', 'authenticated', '{}'),
  ('00000000-0000-0000-0000-0000000007d1', 'device-7@devices.cora.invalid', 'authenticated', 'authenticated', '{"cora_kind":"device"}');
insert into private.platform_admins (user_id) values ('00000000-0000-0000-0000-0000000007a1');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.login(uuid) to authenticated, service_role;
create temp table v (name text primary key, val text);
grant all on v to authenticated, service_role;
create function pg_temp.v(p text) returns text language sql as $$ select val from v where name = p $$;
grant execute on function pg_temp.v(text) to authenticated, service_role;

set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000007a1');
insert into v select 'w', public.create_workspace('Familia invitaciones', 'Familiar A') ->> 'workspace_id';
insert into v select 'c1', public.create_member_invite(pg_temp.v('w')::uuid) ->> 'code';
select matches(pg_temp.v('c1'), '^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$', 'Código XXXX-XXXX');
insert into v select 'c2', public.create_member_invite(pg_temp.v('w')::uuid) ->> 'code';

-- Sin permiso no se generan códigos.
select pg_temp.login('00000000-0000-0000-0000-0000000007c1');
select throws_ok(format('select public.create_member_invite(%L)', pg_temp.v('w')),
  '42501', 'forbidden', 'Quien no es administrador no genera invitaciones');

-- El código anterior queda invalidado al generar otro.
select pg_temp.login('00000000-0000-0000-0000-0000000007b1');
select is(public.redeem_member_invite(pg_temp.v('c1'), 'Familiar B') ->> 'error', 'invalid_code',
  'El primer código deja de valer al generar otro');
select throws_ok(format('select public.redeem_member_invite(%L, %L)', pg_temp.v('c2'), ''),
  '22023', 'invalid_input', 'Nombre vacío rechazado');

-- Canje correcto: familiar con receive_sos, sin manage_members.
insert into v select 'm', public.redeem_member_invite(lower(pg_temp.v('c2')), ' Familiar B ') ->> 'member_id';
select ok(pg_temp.v('m') is not null, 'El familiar se une con el código (sin distinguir mayúsculas)');
reset role;
select is((select role::text from public.workspace_members where id = pg_temp.v('m')::uuid), 'caregiver',
  'Entra como familiar');
select is((select display_name from public.workspace_members where id = pg_temp.v('m')::uuid), 'Familiar B',
  'Nombre recortado');
select is(
  (select array_agg(capability::text order by capability::text) from public.member_permissions where member_id = pg_temp.v('m')::uuid),
  array['receive_sos', 'view_location'], 'Recibe los SOS y ve la ubicación, no gestiona miembros');
select ok(
  '00000000-0000-0000-0000-0000000007b1'::uuid in (select private.sos_recipients(pg_temp.v('w')::uuid, false)),
  'Está entre los destinatarios del SOS');
select is((select count(*)::int from public.audit_logs where action = 'member_invite.redeemed'
  and workspace_id = pg_temp.v('w')::uuid), 1, 'Queda auditado');
set local role authenticated;

-- Un solo uso.
select pg_temp.login('00000000-0000-0000-0000-0000000007c1');
select is(public.redeem_member_invite(pg_temp.v('c2'), 'Intruso') ->> 'error', 'invalid_code',
  'Un código usado no vale otra vez');

-- Ya miembro.
select pg_temp.login('00000000-0000-0000-0000-0000000007a1');
insert into v select 'c3', public.create_member_invite(pg_temp.v('w')::uuid) ->> 'code';
select pg_temp.login('00000000-0000-0000-0000-0000000007b1');
select throws_ok(format('select public.redeem_member_invite(%L, %L)', pg_temp.v('c3'), 'Otra vez'),
  '23505', 'already_member', 'Quien ya es miembro no se une dos veces');

-- Cuentas de dispositivo no pueden unirse.
select pg_temp.login('00000000-0000-0000-0000-0000000007d1');
select throws_ok(format('select public.redeem_member_invite(%L, %L)', pg_temp.v('c3'), 'Teléfono'),
  '42501', 'forbidden', 'Un teléfono de Protegido no puede unirse como familiar');

-- Caducidad.
reset role;
update public.member_invites set expires_at = now() - interval '1 second' where used_at is null and invalidated_at is null;
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000007c1');
select is(public.redeem_member_invite(pg_temp.v('c3'), 'Tarde') ->> 'error', 'invalid_code',
  'Un código caducado no vale');

-- Límite de intentos fallidos (10 cada 15 min).
select public.redeem_member_invite('ZZZZ-ZZZZ', 'Intruso') from generate_series(1, 8);
select throws_ok($$ select public.redeem_member_invite('ZZZZ-ZZZZ', 'Intruso') $$,
  '54000', 'rate_limited', 'Tras 10 intentos fallidos se bloquea');

-- Los clientes no ven la tabla.
select throws_ok($$ select * from public.member_invites $$, '42501', null,
  'Los clientes no leen los códigos');

select * from finish();
rollback;

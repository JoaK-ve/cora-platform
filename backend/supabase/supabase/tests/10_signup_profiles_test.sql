-- 0.5.0 · DP-02 registro solo con invitación o código de alta, y perfil de cada persona.
-- Datos ficticios.
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

insert into auth.users (id, email, aud, role, raw_app_meta_data) values
  ('00000000-0000-0000-0000-000000000a01', 'propietario-10@ejemplo.test', 'authenticated', 'authenticated', '{}'),
  ('00000000-0000-0000-0000-000000000a02', 'desconocido-10@ejemplo.test', 'authenticated', 'authenticated', '{}'),
  ('00000000-0000-0000-0000-000000000a03', 'nuevo-10@ejemplo.test', 'authenticated', 'authenticated', '{}');
insert into private.platform_admins (user_id) values ('00000000-0000-0000-0000-000000000a01');

create function pg_temp.login(p_user uuid, p_email text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'email', p_email)::text, true);
$$;
grant execute on function pg_temp.login(uuid, text) to authenticated, anon, service_role;
create temp table v (name text primary key, val text);
grant all on v to authenticated, anon, service_role;
create function pg_temp.v(p text) returns text language sql as $$ select val from v where name = p $$;
grant execute on function pg_temp.v(text) to authenticated, anon, service_role;
create function pg_temp.hook(p_email text, p_meta jsonb default '{}') returns jsonb language sql as $$
  select public.hook_before_user_created(jsonb_build_object(
    'metadata', jsonb_build_object('name', 'before-user-created'),
    'user', jsonb_build_object('email', p_email, 'app_metadata', p_meta)));
$$;

-- ------------------------------------------------------------------ Crear familias
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-000000000a01', 'propietario-10@ejemplo.test');
select ok(public.is_platform_admin(), 'El propietario de la plataforma se reconoce');
insert into v select 'w', public.create_workspace('Familia perfiles', 'Propietario') ->> 'workspace_id';
select ok(pg_temp.v('w') is not null, 'El propietario crea familias sin código de alta');
insert into v select 'alta', public.create_signup_code() ->> 'code';
select matches(pg_temp.v('alta'), '^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$', 'Código de alta XXXX-XXXX');
insert into v select 'inv', public.create_member_invite(pg_temp.v('w')::uuid) ->> 'code';

select pg_temp.login('00000000-0000-0000-0000-000000000a02', 'desconocido-10@ejemplo.test');
select ok(not public.is_platform_admin(), 'Otra cuenta no es propietaria');
select throws_ok($$ select public.create_workspace('Familia sin código', 'Desconocido') $$,
  '42501', 'signup_code_required', 'Sin código de alta no se crea una familia');
select throws_ok($$ select public.create_signup_code() $$,
  '42501', 'forbidden', 'Solo el propietario genera códigos de alta');

-- ------------------------------------------------------------------ Filtro al crear cuenta
reset role;
select is(pg_temp.hook('cualquiera@ejemplo.test') -> 'error' ->> 'message', 'signup_requires_code',
  'Un correo sin invitación ni código no puede crear cuenta');
select is(pg_temp.hook('device-x@devices.cora.invalid', '{"cora_kind":"device"}'), '{}'::jsonb,
  'La cuenta técnica del teléfono (pair-device) sí se crea');
select is(pg_temp.hook('cualquiera@ejemplo.test', '{"cora_kind":"device"}') -> 'error' ->> 'message',
  'signup_requires_code', 'Marcarse como teléfono con un correo normal no sirve');

set local role anon;
select set_config('request.jwt.claims', '', true);
select is(public.reserve_signup('nuevo-10@ejemplo.test', 'ZZZZ-ZZZZ') ->> 'error', 'invalid_code',
  'Un código inventado no autoriza el correo');
select throws_ok($$ select public.reserve_signup('no-es-correo', 'ABCD-EFGH') $$,
  '22023', 'invalid_input', 'Correo mal escrito rechazado');
select is(public.reserve_signup(' Nuevo-10@Ejemplo.test ', lower(pg_temp.v('alta'))) ->> 'kind', 'alta',
  'Con el código de alta el correo queda autorizado (sin sesión y sin distinguir mayúsculas)');
select is(public.reserve_signup('familiar-10@ejemplo.test', pg_temp.v('inv')) ->> 'kind', 'invite',
  'Con una invitación vigente el correo queda autorizado');
select ok(not has_function_privilege('anon', 'public.create_signup_code()', 'execute'),
  'Sin sesión no se generan códigos de alta');
reset role;
select is(pg_temp.hook('NUEVO-10@ejemplo.test'), '{}'::jsonb, 'El correo autorizado sí puede crear cuenta');
select is(pg_temp.hook('familiar-10@ejemplo.test'), '{}'::jsonb, 'El invitado sí puede crear cuenta');

-- La cuenta nueva crea su familia gastando el código de alta.
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-000000000a03', 'nuevo-10@ejemplo.test');
insert into v select 'w2', public.create_workspace('Familia nueva', 'Nueva') ->> 'workspace_id';
select ok(pg_temp.v('w2') is not null, 'Con el código de alta se crea la familia');
reset role;
select is((select used_by from public.signup_codes), '00000000-0000-0000-0000-000000000a03'::uuid,
  'El código de alta queda gastado por esa cuenta');
set local role anon;
select is(public.reserve_signup('otro-10@ejemplo.test', pg_temp.v('alta')) ->> 'error', 'invalid_code',
  'Un código de alta gastado no vale otra vez');

-- La autorización caduca.
reset role;
update private.signup_allowances set expires_at = now() - interval '1 second' where email = 'familiar-10@ejemplo.test';
select is(pg_temp.hook('familiar-10@ejemplo.test') -> 'error' ->> 'message', 'signup_requires_code',
  'La autorización caduca a los 30 minutos');

-- Freno contra adivinar códigos.
set local role anon;
select public.reserve_signup('adivina-10@ejemplo.test', 'AAAA-AA' || lpad(i::text, 2, '0')) from generate_series(1, 10) i;
select throws_ok($$ select public.reserve_signup('adivina-10@ejemplo.test', 'BBBB-BBBB') $$,
  '54000', 'rate_limited', 'Tras 10 códigos erróneos en 15 minutos el correo queda frenado');

-- ------------------------------------------------------------------ Perfil
set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-000000000a03', 'nuevo-10@ejemplo.test');
insert into v select 'm3', (select id::text from public.workspace_members where user_id = '00000000-0000-0000-0000-000000000a03');
select lives_ok(format($$ select public.update_member_profile(%L, ' Nueva Persona ', 'Hija', '+34 600-11-22-33') $$,
  pg_temp.v('m3')), 'Cada uno cambia su nombre, parentesco y teléfono');
reset role;
select is((select display_name || '|' || relation || '|' || phone from public.workspace_members where id = pg_temp.v('m3')::uuid),
  'Nueva Persona|Hija|+34 600 11 22 33', 'Se guardan limpios');
set local role authenticated;
select throws_ok(format($$ select public.update_member_profile(%L, 'Nueva', null, 'llámame') $$, pg_temp.v('m3')),
  '22023', 'invalid_input', 'Teléfono no válido rechazado');

select pg_temp.login('00000000-0000-0000-0000-000000000a02', 'desconocido-10@ejemplo.test');
select throws_ok(format($$ select public.update_member_profile(%L, 'Intruso', null, null) $$, pg_temp.v('m3')),
  '42501', 'forbidden', 'Nadie de fuera cambia el perfil de otro');

-- El administrador cambia el perfil de la persona protegida.
select pg_temp.login('00000000-0000-0000-0000-000000000a01', 'propietario-10@ejemplo.test');
insert into v select 'ppid', public.create_protected_person(pg_temp.v('w')::uuid, 'Persona protegida') ->> 'protected_person_id';
select lives_ok(format($$ select public.update_protected_profile(%L, 'Mamá', '600112233') $$, pg_temp.v('ppid')),
  'El administrador cambia el perfil de la persona protegida');

-- Foto.
select lives_ok(format($$ select public.set_avatar('protected', %L, '/9j/4AAQSkZJRgABAQ') $$, pg_temp.v('ppid')),
  'El administrador pone la foto de la persona protegida');
select throws_ok(format($$ select public.set_avatar('protected', %L, 'iVBORw0KGgo') $$, pg_temp.v('ppid')),
  '22023', 'invalid_input', 'Solo JPEG');
select pg_temp.login('00000000-0000-0000-0000-000000000a03', 'nuevo-10@ejemplo.test');
select is((select count(*)::int from public.avatars), 0, 'Otra familia no ve la foto');
select pg_temp.login('00000000-0000-0000-0000-000000000a01', 'propietario-10@ejemplo.test');
select public.set_avatar('protected', pg_temp.v('ppid')::uuid, null);
reset role;
select is((select count(*)::int from public.audit_logs where workspace_id = pg_temp.v('w')::uuid
  and action in ('protected_person.profile_updated', 'avatar.updated', 'avatar.removed')), 3,
  'Los cambios de perfil y foto quedan en la auditoría');

select * from finish();
rollback;

-- DP-06 (permiso de ubicación por familiar) y DP-05 (consentimiento de la persona protegida).
-- Datos ficticios.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000009a1', 'perm-a@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000009c1', 'perm-c@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000009e1', 'perm-p@ejemplo.test', 'authenticated', 'authenticated');
insert into public.workspaces (id, name) values ('10000000-0000-0000-0000-000000000091', 'Familia ficticia P');
insert into public.workspace_members (id, workspace_id, user_id, role, status, display_name) values
  ('20000000-0000-0000-0000-0000000009a1', '10000000-0000-0000-0000-000000000091', '00000000-0000-0000-0000-0000000009a1', 'admin', 'active', 'Familiar A'),
  ('20000000-0000-0000-0000-0000000009c1', '10000000-0000-0000-0000-000000000091', '00000000-0000-0000-0000-0000000009c1', 'caregiver', 'active', 'Familiar C'),
  ('20000000-0000-0000-0000-0000000009e1', '10000000-0000-0000-0000-000000000091', '00000000-0000-0000-0000-0000000009e1', 'protected', 'active', 'Persona protegida');
insert into public.protected_people (id, workspace_id, member_id, display_name) values
  ('30000000-0000-0000-0000-000000000091', '10000000-0000-0000-0000-000000000091', '20000000-0000-0000-0000-0000000009e1', 'Persona protegida');
insert into public.devices (id, workspace_id, protected_person_id, user_id, platform) values
  ('40000000-0000-0000-0000-000000000091', '10000000-0000-0000-0000-000000000091', '30000000-0000-0000-0000-000000000091', '00000000-0000-0000-0000-0000000009e1', 'android');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.login(uuid) to authenticated, anon;
create function pg_temp.point(p_minutes int) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('lat', 40.1, 'lon', -3.7, 'recorded_at', now() - make_interval(mins => p_minutes)));
$$;
grant execute on function pg_temp.point(int) to authenticated;

set local role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000009e1');
select is((public.report_locations('40000000-0000-0000-0000-000000000091', pg_temp.point(10)) ->> 'accepted')::int, 1,
  'sin consentimiento registrado (versión anterior de la app) la ubicación se sigue guardando');

-- DP-06
select pg_temp.login('00000000-0000-0000-0000-0000000009a1');
select is((select count(*)::int from public.location_samples), 1, 'el administrador ve la ubicación siempre');
select pg_temp.login('00000000-0000-0000-0000-0000000009c1');
select is((select count(*)::int from public.location_samples), 0, 'un familiar sin permiso no la ve');
select throws_ok($$ select public.set_member_location('20000000-0000-0000-0000-0000000009c1', true) $$,
  '42501', null, 'un familiar no se da el permiso a sí mismo');
select pg_temp.login('00000000-0000-0000-0000-0000000009a1');
select is((public.set_member_location('20000000-0000-0000-0000-0000000009c1', true) ->> 'view_location')::boolean, true,
  'el administrador da el permiso');
select throws_ok($$ select public.set_member_location('20000000-0000-0000-0000-0000000009a1', false) $$,
  '22023', null, 'al administrador no se le quita');
select throws_ok($$ select public.set_member_location('20000000-0000-0000-0000-0000000009c1', null) $$,
  '22023', null, 'valor vacío: invalid_input');
select pg_temp.login('00000000-0000-0000-0000-0000000009c1');
select is((select count(*)::int from public.location_samples), 1, 'con permiso, el familiar la ve');
select pg_temp.login('00000000-0000-0000-0000-0000000009a1');
select lives_ok($$ select public.set_member_location('20000000-0000-0000-0000-0000000009c1', false) $$, 'el administrador lo quita');
select pg_temp.login('00000000-0000-0000-0000-0000000009c1');
select is((select count(*)::int from public.location_samples), 0, 'sin permiso otra vez, no la ve');
reset role;
select is((select count(*)::int from public.audit_logs where workspace_id = '10000000-0000-0000-0000-000000000091'
  and action in ('member.location_granted', 'member.location_revoked')), 2, 'los cambios quedan en la auditoría');
set local role authenticated;

-- DP-05
select pg_temp.login('00000000-0000-0000-0000-0000000009a1');
select throws_ok($$ select public.accept_consent('40000000-0000-0000-0000-000000000091', 'v1') $$,
  '42501', null, 'un familiar no acepta en nombre de la persona protegida');
select pg_temp.login('00000000-0000-0000-0000-0000000009e1');
select throws_ok($$ select public.accept_consent('40000000-0000-0000-0000-000000000091', 'cualquiera') $$,
  '22023', null, 'versión del texto no válida');
select lives_ok($$ select public.accept_consent('40000000-0000-0000-0000-000000000091', 'v1') $$, 'la persona protegida acepta');
select is((public.report_locations('40000000-0000-0000-0000-000000000091', pg_temp.point(5)) ->> 'accepted')::int, 1,
  'con consentimiento se guarda la ubicación');
select lives_ok($$ select public.withdraw_consent('40000000-0000-0000-0000-000000000091') $$, 'lo retira');
select is((public.report_locations('40000000-0000-0000-0000-000000000091', pg_temp.point(3)) ->> 'accepted')::int, 0,
  'retirado: no se guarda ninguna posición');
select pg_temp.login('00000000-0000-0000-0000-0000000009c1');
select isnt((select withdrawn_at from public.protected_consents where device_id = '40000000-0000-0000-0000-000000000091'
  order by accepted_at desc limit 1), null, 'la familia ve que lo ha retirado');
select pg_temp.login('00000000-0000-0000-0000-0000000009e1');
select lives_ok($$ select public.accept_consent('40000000-0000-0000-0000-000000000091', 'v1') $$, 'acepta de nuevo');
select is((public.report_locations('40000000-0000-0000-0000-000000000091', pg_temp.point(1)) ->> 'accepted')::int, 1,
  'aceptado otra vez: vuelve a guardarse');

select * from finish();
rollback;

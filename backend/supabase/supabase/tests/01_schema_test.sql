-- I1 · Estructura: sin coordenadas, alertas solo de prueba, RLS y privilegios mínimos.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- Ninguna columna de coordenadas en los esquemas propios de CORA (todo lo que no es de Supabase).
select is(
  (select count(*)::int from information_schema.columns c
   where c.table_schema not in ('pg_catalog', 'information_schema', 'auth', 'storage', 'extensions',
     'realtime', '_realtime', 'graphql', 'graphql_public', 'vault', 'pgsodium', 'pgsodium_masks',
     'net', 'supabase_functions', 'supabase_migrations', 'cron', 'pgbouncer', '_analytics', 'pg_toast')
     and c.column_name <> 'sim_location_code'
     and not (c.table_schema = 'public' and c.table_name in ('location_samples', 'safe_zones'))
     and c.column_name ~* '(^|_)(lat|latitude|lng|lon|long|longitude|coord|coords|coordinates|geo|geom|geog|geopoint|gps|position|location|altitude|accuracy|bearing|heading)(_|$)'),
  0, 'Coordenadas solo en location_samples y en las zonas seguras (decisiones del propietario 2026-12-09 y 2026-12-16)');

select is(
  (select count(*)::int from information_schema.columns c
   where c.table_schema in ('public', 'private')
     and c.udt_name in ('geometry', 'geography', 'point', 'box', 'polygon', 'path', 'circle', 'line', 'lseg')),
  0, 'Ninguna columna de tipo geométrico o geográfico');

select is(
  (select array_agg(e.enumlabel::text order by e.enumsortorder) from pg_enum e
   join pg_type t on t.oid = e.enumtypid where t.typname = 'sim_location_code'),
  array['SIM-01', 'SIM-02', 'SIM-03', 'SIM-04'], 'La ubicación es solo un código ficticio SIM-01…04');

select throws_ok(
  $$ insert into public.sos_events (workspace_id, protected_person_id, device_id, sim_location_code,
       is_drill, created_at_device, escalation_first_at, escalation_admin_at)
     values (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'SIM-01', false, now(), now(), now()) $$,
  '23514', null, 'Una alerta no puede ser real (is_drill = false se rechaza)');

select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0, 'RLS activa en todas las tablas de public');

select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
     and (has_table_privilege('anon', c.oid, 'select, insert, update, delete')
          or has_table_privilege('authenticated', c.oid, 'insert, update, delete, truncate'))),
  0, 'anon no accede a nada; authenticated no escribe directamente en ninguna tabla');

select ok(
  not has_table_privilege('authenticated', 'private.settings', 'select'),
  'Los ajustes privados no son legibles por los clientes');

select is((select count(*)::int from private.settings), 26, 'Ajustes de escalado, límite, emparejamiento, familias, ubicación, push, invitaciones, retención, registro y medicación presentes');

select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('create_sos', 'accept_sos', 'resolve_sos', 'cancel_sos')
     and p.prosecdef and 'search_path=""' = any (p.proconfig)),
  4, 'Las 4 operaciones son SECURITY DEFINER con search_path vacío');

select ok(
  not has_function_privilege('anon', 'public.create_sos(uuid, uuid, public.sim_location_code, timestamptz)', 'execute')
  and not has_function_privilege('anon', 'public.accept_sos(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.resolve_sos(uuid, public.sos_outcome)', 'execute')
  and not has_function_privilege('anon', 'public.cancel_sos(uuid)', 'execute'),
  'anon no puede ejecutar ninguna operación');

select ok(
  not has_function_privilege('authenticated', 'private.lock_visible_sos(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'private.setting(text)', 'execute'),
  'Las funciones internas no son invocables por los clientes');

select is(
  (select count(*)::int from information_schema.columns
   where table_schema = 'public' and column_name in ('token', 'push_token', 'password', 'secret')
     and not (table_name = 'push_tokens' and column_name = 'token')),
  0, 'Sin columnas de secretos o tokens en public (salvo push_tokens.token, sin acceso de clientes)');

select * from finish();
rollback;

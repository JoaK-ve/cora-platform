-- Solo lectura. Este repositorio es público: solo salen recuentos, nunca nombres, correos ni ids.
\pset format unaligned
\pset tuples_only on
\pset fieldsep ' = '
select t, (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %s', t), false, true, '')))[1]::text::bigint
from (
  select format('%I.%I', schemaname, tablename) as t from pg_tables
  where schemaname in ('public', 'private')
  union all select unnest(array['auth.users', 'auth.identities', 'auth.sessions', 'storage.objects'])
) s order by 1;
select 'cuentas de personas', count(*) from auth.users where email not like 'device-%@devices.cora.invalid';
select 'cuentas técnicas de teléfonos', count(*) from auth.users where email like 'device-%@devices.cora.invalid';
select 'cuentas propietarias que existen en Auth', count(*) from private.platform_admins a join auth.users u on u.id = a.user_id;
select 'familias creadas por la cuenta propietaria', count(*) from public.workspaces w join private.platform_admins a on a.user_id = w.created_by;
select 'archivos de las apps', count(*) from storage.objects where bucket_id = 'descargas';

-- Quita la persona protegida creada por error (pedido por el propietario el 28/12/2026).
-- Todo o nada. Solo actúa si hay UNA llamada «Mamá», dada de alta después de otra persona de la
-- misma familia que sí tiene móvil activo, y si la primera no tiene móvil, ubicación, SOS ni cuidado.
-- Variable psql: cerrar = commit | rollback. No salen nombres ni ids.
\set ON_ERROR_STOP on
begin isolation level repeatable read;
set local lock_timeout = '20s';

do $$
declare
  -- Ajustes que pueden existir sin que nadie haya usado a la persona.
  v_ajustes constant text[] := array['private.person_status', 'public.person_notice_settings',
    'public.wellbeing_settings', 'public.medication_clocks', 'public.pairing_codes', 'public.avatars'];
  v_id uuid;
  v_ws uuid;
  v_alta timestamptz;
  v_n bigint;
  v_borradas jsonb := '{}';
  v_antes jsonb;
  v_despues jsonb;
  v_r record;
begin
  select count(*) into v_n from public.protected_people
  where translate(lower(trim(display_name)), 'áàä', 'aaa') = 'mama';
  if v_n <> 1 then raise exception 'se esperaba una sola persona con ese nombre y hay %', v_n; end if;
  select id, workspace_id, created_at into v_id, v_ws, v_alta from public.protected_people
  where translate(lower(trim(display_name)), 'áàä', 'aaa') = 'mama' and member_id is null for update;
  if v_id is null then raise exception 'la persona está ligada a un familiar'; end if;
  if not exists (
    select 1 from public.protected_people p
    join public.devices d on d.protected_person_id = p.id and d.revoked_at is null
    where p.workspace_id = v_ws and p.id <> v_id and p.created_at < v_alta
  ) then raise exception 'no hay otra persona anterior con móvil activo'; end if;

  select jsonb_object_agg(t, n) into v_antes from (
    select format('%I.%I', schemaname, tablename) as t, (xpath('/row/n/text()', query_to_xml(
      format('select count(*) as n from %I.%I', schemaname, tablename), false, true, '')))[1]::text::bigint as n
    from pg_tables where schemaname in ('public', 'private')) s;

  for v_r in
    select format('%I.%I', n.nspname, c.relname) as t, a.attname as col
    from pg_constraint k
    join pg_class c on c.oid = k.conrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = k.conrelid and a.attnum = k.conkey[1]
    where k.contype = 'f' and k.confrelid = 'public.protected_people'::regclass
  loop
    execute format('select count(*) from %s where %I = $1', v_r.t, v_r.col) into v_n using v_id;
    continue when v_n = 0;
    if v_r.t <> all (v_ajustes) then raise exception 'tiene datos de uso en %', v_r.t; end if;
    execute format('delete from %s where %I = $1', v_r.t, v_r.col) using v_id;
    v_borradas := v_borradas || jsonb_build_object(v_r.t, v_n);
  end loop;
  delete from public.protected_people where id = v_id;
  v_borradas := v_borradas || jsonb_build_object('public.protected_people', 1);
  insert into public.audit_logs (workspace_id, action, resource_type, resource_id)
  values (v_ws, 'protected_person.deleted', 'protected_person', v_id);

  -- Fuera de lo anterior no puede haber cambiado ningún recuento.
  select jsonb_object_agg(t, n) into v_despues from (
    select format('%I.%I', schemaname, tablename) as t, (xpath('/row/n/text()', query_to_xml(
      format('select count(*) as n from %I.%I', schemaname, tablename), false, true, '')))[1]::text::bigint as n
    from pg_tables where schemaname in ('public', 'private')) s;
  for v_r in select key, value::bigint as n from jsonb_each_text(v_antes) loop
    if (v_despues ->> v_r.key)::bigint <> v_r.n - coalesce((v_borradas ->> v_r.key)::bigint, 0)
        + (v_r.key = 'public.audit_logs')::int then
      raise exception 'cambió algo inesperado en %', v_r.key;
    end if;
  end loop;
  raise notice 'filas quitadas: %', v_borradas;
end;
$$;
:cerrar;

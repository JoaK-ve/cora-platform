-- CORA — Poner a cero los datos para el piloto (pedido por el propietario para el 27/12/2026).
-- Todo o nada: si una comprobación falla, no se borra nada.
-- Variable psql: familiares = borrar | conservar (cuentas de los demás familiares).
--
-- Se conserva: ajustes (private.settings), configuración de avisos (private.config), la vigilancia
-- (private.health_checks), la cuenta propietaria (private.platform_admins + auth.users) y los
-- archivos de las apps (storage). Se cierran las sesiones para que los móviles de prueba queden fuera.
\set ON_ERROR_STOP on
begin;
set local lock_timeout = '20s';
select set_config('cora.familiares', :'familiares', true) \g /dev/null

do $$
declare
  v_modo text := current_setting('cora.familiares');
  v_conservar constant text[] := array['settings', 'config', 'platform_admins', 'health_checks'];
  v_tablas text;
  v_t record;
  v_n bigint;
  v_archivos bigint := (select count(*) from storage.objects);
begin
  if v_modo not in ('borrar', 'conservar') then
    raise exception 'familiares debe ser borrar o conservar';
  end if;
  select count(*) into v_n
  from private.platform_admins a join auth.users u on u.id = a.user_id
  where u.email is not null and u.email not like 'device-%@devices.cora.invalid';
  if v_n <> 1 or (select count(*) from private.platform_admins) <> 1 then
    raise exception 'se esperaba una única cuenta propietaria y hay %', v_n;
  end if;

  select string_agg(format('%I.%I', schemaname, tablename), ', ') into v_tablas
  from pg_tables
  where schemaname = 'public' or (schemaname = 'private' and tablename <> all (v_conservar));

  -- El historial y la auditoría son de solo añadir: sus disparadores no actúan en este modo.
  perform set_config('session_replication_role', 'replica', true);
  execute 'truncate table ' || v_tablas;
  -- De vuelta al modo normal para que Auth borre en cascada identidades y sesiones.
  perform set_config('session_replication_role', 'origin', true);

  delete from auth.users u
  where not exists (select 1 from private.platform_admins a where a.user_id = u.id)
    and (v_modo = 'borrar' or u.email like 'device-%@devices.cora.invalid');
  delete from auth.sessions;

  for v_t in
    select schemaname, tablename from pg_tables
    where schemaname = 'public' or (schemaname = 'private' and tablename <> all (v_conservar))
  loop
    execute format('select count(*) from %I.%I', v_t.schemaname, v_t.tablename) into v_n;
    if v_n <> 0 then raise exception '%.% no quedó vacía', v_t.schemaname, v_t.tablename; end if;
  end loop;
  if (select count(*) from private.platform_admins a join auth.users u on u.id = a.user_id
      join auth.identities i on i.user_id = u.id) < 1 then
    raise exception 'la cuenta propietaria no se conservó completa';
  end if;
  if v_modo = 'borrar' and (select count(*) from auth.users) <> 1 then
    raise exception 'quedan cuentas de más';
  end if;
  if (select count(*) from private.settings) = 0 or (select count(*) from private.config) = 0 then
    raise exception 'faltan ajustes del servidor';
  end if;
  if (select count(*) from storage.objects) <> v_archivos then
    raise exception 'cambiaron los archivos publicados';
  end if;
end;
$$;
commit;

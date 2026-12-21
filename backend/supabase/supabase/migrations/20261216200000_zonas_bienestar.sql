-- CORA 0.7.0 (aprobado por JoaK el 16/12/2026): zonas seguras y «¿Estás bien?».
--
-- Compatible con 0.6.0 (prueba de campo en curso): solo AÑADE tablas, funciones y un trigger.
-- El trigger de zonas sobre location_samples nunca hace fallar el guardado de una posición
-- (cualquier error se ignora) y no cambia el SOS.
--
-- 1. Zonas seguras (casa, iglesia, mercado…): círculo con nombre y radio. Al entrar o salir la
--    persona protegida, aviso a los familiares que pueden ver su ubicación (DP-06).
--    Histéresis: dentro si la distancia ≤ radio; fuera si > radio + margen (precisión, mín. 30 m).
-- 2. «¿Estás bien?»: a una hora fija (zona horaria de la familia) el teléfono de la persona
--    protegida pregunta; si no contesta en `response_minutes`, aviso a la familia.

alter table public.family_notices drop constraint family_notices_kind_check;
alter table public.family_notices add constraint family_notices_kind_check check (kind in (
  'battery_low', 'device_offline', 'device_back',
  'sos_accepted', 'sos_resolved', 'sos_cancelled',
  'server_problem', 'server_ok',
  'zone_enter', 'zone_exit', 'wellbeing_missed', 'wellbeing_help'
));

-- Familiares que pueden ver la ubicación de esa familia (administrador o con view_location).
create function private.location_viewers(p_workspace_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id from public.workspace_members m
  where m.workspace_id = p_workspace_id and m.status = 'active'
    and (m.role = 'admin' or (m.role = 'caregiver' and exists (
      select 1 from public.member_permissions p where p.member_id = m.id and p.capability = 'view_location'
    )));
$$;
revoke all on function private.location_viewers(uuid) from public, anon, authenticated;

-- Distancia en metros (fórmula del haversine; sin PostGIS).
create function private.distance_m(lat1 double precision, lon1 double precision,
                                   lat2 double precision, lon2 double precision)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)
  ));
$$;

-- ---------------------------------------------------------------------------------------------
-- Zonas seguras
-- ---------------------------------------------------------------------------------------------
create table public.safe_zones (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  protected_person_id uuid not null references public.protected_people (id),
  name text not null check (char_length(name) between 1 and 40),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  radius_m integer not null check (radius_m between 50 and 2000),
  notify_enter boolean not null default true,
  notify_exit boolean not null default true,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);
create index on public.safe_zones (protected_person_id);

alter table public.safe_zones enable row level security;
revoke all on public.safe_zones from public, anon, authenticated;
grant select on public.safe_zones to authenticated;
create policy safe_zones_select on public.safe_zones for select to authenticated
  using (private.can_view_location(workspace_id) or private.is_protected_person(protected_person_id));

create table private.zone_presence (
  zone_id uuid primary key references public.safe_zones (id) on delete cascade,
  inside boolean not null,
  changed_at timestamptz not null default now()
);
revoke all on private.zone_presence from public, anon, authenticated;

-- Crear o cambiar una zona (administrador o familiar con permiso de ubicación).
create function public.save_safe_zone(
  p_zone_id uuid,
  p_protected_person_id uuid,
  p_name text,
  p_lat double precision,
  p_lon double precision,
  p_radius_m integer,
  p_notify_enter boolean,
  p_notify_exit boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ws uuid;
  v_id uuid;
  v_name text := trim(coalesce(p_name, ''));
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select workspace_id into v_ws from public.protected_people where id = p_protected_person_id;
  if v_ws is null or not private.can_view_location(v_ws) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(v_name) not between 1 and 40 or p_lat is null or p_lon is null
     or p_lat not between -90 and 90 or p_lon not between -180 and 180
     or p_radius_m is null or p_radius_m not between 50 and 2000 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  if (select count(*) from public.safe_zones where protected_person_id = p_protected_person_id) >= 20
     and p_zone_id is null then
    raise exception 'too_many_zones' using errcode = '22023';
  end if;
  if p_zone_id is null then
    insert into public.safe_zones (workspace_id, protected_person_id, name, lat, lon, radius_m,
                                   notify_enter, notify_exit, created_by)
    values (v_ws, p_protected_person_id, v_name, p_lat, p_lon, p_radius_m,
            coalesce(p_notify_enter, true), coalesce(p_notify_exit, true), v_uid)
    returning id into v_id;
  else
    update public.safe_zones
    set name = v_name, lat = p_lat, lon = p_lon, radius_m = p_radius_m,
        notify_enter = coalesce(p_notify_enter, true), notify_exit = coalesce(p_notify_exit, true)
    where id = p_zone_id and protected_person_id = p_protected_person_id
    returning id into v_id;
    if v_id is null then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
    -- Zona movida: se vuelve a calcular con la próxima posición, sin avisar.
    delete from private.zone_presence where zone_id = v_id;
  end if;
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_ws, v_uid, 'safe_zone.saved', 'safe_zone', v_id);
  return jsonb_build_object('zone_id', v_id);
end;
$$;
revoke all on function public.save_safe_zone(uuid, uuid, text, double precision, double precision, integer, boolean, boolean) from public, anon;
grant execute on function public.save_safe_zone(uuid, uuid, text, double precision, double precision, integer, boolean, boolean) to authenticated;

create function public.delete_safe_zone(p_zone_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ws uuid;
begin
  select workspace_id into v_ws from public.safe_zones where id = p_zone_id;
  if v_ws is null or not private.can_view_location(v_ws) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  delete from public.safe_zones where id = p_zone_id;
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_ws, auth.uid(), 'safe_zone.deleted', 'safe_zone', p_zone_id);
end;
$$;
revoke all on function public.delete_safe_zone(uuid) from public, anon;
grant execute on function public.delete_safe_zone(uuid) to authenticated;

-- Entrar / salir. Solo la posición más reciente y con precisión aceptable (≤ 250 m).
create function private.check_zones(p_sample public.location_samples)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_zone public.safe_zones;
  v_dist double precision;
  v_margin double precision := greatest(30, coalesce(p_sample.accuracy_m, 30));
  v_was boolean;
  v_now boolean;
  v_name text;
begin
  if p_sample.accuracy_m is not null and p_sample.accuracy_m > 250 then
    return;
  end if;
  for v_zone in select * from public.safe_zones where protected_person_id = p_sample.protected_person_id loop
    v_dist := private.distance_m(p_sample.lat, p_sample.lon, v_zone.lat, v_zone.lon);
    select inside into v_was from private.zone_presence where zone_id = v_zone.id;
    if v_dist <= v_zone.radius_m then
      v_now := true;
    elsif v_dist > v_zone.radius_m + v_margin then
      v_now := false;
    else
      continue; -- en el borde: no cambia nada
    end if;
    if v_was is null then
      -- Primera posición con la zona creada: se anota sin avisar.
      insert into private.zone_presence (zone_id, inside) values (v_zone.id, v_now);
      continue;
    end if;
    if v_was = v_now then
      continue;
    end if;
    update private.zone_presence set inside = v_now, changed_at = now() where zone_id = v_zone.id;
    if (v_now and not v_zone.notify_enter) or (not v_now and not v_zone.notify_exit) then
      continue;
    end if;
    v_name := private.person_name(p_sample.protected_person_id);
    insert into public.family_notices
      (workspace_id, recipient_user_id, kind, protected_person_id, title, body)
    select p_sample.workspace_id, r, case when v_now then 'zone_enter' else 'zone_exit' end,
           p_sample.protected_person_id,
           left(case when v_now then format('🏠 %s ha llegado a %s', v_name, v_zone.name)
                     else format('🚶 %s ha salido de %s', v_name, v_zone.name) end, 120),
           left(format('A las %s. Abre el mapa de CORA para ver dónde está.',
                       to_char(p_sample.recorded_at at time zone private.workspace_tz(p_sample.workspace_id), 'HH24:MI')), 300)
    from (select distinct r from private.location_viewers(p_sample.workspace_id) as r) s;
  end loop;
end;
$$;
revoke all on function private.check_zones(public.location_samples) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- «¿Estás bien?»
-- ---------------------------------------------------------------------------------------------
create table public.wellbeing_settings (
  protected_person_id uuid primary key references public.protected_people (id),
  workspace_id uuid not null references public.workspaces (id),
  enabled boolean not null default true,
  local_time time not null,
  time_zone text not null default 'Europe/Madrid' check (char_length(time_zone) <= 60),
  response_minutes integer not null default 30 check (response_minutes between 10 and 180),
  updated_by uuid references auth.users (id),
  updated_at timestamptz not null default now()
);
alter table public.wellbeing_settings enable row level security;
revoke all on public.wellbeing_settings from public, anon, authenticated;
grant select on public.wellbeing_settings to authenticated;
create policy wellbeing_settings_select on public.wellbeing_settings for select to authenticated
  using (private.active_member_id(workspace_id) is not null or private.is_protected_person(protected_person_id));

create table public.wellbeing_prompts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  protected_person_id uuid not null references public.protected_people (id),
  local_date date not null,
  asked_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  answered_at timestamptz,
  answer text check (answer in ('ok', 'help')),
  missed_at timestamptz,
  unique (protected_person_id, local_date),
  check ((answer is null) = (answered_at is null))
);
create index on public.wellbeing_prompts (protected_person_id, asked_at desc);
alter table public.wellbeing_prompts enable row level security;
revoke all on public.wellbeing_prompts from public, anon, authenticated;
grant select on public.wellbeing_prompts to authenticated;
create policy wellbeing_prompts_select on public.wellbeing_prompts for select to authenticated
  using (private.active_member_id(workspace_id) is not null or private.is_protected_person(protected_person_id));

-- Zona horaria de la familia: la de su «¿Estás bien?» si lo tiene; si no, Madrid.
create function private.workspace_tz(p_workspace_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select time_zone from public.wellbeing_settings where workspace_id = p_workspace_id limit 1),
    'Europe/Madrid'
  );
$$;
revoke all on function private.workspace_tz(uuid) from public, anon, authenticated;

create function public.save_wellbeing(
  p_protected_person_id uuid,
  p_enabled boolean,
  p_local_time text,
  p_time_zone text,
  p_response_minutes integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ws uuid;
  v_time time;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select workspace_id into v_ws from public.protected_people where id = p_protected_person_id;
  if v_ws is null or not private.can_manage_members(v_ws) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_local_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
     or p_response_minutes is null or p_response_minutes not between 10 and 180
     or p_time_zone is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone) then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  v_time := p_local_time::time;
  insert into public.wellbeing_settings
    (protected_person_id, workspace_id, enabled, local_time, time_zone, response_minutes, updated_by, updated_at)
  values (p_protected_person_id, v_ws, coalesce(p_enabled, true), v_time, p_time_zone, p_response_minutes, v_uid, now())
  on conflict (protected_person_id) do update set
    enabled = excluded.enabled, local_time = excluded.local_time, time_zone = excluded.time_zone,
    response_minutes = excluded.response_minutes, updated_by = v_uid, updated_at = now();
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_ws, v_uid, 'wellbeing.saved', 'protected_person', p_protected_person_id);
  return jsonb_build_object('saved', true);
end;
$$;
revoke all on function public.save_wellbeing(uuid, boolean, text, text, integer) from public, anon;
grant execute on function public.save_wellbeing(uuid, boolean, text, text, integer) to authenticated;

-- Pregunta pendiente para el teléfono de la persona protegida (lo consulta la app al abrirse y
-- cada 5 min desde el seguimiento en segundo plano).
create function public.pending_wellbeing(p_device_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_device public.devices := private.own_device(p_device_id);
  v_p public.wellbeing_prompts;
begin
  select * into v_p from public.wellbeing_prompts
  where protected_person_id = v_device.protected_person_id and answered_at is null
    and asked_at > now() - interval '12 hours'
  order by asked_at desc limit 1;
  if not found then
    return null;
  end if;
  return jsonb_build_object('prompt_id', v_p.id, 'asked_at', v_p.asked_at, 'deadline_at', v_p.deadline_at);
end;
$$;
revoke all on function public.pending_wellbeing(uuid) from public, anon;
grant execute on function public.pending_wellbeing(uuid) to authenticated;

create function public.answer_wellbeing(p_device_id uuid, p_prompt_id uuid, p_answer text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_device public.devices := private.own_device(p_device_id);
  v_p public.wellbeing_prompts;
  v_name text;
begin
  if p_answer not in ('ok', 'help') then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  update public.wellbeing_prompts set answered_at = now(), answer = p_answer
  where id = p_prompt_id and protected_person_id = v_device.protected_person_id and answered_at is null
  returning * into v_p;
  if not found then
    return jsonb_build_object('recorded', false);
  end if;
  -- «Necesito ayuda» desde la pregunta: aviso a la familia (el SOS lo envía la app aparte).
  if p_answer = 'help' then
    v_name := private.person_name(v_p.protected_person_id);
    perform private.notify_family(v_p.workspace_id, 'wellbeing_help', v_p.protected_person_id, null,
      format('🙋 %s ha dicho que NO está bien', v_name),
      'Ha respondido «Necesito ayuda» al «¿Estás bien?». Llámala o abre CORA.');
  end if;
  return jsonb_build_object('recorded', true);
end;
$$;
revoke all on function public.answer_wellbeing(uuid, uuid, text) from public, anon;
grant execute on function public.answer_wellbeing(uuid, uuid, text) to authenticated;

-- Cada minuto: crea las preguntas del día a su hora y avisa de las no contestadas.
create function private.process_wellbeing()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s public.wellbeing_settings;
  v_local timestamp;
  v_p public.wellbeing_prompts;
  v_n integer := 0;
  v_name text;
begin
  for v_s in select * from public.wellbeing_settings where enabled loop
    v_local := now() at time zone v_s.time_zone;
    -- A su hora (con 2 h de margen por si el servidor estuvo parado), una vez al día.
    if v_local - (v_local::date + v_s.local_time) between interval '0' and interval '2 hours' then
      insert into public.wellbeing_prompts (workspace_id, protected_person_id, local_date, deadline_at)
      values (v_s.workspace_id, v_s.protected_person_id, v_local::date,
              now() + make_interval(mins => v_s.response_minutes))
      on conflict (protected_person_id, local_date) do nothing;
      if found then v_n := v_n + 1; end if;
    end if;
  end loop;

  for v_p in
    select * from public.wellbeing_prompts
    where answered_at is null and missed_at is null and deadline_at < now()
    for update skip locked
  loop
    update public.wellbeing_prompts set missed_at = now() where id = v_p.id;
    v_name := private.person_name(v_p.protected_person_id);
    perform private.notify_family(v_p.workspace_id, 'wellbeing_missed', v_p.protected_person_id, null,
      format('❓ %s no ha contestado «¿Estás bien?»', v_name),
      format('Se lo preguntamos a las %s y no ha respondido. Puede que no haya visto el móvil: llámala.',
        to_char(v_p.asked_at at time zone private.workspace_tz(v_p.workspace_id), 'HH24:MI')));
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;
revoke all on function private.process_wellbeing() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Trigger de posiciones: se añaden las zonas sin poder romper el guardado.
-- ---------------------------------------------------------------------------------------------
create function private.on_location_zones()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.location_samples s
    where s.protected_person_id = new.protected_person_id and s.recorded_at > new.recorded_at
  ) then
    return null;
  end if;
  begin
    perform private.check_zones(new);
  exception when others then
    -- Una zona nunca impide guardar una posición.
    raise warning 'check_zones: %', sqlerrm;
  end;
  return null;
end;
$$;
revoke all on function private.on_location_zones() from public, anon, authenticated;

create trigger location_samples_zones after insert on public.location_samples
  for each row execute function private.on_location_zones();

-- Retención: las preguntas antiguas (90 días).
create function private.purge_wellbeing()
returns integer
language sql
security definer
set search_path = ''
as $$
  with d as (delete from public.wellbeing_prompts where asked_at < now() - interval '90 days' returning 1)
  select count(*)::integer from d;
$$;
revoke all on function private.purge_wellbeing() from public, anon, authenticated;

select cron.schedule('cora-wellbeing', '* * * * *', $$ select private.process_wellbeing(); $$);
select cron.schedule('cora-purge-wellbeing', '52 3 * * *', $$ select private.purge_wellbeing(); $$);

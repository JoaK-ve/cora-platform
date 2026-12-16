-- CORA — Ubicación real de la persona protegida (decisión del propietario, 2026-12-09).
--
-- El teléfono de la persona protegida envía su posición (también en segundo plano) y los
-- familiares (administrador o cuidador activos) la ven en el mapa con un historial reciente.
-- Sustituye la restricción A-04 (sin coordenadas) por decisión expresa del propietario.
--
-- Igual que el resto del sistema: los clientes solo leen con RLS; las escrituras pasan por una
-- función SECURITY DEFINER que comprueba que el dispositivo es del usuario y no está revocado.
-- Las posiciones se borran solas pasados `location_retention_days` días.

insert into private.settings (key, value, description) values
  ('location_retention_days', 7, 'Días que se guarda el historial de ubicaciones'),
  ('location_max_batch', 200, 'Posiciones máximas por envío');

create table public.location_samples (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces (id),
  protected_person_id uuid not null references public.protected_people (id),
  device_id uuid not null references public.devices (id),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  accuracy_m real check (accuracy_m >= 0),
  battery_pct smallint check (battery_pct between 0 and 100),
  recorded_at timestamptz not null,
  received_at timestamptz not null default now(),
  unique (device_id, recorded_at)
);
create index on public.location_samples (protected_person_id, recorded_at desc);
create index on public.location_samples (recorded_at);

alter table public.location_samples enable row level security;
revoke all on public.location_samples from public, anon, authenticated;
grant select on public.location_samples to authenticated;

-- Quién ve la ubicación: familiares activos (administrador o cuidador) de esa familia, y la propia
-- persona protegida.
create function private.can_view_location(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = p_workspace_id and m.user_id = auth.uid()
      and m.status = 'active' and m.role in ('admin', 'caregiver')
  );
$$;
revoke all on function private.can_view_location(uuid) from public, anon, authenticated;
grant execute on function private.can_view_location(uuid) to authenticated;

create policy location_samples_select on public.location_samples for select to authenticated
  using (private.can_view_location(workspace_id) or private.is_protected_person(protected_person_id));

-- Envío de posiciones por lotes (el teléfono acumula sin conexión y envía al recuperarla).
-- p_points: [{"lat":..,"lon":..,"accuracy_m":..,"battery_pct":..,"recorded_at":"ISO"}]
-- Se ignoran duplicados (mismo dispositivo e instante), futuras (>5 min) o fuera de retención.
create function public.report_locations(p_device_id uuid, p_points jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_device public.devices;
  v_inserted integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_device_id is null or p_points is null or jsonb_typeof(p_points) <> 'array'
     or jsonb_array_length(p_points) = 0
     or jsonb_array_length(p_points) > private.setting('location_max_batch') then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  select d.* into v_device
  from public.devices d
  where d.id = p_device_id and d.user_id = v_uid and d.revoked_at is null
    and private.is_protected_person(d.protected_person_id);
  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  begin
    with pts as (
      select (p ->> 'lat')::double precision as lat,
             (p ->> 'lon')::double precision as lon,
             (p ->> 'accuracy_m')::real as accuracy_m,
             (p ->> 'battery_pct')::smallint as battery_pct,
             (p ->> 'recorded_at')::timestamptz as recorded_at
      from jsonb_array_elements(p_points) p
    ), ins as (
      insert into public.location_samples (workspace_id, protected_person_id, device_id,
                                           lat, lon, accuracy_m, battery_pct, recorded_at)
      select v_device.workspace_id, v_device.protected_person_id, v_device.id,
             lat, lon, accuracy_m, battery_pct, recorded_at
      from pts
      where lat is not null and lon is not null and recorded_at is not null
        and recorded_at <= now() + interval '5 minutes'
        and recorded_at > now() - make_interval(days => private.setting('location_retention_days'))
      on conflict (device_id, recorded_at) do nothing
      returning 1
    )
    select count(*) into v_inserted from ins;
  exception
    when invalid_text_representation or numeric_value_out_of_range or check_violation
         or invalid_datetime_format or datetime_field_overflow then
      raise exception 'invalid_input' using errcode = '22023';
  end;

  return jsonb_build_object('accepted', v_inserted);
end;
$$;
revoke all on function public.report_locations(uuid, jsonb) from public, anon;
grant execute on function public.report_locations(uuid, jsonb) to authenticated;

-- Última posición de cada persona protegida visible para el usuario (para el mapa).
create function public.latest_locations()
returns setof public.location_samples
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct on (protected_person_id) *
  from public.location_samples
  order by protected_person_id, recorded_at desc;
$$;
revoke all on function public.latest_locations() from public, anon;
grant execute on function public.latest_locations() to authenticated;

-- Limpieza diaria del historial.
create function private.purge_locations()
returns integer
language sql
security definer
set search_path = ''
as $$
  with d as (
    delete from public.location_samples
    where recorded_at < now() - make_interval(days => private.setting('location_retention_days'))
    returning 1
  )
  select count(*)::integer from d;
$$;
revoke all on function private.purge_locations() from public, anon, authenticated;

select cron.schedule('cora-purge-locations', '17 3 * * *', $$ select private.purge_locations(); $$);

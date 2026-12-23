-- CORA 0.10.0 · Tratamientos con fecha de fin y varias medicinas en un guardado (mockups aprobados
-- por JoaK el 23/12/2026).
--
-- Solo AÑADE columnas y una función. Compatible con 0.9.0: `save_medication` sigue igual y no toca
-- las fechas.
--
-- `starts_on` / `ends_on` (los dos incluidos, en la fecha local de la persona protegida):
--   sin fechas = de por vida; con fechas = tratamiento, que se apaga solo tras el último día.

alter table public.medications add column starts_on date, add column ends_on date;
alter table public.medications add constraint medications_treatment_check check (
  (starts_on is null and ends_on is null)
  or (starts_on is not null and ends_on is not null and ends_on between starts_on and starts_on + 365)
);

create or replace function private.medication_json(p_m public.medications)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p_m.id,
    'name', p_m.name,
    'dose', p_m.dose,
    'times', (select jsonb_agg(to_char(t, 'HH24:MI') order by t) from unnest(p_m.times) t),
    'days', p_m.days,
    'paused_until', p_m.paused_until,
    'starts_on', p_m.starts_on,
    'ends_on', p_m.ends_on,
    'active', p_m.enabled and p_m.deleted_at is null
  );
$$;

create or replace function private.create_doses(
  p_protected_person_id uuid,
  p_date date,
  p_time time,
  p_tz text,
  p_guard boolean
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_due timestamptz := (p_date + p_time) at time zone p_tz;
  v_n integer;
begin
  insert into public.medication_doses
    (workspace_id, protected_person_id, medication_id, name, dose, local_date, local_time, due_at, deadline_at)
  select m.workspace_id, m.protected_person_id, m.id, m.name, m.dose, p_date, p_time, v_due,
         v_due + make_interval(mins => private.setting('medication_response_minutes')::int)
  from public.medications m
  where m.protected_person_id = p_protected_person_id and m.enabled and m.deleted_at is null
    and p_time = any (m.times)
    and (m.days & (1 << (extract(isodow from p_date)::int - 1))) <> 0
    and (m.paused_until is null or p_date > m.paused_until)
    and (m.starts_on is null or p_date >= m.starts_on)
    and (m.ends_on is null or p_date <= m.ends_on)
    and (not p_guard or m.updated_at <= v_due)
  on conflict (medication_id, local_date, local_time) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

create or replace function public.my_medications(p_device_id uuid, p_time_zone text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_device public.devices := private.own_device(p_device_id);
  v_person uuid := v_device.protected_person_id;
begin
  if p_time_zone is not null
     and exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone)
     and p_time_zone is distinct from
       (select time_zone from public.medication_clocks where protected_person_id = v_person) then
    insert into public.medication_clocks (protected_person_id, workspace_id, time_zone)
    select id, workspace_id, p_time_zone from public.protected_people where id = v_person
    on conflict (protected_person_id) do update set time_zone = excluded.time_zone, updated_at = now();
  end if;
  return jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(private.medication_json(m) order by m.name, m.id)
      from public.medications m
      where m.protected_person_id = v_person and m.enabled and m.deleted_at is null
        -- Un tratamiento terminado ya no se guarda en el teléfono (un día de margen por la zona horaria).
        and (m.ends_on is null or m.ends_on >= current_date - 1)), '[]'::jsonb),
    'pending', coalesce((
      select jsonb_agg(s.j order by s.due_at desc) from (
        select d.due_at, jsonb_build_object(
          'slot', to_char(d.local_date, 'YYYY-MM-DD') || ' ' || to_char(d.local_time, 'HH24:MI'),
          'items', jsonb_agg(jsonb_build_object('name', d.name, 'dose', d.dose) order by d.name)) as j
        from public.medication_doses d join public.medications m on m.id = d.medication_id
        where d.protected_person_id = v_person and d.taken_at is null
          and d.due_at > now() - interval '6 hours' and m.enabled and m.deleted_at is null
        group by d.due_at, d.local_date, d.local_time
      ) s), '[]'::jsonb)
  );
end;
$$;

-- Guarda de una vez las medicinas que se toman juntas (mismas horas, días y duración): o todas o
-- ninguna. p_id = cambiar esa medicina (entonces p_items lleva solo una).
-- p_enabled null = al cambiar, se queda como estaba.
create function public.save_medications(
  p_protected_person_id uuid,
  p_id uuid,
  p_items jsonb,
  p_times text[],
  p_days smallint,
  p_starts_on date default null,
  p_ends_on date default null,
  p_enabled boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ws uuid;
  v_times time[];
  v_today date;
  v_item jsonb;
  v_name text;
  v_dose text;
  v_id uuid;
  v_ids uuid[] := '{}';
  v_n integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select workspace_id into v_ws from public.protected_people where id = p_protected_person_id;
  if v_ws is null or not private.can_manage_members(v_ws) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  v_today := (now() at time zone private.medication_tz(p_protected_person_id))::date;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  v_n := jsonb_array_length(p_items);
  if v_n not between 1 and 10 or (p_id is not null and v_n <> 1)
     or p_days is null or p_days not between 1 and 127
     or coalesce(cardinality(p_times), 0) not between 1 and 6
     or exists (select 1 from unnest(p_times) t where t is null or t !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
     or (p_starts_on is null) <> (p_ends_on is null)
     -- Ni terminado antes de guardarlo, ni a más de 60 días vista, ni más largo de un año.
     or p_ends_on < greatest(p_starts_on, v_today)
     or p_starts_on > v_today + 60 or p_ends_on > p_starts_on + 365 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  select array_agg(distinct t::time order by t::time) into v_times from unnest(p_times) t;

  -- Un guardado a la vez por persona, para que el tope no se pueda saltar.
  perform 1 from public.protected_people where id = p_protected_person_id for update;
  if p_id is null and (
    -- Los tratamientos terminados no cuentan para el tope de 20, pero tampoco crecen sin fin.
    (select count(*) from public.medications where protected_person_id = p_protected_person_id
       and deleted_at is null and (ends_on is null or ends_on >= v_today)) + v_n > 20
    or (select count(*) from public.medications where protected_person_id = p_protected_person_id
       and deleted_at is null) + v_n > 100
  ) then
    raise exception 'limit_reached' using errcode = '22023';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_name := btrim(coalesce(v_item ->> 'name', ''));
    v_dose := btrim(coalesce(v_item ->> 'dose', ''));
    if char_length(v_name) not between 1 and 60 or char_length(v_dose) > 60 then
      raise exception 'invalid_input' using errcode = '22023';
    end if;
    if p_id is null then
      insert into public.medications
        (workspace_id, protected_person_id, name, dose, times, days, starts_on, ends_on, enabled, updated_by)
      values (v_ws, p_protected_person_id, v_name, v_dose, v_times, p_days, p_starts_on, p_ends_on,
              coalesce(p_enabled, true), v_uid)
      returning id into v_id;
    else
      update public.medications set
        name = v_name, dose = v_dose, times = v_times, days = p_days,
        starts_on = p_starts_on, ends_on = p_ends_on,
        enabled = coalesce(p_enabled, enabled), updated_by = v_uid, updated_at = now()
      where id = p_id and protected_person_id = p_protected_person_id and deleted_at is null
      returning id into v_id;
      if v_id is null then
        raise exception 'not_found' using errcode = 'P0002';
      end if;
    end if;
    v_ids := v_ids || v_id;
    perform private.sync_medication(v_id);
  end loop;
  -- La auditoría dice quién y cuándo, no qué medicina.
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_ws, v_uid, 'medication.saved', 'protected_person', p_protected_person_id);
  return jsonb_build_object('ids', to_jsonb(v_ids));
end;
$$;
revoke all on function public.save_medications(uuid, uuid, jsonb, text[], smallint, date, date, boolean) from public, anon;
grant execute on function public.save_medications(uuid, uuid, jsonb, text[], smallint, date, date, boolean) to authenticated;

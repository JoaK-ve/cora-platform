-- CORA 0.9.0 · Alertas de medicación (plan y mockup aprobados por JoaK el 22/12/2026).
--
-- Solo AÑADE tablas, funciones y tipos de aviso. Compatible con 0.8.x.
--
-- 1. `medications`: pautas por persona protegida (nombre, dosis, horas, días, pausa). Las cambia
--    solo el administrador; las ve la familia y la propia persona. CORA recuerda: no aconseja.
-- 2. `medication_doses`: una fila por medicina y toma. La crea el servidor a su hora (o el
--    teléfono al confirmar). Sin confirmar en 30 minutos → un aviso por toma a la familia, sin el
--    nombre de la medicina (el aviso se ve con el móvil bloqueado).
-- 3. El teléfono de la persona protegida guarda las pautas y pone su propia alarma (funciona sin
--    conexión). El servidor manda además un aviso de respaldo a la hora (`med_ask`) y cada cambio
--    de pauta (`med_sync`), con los datos en `family_notices.payload`.
--
-- «Confirmada» significa que alguien pulsó «Ya la tomé», no que se la haya tomado.

insert into private.settings (key, value, description) values
  ('medication_response_minutes', 30, 'Minutos para confirmar una toma antes de avisar a la familia'),
  ('medication_retention_days', 90, 'Días que se guarda el historial de tomas');

create table public.medications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  protected_person_id uuid not null references public.protected_people (id),
  name text not null check (char_length(name) between 1 and 60),
  dose text not null default '' check (char_length(dose) <= 60),
  times time[] not null check (cardinality(times) between 1 and 6),
  -- Días: bit 0 = lunes … bit 6 = domingo (127 = todos), como en «¿Estás bien?».
  days smallint not null default 127 check (days between 1 and 127),
  enabled boolean not null default true,
  paused_until date,
  deleted_at timestamptz,
  updated_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.medications (protected_person_id) where deleted_at is null;
alter table public.medications enable row level security;
revoke all on public.medications from public, anon, authenticated;
grant select on public.medications to authenticated;
create policy medications_select on public.medications for select to authenticated
  using (private.active_member_id(workspace_id) is not null or private.is_protected_person(protected_person_id));

create table public.medication_doses (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  protected_person_id uuid not null references public.protected_people (id),
  medication_id uuid not null references public.medications (id) on delete cascade,
  -- Copia de lo que se pidió: cambiar la pauta después no cambia el historial.
  name text not null,
  dose text not null,
  local_date date not null,
  local_time time not null,
  due_at timestamptz not null,
  deadline_at timestamptz not null,
  taken_at timestamptz,
  missed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (medication_id, local_date, local_time)
);
create index on public.medication_doses (protected_person_id, due_at desc);
create index medication_doses_open on public.medication_doses (deadline_at)
  where taken_at is null and missed_at is null;
alter table public.medication_doses enable row level security;
revoke all on public.medication_doses from public, anon, authenticated;
grant select on public.medication_doses to authenticated;
create policy medication_doses_select on public.medication_doses for select to authenticated
  using (private.active_member_id(workspace_id) is not null or private.is_protected_person(protected_person_id));

-- Zona horaria del teléfono de la persona protegida (la dice su app). Las horas de la medicación son
-- las SUYAS, aunque quien ponga la pauta viva en otro país.
create table public.medication_clocks (
  protected_person_id uuid primary key references public.protected_people (id),
  workspace_id uuid not null references public.workspaces (id),
  time_zone text not null check (char_length(time_zone) <= 60),
  updated_at timestamptz not null default now()
);
alter table public.medication_clocks enable row level security;
revoke all on public.medication_clocks from public, anon, authenticated;
grant select on public.medication_clocks to authenticated;
create policy medication_clocks_select on public.medication_clocks for select to authenticated
  using (private.active_member_id(workspace_id) is not null or private.is_protected_person(protected_person_id));

create function private.medication_tz(p_protected_person_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select time_zone from public.medication_clocks where protected_person_id = p_protected_person_id),
    (select private.workspace_tz(workspace_id) from public.protected_people where id = p_protected_person_id)
  );
$$;
revoke all on function private.medication_tz(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Avisos: tipos nuevos, datos para el teléfono y «Mis notificaciones»
-- ---------------------------------------------------------------------------------------------
alter table public.family_notices add column payload jsonb;
alter table public.family_notices drop constraint family_notices_kind_check;
alter table public.family_notices add constraint family_notices_kind_check check (kind in (
  'battery_low', 'device_offline', 'device_back',
  'sos_accepted', 'sos_resolved', 'sos_cancelled',
  'server_problem', 'server_ok',
  'zone_enter', 'zone_exit', 'wellbeing_missed', 'wellbeing_help',
  'wellbeing_ask', 'wellbeing_late',
  'med_ask', 'med_sync', 'med_missed', 'med_late'
));

alter table public.notice_prefs drop constraint notice_prefs_topic_check;
alter table public.notice_prefs add constraint notice_prefs_topic_check
  check (topic in ('wellbeing', 'zones', 'device', 'medication'));

create or replace function public.set_notice_pref(p_workspace_id uuid, p_topic text, p_enabled boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if private.active_member_id(p_workspace_id) is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_topic is null or p_topic not in ('wellbeing', 'zones', 'device', 'medication') or p_enabled is null then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  insert into public.notice_prefs (user_id, workspace_id, topic, enabled)
  values (v_uid, p_workspace_id, p_topic, p_enabled)
  on conflict (user_id, workspace_id, topic) do update set enabled = excluded.enabled, updated_at = now();
  return jsonb_build_object('saved', true);
end;
$$;

create or replace function private.notice_topic(p_kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_kind in ('wellbeing_missed', 'wellbeing_late') then 'wellbeing'
    when p_kind in ('zone_enter', 'zone_exit') then 'zones'
    when p_kind in ('battery_low', 'device_offline', 'device_back') then 'device'
    when p_kind in ('med_missed', 'med_late') then 'medication'
    else null
  end;
$$;

-- Mensaje de datos al teléfono de la persona protegida (no se pinta: lo entiende CORA Protegido).
create function private.notify_device_data(
  p_workspace_id uuid,
  p_protected_person_id uuid,
  p_kind text,
  p_payload jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.family_notices (workspace_id, recipient_user_id, kind, protected_person_id, title, body, payload)
  select distinct p_workspace_id, d.user_id, p_kind, p_protected_person_id, 'Medicación', 'Medicación', p_payload
  from public.devices d
  where d.protected_person_id = p_protected_person_id and d.revoked_at is null;
$$;
revoke all on function private.notify_device_data(uuid, uuid, text, jsonb) from public, anon, authenticated;

-- Igual que en 0.6.0, más `payload`.
create or replace function public.claim_notice_batch(p_limit integer default 50)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.family_notices;
  v_tokens text[];
  v_out jsonb := '[]'::jsonb;
begin
  for v_row in
    select * from public.family_notices
    where status = 'pending' and (claimed_at is null or claimed_at < clock_timestamp() - interval '60 seconds')
    order by created_at
    limit p_limit
    for update skip locked
  loop
    select array_agg(t.token) into v_tokens from public.push_tokens t where t.user_id = v_row.recipient_user_id;
    if v_tokens is null then
      update public.family_notices set status = 'no_token', processed_at = clock_timestamp()
      where id = v_row.id;
      continue;
    end if;
    update public.family_notices set claimed_at = clock_timestamp() where id = v_row.id;
    v_out := v_out || jsonb_build_object(
      'notice_id', v_row.id,
      'kind', v_row.kind,
      'title', v_row.title,
      'body', v_row.body,
      'alert_id', v_row.sos_event_id,
      'payload', v_row.payload,
      'tokens', to_jsonb(v_tokens)
    );
  end loop;
  return v_out;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Pautas
-- ---------------------------------------------------------------------------------------------
-- Forma en la que el teléfono guarda una pauta. `active` = false → la borra.
create function private.medication_json(p_m public.medications)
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
    'active', p_m.enabled and p_m.deleted_at is null
  );
$$;
revoke all on function private.medication_json(public.medications) from public, anon, authenticated;

create function private.sync_medication(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.medications;
begin
  select * into v_m from public.medications where id = p_id;
  perform private.notify_device_data(v_m.workspace_id, v_m.protected_person_id, 'med_sync', private.medication_json(v_m));
end;
$$;
revoke all on function private.sync_medication(uuid) from public, anon, authenticated;

-- p_id null = medicina nueva. Horas «HH:MM» en la hora local de la persona protegida.
create function public.save_medication(
  p_protected_person_id uuid,
  p_id uuid,
  p_name text,
  p_dose text,
  p_times text[],
  p_days smallint,
  p_enabled boolean default true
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
  v_id uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_dose text := btrim(coalesce(p_dose, ''));
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select workspace_id into v_ws from public.protected_people where id = p_protected_person_id;
  if v_ws is null or not private.can_manage_members(v_ws) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(v_name) not between 1 and 60 or char_length(v_dose) > 60
     or p_days is null or p_days not between 1 and 127
     or coalesce(cardinality(p_times), 0) not between 1 and 6
     or exists (select 1 from unnest(p_times) t where t is null or t !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  select array_agg(distinct t::time order by t::time) into v_times from unnest(p_times) t;

  if p_id is null then
    -- Un guardado a la vez por persona, para que el tope no se pueda saltar.
    perform 1 from public.protected_people where id = p_protected_person_id for update;
    if (select count(*) from public.medications
        where protected_person_id = p_protected_person_id and deleted_at is null) >= 20 then
      raise exception 'limit_reached' using errcode = '22023';
    end if;
    insert into public.medications (workspace_id, protected_person_id, name, dose, times, days, enabled, updated_by)
    values (v_ws, p_protected_person_id, v_name, v_dose, v_times, p_days, coalesce(p_enabled, true), v_uid)
    returning id into v_id;
  else
    update public.medications set
      name = v_name, dose = v_dose, times = v_times, days = p_days,
      enabled = coalesce(p_enabled, true), updated_by = v_uid, updated_at = now()
    where id = p_id and protected_person_id = p_protected_person_id and deleted_at is null
    returning id into v_id;
    if v_id is null then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
  end if;
  -- La auditoría dice quién y cuándo, no qué medicina.
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_ws, v_uid, 'medication.saved', 'protected_person', p_protected_person_id);
  perform private.sync_medication(v_id);
  return jsonb_build_object('id', v_id);
end;
$$;
revoke all on function public.save_medication(uuid, uuid, text, text, text[], smallint, boolean) from public, anon;
grant execute on function public.save_medication(uuid, uuid, text, text, text[], smallint, boolean) to authenticated;

-- Encender/apagar, pausar hasta una fecha incluida (null = quitar la pausa) o borrar.
create function public.set_medication_state(p_id uuid, p_action text, p_until date default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_m public.medications;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select * into v_m from public.medications where id = p_id and deleted_at is null for update;
  if not found or not private.can_manage_members(v_m.workspace_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('on', 'off', 'pause', 'delete')
     or (p_action = 'pause' and p_until is not null and p_until > current_date + 60) then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  update public.medications set
    enabled = case p_action when 'on' then true when 'off' then false else enabled end,
    paused_until = case p_action when 'pause' then p_until else paused_until end,
    deleted_at = case p_action when 'delete' then now() else deleted_at end,
    updated_by = v_uid, updated_at = now()
  where id = p_id;
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_m.workspace_id, v_uid, 'medication.' || p_action, 'protected_person', v_m.protected_person_id);
  perform private.sync_medication(p_id);
  return jsonb_build_object('saved', true);
end;
$$;
revoke all on function public.set_medication_state(uuid, text, date) from public, anon;
grant execute on function public.set_medication_state(uuid, text, date) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Tomas
-- ---------------------------------------------------------------------------------------------
-- Apunta las tomas que tocan ese día a esa hora (las que falten). Devuelve cuántas ha creado.
-- p_guard: no crear las de una pauta cambiada después de esa hora (guardar a las 9:05 una medicina
-- de las 9:00 no la pide hoy).
create function private.create_doses(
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
    and (not p_guard or m.updated_at <= v_due)
  on conflict (medication_id, local_date, local_time) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function private.create_doses(uuid, date, time, text, boolean) from public, anon, authenticated;

create function private.process_medications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s record;
  v_n integer := 0;
begin
  -- A su hora (con 1 h de margen por si el servidor estuvo parado). Se miran hoy y ayer para no
  -- perder una toma de las 23:59.
  for v_s in
    select distinct m.workspace_id, m.protected_person_id, z.tz, d.day, t.at
    from public.medications m
    cross join lateral (select private.medication_tz(m.protected_person_id) as tz) z
    cross join lateral (
      select (now() at time zone z.tz)::date as day
      union all select (now() at time zone z.tz)::date - 1
    ) d
    cross join lateral unnest(m.times) as t(at)
    where m.enabled and m.deleted_at is null
      and now() - ((d.day + t.at) at time zone z.tz) between interval '0' and interval '1 hour'
  loop
    if private.create_doses(v_s.protected_person_id, v_s.day, v_s.at, v_s.tz, true) > 0 then
      v_n := v_n + 1;
      -- Respaldo: si la alarma del propio teléfono ya ha sonado, la app lo ignora.
      perform private.notify_device_data(v_s.workspace_id, v_s.protected_person_id, 'med_ask',
        jsonb_build_object(
          'slot', to_char(v_s.day, 'YYYY-MM-DD') || ' ' || to_char(v_s.at, 'HH24:MI'),
          'items', (
            select jsonb_agg(jsonb_build_object('name', x.name, 'dose', x.dose) order by x.name)
            from public.medication_doses x
            where x.protected_person_id = v_s.protected_person_id
              and x.local_date = v_s.day and x.local_time = v_s.at)));
    end if;
  end loop;

  -- Sin confirmar a tiempo: un solo aviso por toma, aunque sean varias medicinas.
  for v_s in
    with late as (
      select id from public.medication_doses
      where taken_at is null and missed_at is null and deadline_at < now()
      for update skip locked
    ), upd as (
      update public.medication_doses d set missed_at = now()
      from late where d.id = late.id
      returning d.workspace_id, d.protected_person_id, d.local_date, d.local_time, d.medication_id
    )
    select u.workspace_id, u.protected_person_id, u.local_time,
           -- Apagada o borrada mientras esperaba: no se avisa a nadie.
           bool_or(m.enabled and m.deleted_at is null) as notify
    from upd u join public.medications m on m.id = u.medication_id
    group by u.workspace_id, u.protected_person_id, u.local_date, u.local_time
  loop
    continue when not v_s.notify;
    v_n := v_n + 1;
    perform private.notify_family(v_s.workspace_id, 'med_missed', v_s.protected_person_id, null,
      format('💊 %s no ha confirmado la medicación de las %s',
        private.person_name(v_s.protected_person_id), to_char(v_s.local_time, 'FMHH24:MI')),
      'Puede que se la haya tomado sin tocar el móvil. Llámala para comprobarlo.');
  end loop;
  return v_n;
end;
$$;
revoke all on function private.process_medications() from public, anon, authenticated;

-- Pautas y tomas sin confirmar para el teléfono de la persona protegida. De paso, el teléfono dice
-- su zona horaria.
create function public.my_medications(p_device_id uuid, p_time_zone text)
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
      where m.protected_person_id = v_person and m.enabled and m.deleted_at is null), '[]'::jsonb),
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
revoke all on function public.my_medications(uuid, text) from public, anon;
grant execute on function public.my_medications(uuid, text) to authenticated;

-- «Ya la tomé». p_slot = «YYYY-MM-DD HH:MM» en la hora del teléfono. Puede llegar tarde (sin
-- conexión) o antes de que el servidor haya apuntado la toma; repetirla no duplica nada.
create function public.confirm_medication(p_device_id uuid, p_slot text, p_taken_at timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_device public.devices := private.own_device(p_device_id);
  v_person uuid := v_device.protected_person_id;
  v_ws uuid;
  v_tz text := private.medication_tz(v_person);
  v_date date;
  v_time time;
  v_due timestamptz;
  v_taken timestamptz;
  v_n integer;
  v_was_missed boolean;
begin
  if p_slot is null or p_slot !~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01]) ([01]\d|2[0-3]):[0-5]\d$'
     or p_taken_at is null then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  begin
    v_date := left(p_slot, 10)::date;
  exception when others then
    raise exception 'invalid_input' using errcode = '22023';
  end;
  v_time := right(p_slot, 5)::time;
  v_due := (v_date + v_time) at time zone v_tz;
  -- Ni tomas futuras ni de hace más de una semana.
  if v_due > now() + interval '10 minutes' or v_due < now() - interval '7 days' then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  select workspace_id into v_ws from public.protected_people where id = v_person;
  perform private.create_doses(v_person, v_date, v_time, v_tz, false);
  -- La hora la dice el teléfono; se acota por si su reloj va mal.
  v_taken := least(greatest(p_taken_at, v_due), now());
  with open as (
    select id, missed_at from public.medication_doses
    where protected_person_id = v_person and local_date = v_date and local_time = v_time and taken_at is null
    for update
  ), upd as (
    update public.medication_doses d set taken_at = v_taken from open where d.id = open.id returning open.missed_at
  )
  select count(*), coalesce(bool_or(missed_at is not null), false) into v_n, v_was_missed from upd;
  if v_was_missed then
    -- La familia ya recibió «no ha confirmado»: se le dice que ya está.
    perform private.notify_family(v_ws, 'med_late', v_person, null,
      format('✅ %s ya ha confirmado la medicación de las %s', private.person_name(v_person), to_char(v_time, 'FMHH24:MI')),
      format('Pulsó «Ya la tomé» a las %s.', to_char(v_taken at time zone v_tz, 'FMHH24:MI')));
  end if;
  return jsonb_build_object('recorded', v_n > 0);
end;
$$;
revoke all on function public.confirm_medication(uuid, text, timestamptz) from public, anon;
grant execute on function public.confirm_medication(uuid, text, timestamptz) to authenticated;

create function private.purge_medications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit timestamptz := now() - make_interval(days => private.setting('medication_retention_days')::int);
  v_n integer;
begin
  delete from public.medication_doses where due_at < v_limit;
  get diagnostics v_n = row_count;
  delete from public.medications where deleted_at < v_limit;
  return v_n;
end;
$$;
revoke all on function private.purge_medications() from public, anon, authenticated;

select cron.schedule('cora-medication', '* * * * *', $$ select private.process_medications(); $$);
select cron.schedule('cora-purge-medication', '54 3 * * *', $$ select private.purge_medications(); $$);

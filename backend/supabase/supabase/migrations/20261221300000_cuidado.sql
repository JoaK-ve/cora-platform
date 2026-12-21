-- CORA 0.8.0 (rediseño de CORA Familia, pedido por JoaK el 21/12/2026): pestaña «Cuidado» y
-- «Mis notificaciones».
--
-- Solo AÑADE tablas, columnas, funciones y un trigger. Compatible con 0.7.x.
--
-- 1. Avisos automáticos por persona protegida (los decide el administrador): batería baja y
--    «sin señales». Apagados → no se crea el aviso para nadie.
-- 2. «Mis notificaciones» por familiar: cada uno apaga para sí los avisos de «¿Estás bien?» sin
--    respuesta, de zonas y del teléfono (batería / sin señales). El SOS, «Necesito ayuda», los
--    cambios de una alerta (quitan la pantalla roja) y los avisos del servidor no se pueden apagar.
--    Se aplica con un trigger BEFORE INSERT en family_notices: no hace falta tocar las funciones
--    que crean los avisos.
-- 3. «¿Estás bien?»: días de la semana, pausa hasta una fecha y «Preguntar ahora».

-- ---------------------------------------------------------------------------------------------
-- 1. Avisos automáticos por persona
-- ---------------------------------------------------------------------------------------------
create table public.person_notice_settings (
  protected_person_id uuid primary key references public.protected_people (id),
  workspace_id uuid not null references public.workspaces (id),
  battery boolean not null default true,
  offline boolean not null default true,
  updated_by uuid references auth.users (id),
  updated_at timestamptz not null default now()
);
alter table public.person_notice_settings enable row level security;
revoke all on public.person_notice_settings from public, anon, authenticated;
grant select on public.person_notice_settings to authenticated;
create policy person_notice_settings_select on public.person_notice_settings for select to authenticated
  using (private.active_member_id(workspace_id) is not null);

create function public.save_person_notices(p_protected_person_id uuid, p_battery boolean, p_offline boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ws uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select workspace_id into v_ws from public.protected_people where id = p_protected_person_id;
  if v_ws is null or not private.can_manage_members(v_ws) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_battery is null or p_offline is null then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  insert into public.person_notice_settings (protected_person_id, workspace_id, battery, offline, updated_by)
  values (p_protected_person_id, v_ws, p_battery, p_offline, v_uid)
  on conflict (protected_person_id) do update set
    battery = excluded.battery, offline = excluded.offline, updated_by = v_uid, updated_at = now();
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_ws, v_uid, 'person_notices.saved', 'protected_person', p_protected_person_id);
  return jsonb_build_object('saved', true);
end;
$$;
revoke all on function public.save_person_notices(uuid, boolean, boolean) from public, anon;
grant execute on function public.save_person_notices(uuid, boolean, boolean) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 2. «Mis notificaciones»
-- ---------------------------------------------------------------------------------------------
create table public.notice_prefs (
  user_id uuid not null references auth.users (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id),
  topic text not null check (topic in ('wellbeing', 'zones', 'device')),
  enabled boolean not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, workspace_id, topic)
);
alter table public.notice_prefs enable row level security;
revoke all on public.notice_prefs from public, anon, authenticated;
grant select on public.notice_prefs to authenticated;
create policy notice_prefs_own on public.notice_prefs for select to authenticated
  using (user_id = auth.uid());

create function public.set_notice_pref(p_workspace_id uuid, p_topic text, p_enabled boolean)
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
  if p_topic is null or p_topic not in ('wellbeing', 'zones', 'device') or p_enabled is null then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  insert into public.notice_prefs (user_id, workspace_id, topic, enabled)
  values (v_uid, p_workspace_id, p_topic, p_enabled)
  on conflict (user_id, workspace_id, topic) do update set enabled = excluded.enabled, updated_at = now();
  return jsonb_build_object('saved', true);
end;
$$;
revoke all on function public.set_notice_pref(uuid, text, boolean) from public, anon;
grant execute on function public.set_notice_pref(uuid, text, boolean) to authenticated;

-- Tema de cada tipo de aviso que se puede apagar (null = no se puede apagar).
create function private.notice_topic(p_kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_kind in ('wellbeing_missed', 'wellbeing_late') then 'wellbeing'
    when p_kind in ('zone_enter', 'zone_exit') then 'zones'
    when p_kind in ('battery_low', 'device_offline', 'device_back') then 'device'
    else null
  end;
$$;
revoke all on function private.notice_topic(text) from public, anon, authenticated;

create function private.filter_family_notice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_topic text := private.notice_topic(new.kind);
  v_ps public.person_notice_settings;
begin
  if v_topic is null then
    return new;
  end if;
  if new.protected_person_id is not null then
    select * into v_ps from public.person_notice_settings where protected_person_id = new.protected_person_id;
    if found and ((new.kind = 'battery_low' and not v_ps.battery)
                  or (new.kind in ('device_offline', 'device_back') and not v_ps.offline)) then
      return null;
    end if;
  end if;
  if new.workspace_id is not null and exists (
    select 1 from public.notice_prefs
    where user_id = new.recipient_user_id and workspace_id = new.workspace_id
      and topic = v_topic and not enabled
  ) then
    return null;
  end if;
  return new;
end;
$$;
revoke all on function private.filter_family_notice() from public, anon, authenticated;

create trigger family_notices_filter before insert on public.family_notices
  for each row execute function private.filter_family_notice();

-- ---------------------------------------------------------------------------------------------
-- 3. «¿Estás bien?»: días, pausa, «Preguntar ahora» y «Estoy bien» cuando quiera
--    (parte de la versión 0.7.1, 20261221100000_bienestar_fiable.sql)
-- ---------------------------------------------------------------------------------------------
-- Días: bit 0 = lunes … bit 6 = domingo (127 = todos).
alter table public.wellbeing_settings
  add column days smallint not null default 127 check (days between 0 and 127),
  add column paused_until date;

-- Preguntas a mano («Preguntar ahora») o respuestas espontáneas («Estoy bien» sin pregunta):
-- puede haber varias el mismo día; la programada sigue siendo una al día.
alter table public.wellbeing_prompts add column manual boolean not null default false;
alter table public.wellbeing_prompts drop constraint wellbeing_prompts_protected_person_id_local_date_key;
create unique index wellbeing_prompts_scheduled_once
  on public.wellbeing_prompts (protected_person_id, local_date) where not manual;

create function public.save_wellbeing_schedule(
  p_protected_person_id uuid,
  p_enabled boolean,
  p_local_time text,
  p_time_zone text,
  p_response_minutes integer,
  p_days smallint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_days is null or p_days not between 0 and 127 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  -- Misma validación, permisos y auditoría que save_wellbeing.
  perform public.save_wellbeing(p_protected_person_id, p_enabled, p_local_time, p_time_zone, p_response_minutes);
  update public.wellbeing_settings set days = p_days where protected_person_id = p_protected_person_id;
  return jsonb_build_object('saved', true);
end;
$$;
revoke all on function public.save_wellbeing_schedule(uuid, boolean, text, text, integer, smallint) from public, anon;
grant execute on function public.save_wellbeing_schedule(uuid, boolean, text, text, integer, smallint) to authenticated;

-- Pausa hasta una fecha incluida (null = quitar la pausa). Solo el administrador.
create function public.pause_wellbeing(p_protected_person_id uuid, p_until date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ws uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select workspace_id into v_ws from public.protected_people where id = p_protected_person_id;
  if v_ws is null or not private.can_manage_members(v_ws) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_until is not null and p_until > current_date + 60 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  update public.wellbeing_settings set paused_until = p_until, updated_by = v_uid, updated_at = now()
  where protected_person_id = p_protected_person_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_ws, v_uid, 'wellbeing.paused', 'protected_person', p_protected_person_id);
  return jsonb_build_object('saved', true);
end;
$$;
revoke all on function public.pause_wellbeing(uuid, date) from public, anon;
grant execute on function public.pause_wellbeing(uuid, date) to authenticated;

-- «Preguntar ahora»: cualquier familiar activo. Si ya hay una pregunta sin contestar, no se repite.
create function public.ask_wellbeing_now(p_protected_person_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ws uuid;
  v_minutes integer;
  v_tz text;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select workspace_id into v_ws from public.protected_people where id = p_protected_person_id;
  if v_ws is null or private.active_member_id(v_ws) is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select id into v_id from public.wellbeing_prompts
  where protected_person_id = p_protected_person_id and answered_at is null and missed_at is null
  order by asked_at desc limit 1;
  if found then
    return jsonb_build_object('prompt_id', v_id, 'already', true);
  end if;
  select coalesce(s.response_minutes, 30), coalesce(s.time_zone, private.workspace_tz(v_ws))
  into v_minutes, v_tz
  from (select 1) x left join public.wellbeing_settings s on s.protected_person_id = p_protected_person_id;
  insert into public.wellbeing_prompts (workspace_id, protected_person_id, local_date, deadline_at, manual)
  values (v_ws, p_protected_person_id, (now() at time zone v_tz)::date, now() + make_interval(mins => v_minutes), true)
  returning id into v_id;
  perform private.notify_device(v_ws, p_protected_person_id, 'wellbeing_ask',
    '¿Estás bien?', 'Tu familia te pregunta. Toca para contestar.');
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_ws, v_uid, 'wellbeing.asked', 'protected_person', p_protected_person_id);
  return jsonb_build_object('prompt_id', v_id, 'already', false);
end;
$$;
revoke all on function public.ask_wellbeing_now(uuid) from public, anon;
grant execute on function public.ask_wellbeing_now(uuid) to authenticated;

-- «Estoy bien» desde Protegido en cualquier momento: contesta la pregunta pendiente si la hay;
-- si no, queda apuntado como respuesta espontánea (la familia lo ve en Inicio, sin aviso push).
create function public.checkin_wellbeing(p_device_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_device public.devices := private.own_device(p_device_id);
  v_pending jsonb;
  v_ws uuid;
begin
  v_pending := public.pending_wellbeing(p_device_id);
  if v_pending is not null then
    return public.answer_wellbeing(p_device_id, (v_pending ->> 'prompt_id')::uuid, 'ok');
  end if;
  select workspace_id into v_ws from public.protected_people where id = v_device.protected_person_id;
  if exists (
    select 1 from public.wellbeing_prompts
    where protected_person_id = v_device.protected_person_id and answered_at > now() - interval '2 minutes'
  ) then
    return jsonb_build_object('recorded', false);
  end if;
  insert into public.wellbeing_prompts
    (workspace_id, protected_person_id, local_date, asked_at, deadline_at, answered_at, answer, manual)
  values (v_ws, v_device.protected_person_id, (now() at time zone private.workspace_tz(v_ws))::date,
          now(), now(), now(), 'ok', true);
  return jsonb_build_object('recorded', true);
end;
$$;
revoke all on function public.checkin_wellbeing(uuid) from public, anon;
grant execute on function public.checkin_wellbeing(uuid) to authenticated;

-- Igual que en 0.7.1, más días de la semana y pausa; la programada no choca con las manuales.
create or replace function private.process_wellbeing()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_s public.wellbeing_settings;
  v_local timestamp;
  v_p public.wellbeing_prompts;
  v_id uuid;
  v_n integer := 0;
  v_name text;
begin
  for v_s in select * from public.wellbeing_settings where enabled loop
    v_local := now() at time zone v_s.time_zone;
    continue when (v_s.days & (1 << (extract(isodow from v_local)::int - 1))) = 0;
    continue when v_s.paused_until is not null and v_local::date <= v_s.paused_until;
    -- A su hora (con 2 h de margen por si el servidor estuvo parado), una vez al día.
    if v_local - (v_local::date + v_s.local_time) between interval '0' and interval '2 hours' then
      v_id := null;
      insert into public.wellbeing_prompts (workspace_id, protected_person_id, local_date, deadline_at)
      values (v_s.workspace_id, v_s.protected_person_id, v_local::date,
              now() + make_interval(mins => v_s.response_minutes))
      on conflict (protected_person_id, local_date) where not manual do nothing
      returning id into v_id;
      if v_id is not null then
        v_n := v_n + 1;
        perform private.notify_device(v_s.workspace_id, v_s.protected_person_id, 'wellbeing_ask',
          '¿Estás bien?', 'Toca para contestar a tu familia.');
      end if;
    end if;
  end loop;

  for v_p in
    select * from public.wellbeing_prompts
    where answered_at is null and missed_at is null and deadline_at < now()
    for update skip locked
  loop
    update public.wellbeing_prompts set missed_at = now() where id = v_p.id;
    -- Desactivado mientras esperaba (salvo preguntas a mano): no se avisa a nadie.
    continue when not v_p.manual and not exists (
      select 1 from public.wellbeing_settings s
      where s.protected_person_id = v_p.protected_person_id and s.enabled);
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

-- Como en 0.7.1, pero una pregunta hecha a mano se muestra aunque el diario esté apagado.
create or replace function public.pending_wellbeing(p_device_id uuid)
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
  select p.* into v_p from public.wellbeing_prompts p
  left join public.wellbeing_settings s on s.protected_person_id = p.protected_person_id
  where p.protected_person_id = v_device.protected_person_id and p.answered_at is null
    and p.asked_at > now() - interval '12 hours'
    and (p.manual or coalesce(s.enabled, false))
  order by p.asked_at desc limit 1;
  if not found then
    return null;
  end if;
  return jsonb_build_object('prompt_id', v_p.id, 'asked_at', v_p.asked_at, 'deadline_at', v_p.deadline_at);
end;
$$;

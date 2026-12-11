-- CORA MVP — I1: núcleo del circuito SOS (familias, miembros, permisos, dispositivos, alertas).
-- Diseño aprobado por el CTO el 2026-12-08 (Propuesta_Circuito_SOS_E2E.md).
--
-- Reglas de esta migración:
--   * Ninguna columna de coordenadas. La ubicación es solo un código ficticio (sim_location_code).
--   * Toda alerta es de prueba: is_drill = true forzado por CHECK.
--   * Los clientes solo leen (RLS). Toda escritura pasa por funciones SECURITY DEFINER que
--     comprueban identidad, pertenencia, permiso y transición de estado.
--   * Historial y auditoría solo admiten INSERT.

-- ---------------------------------------------------------------------------------------------
-- Esquema privado (no expuesto en la API): ajustes y funciones auxiliares.
-- ---------------------------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table private.settings (
  key text primary key,
  value integer not null check (value > 0),
  description text not null
);
revoke all on private.settings from public, anon, authenticated;

-- Valores aprobados provisionalmente por el CTO (configurables).
insert into private.settings (key, value, description) values
  ('escalation_first_seconds', 120, 'Reaviso a todos los familiares si nadie acepta'),
  ('escalation_admin_seconds', 300, 'Aviso al administrador si nadie acepta'),
  ('press_rate_limit_count', 5, 'Pulsaciones máximas por dispositivo en la ventana'),
  ('press_rate_limit_window_seconds', 600, 'Ventana del límite de pulsaciones');

create function private.setting(p_key text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select value from private.settings where key = p_key;
$$;
revoke all on function private.setting(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------------------------
create type public.member_role as enum ('admin', 'caregiver', 'protected');
create type public.member_status as enum ('active', 'revoked');
create type public.member_capability as enum ('receive_sos', 'manage_members');
create type public.sos_status as enum ('received', 'accepted', 'resolved', 'cancelled');
create type public.sos_outcome as enum ('attended', 'false_alarm', 'other');
create type public.sim_location_code as enum ('SIM-01', 'SIM-02', 'SIM-03', 'SIM-04');
create type public.sos_update_type as enum (
  'created', 'repeated_press', 'rate_limited', 'accepted', 'resolved', 'cancelled'
);

-- ---------------------------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------------------------
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  user_id uuid not null references auth.users (id),
  role public.member_role not null,
  status public.member_status not null default 'active',
  display_name text not null check (char_length(display_name) between 1 and 60),
  joined_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);
create index on public.workspace_members (user_id);

create table public.member_permissions (
  member_id uuid not null references public.workspace_members (id),
  capability public.member_capability not null,
  granted_by uuid references auth.users (id),
  granted_at timestamptz not null default now(),
  primary key (member_id, capability)
);

create table public.protected_people (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  member_id uuid not null unique references public.workspace_members (id),
  created_at timestamptz not null default now()
);
create index on public.protected_people (workspace_id);

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  protected_person_id uuid not null references public.protected_people (id),
  user_id uuid not null references auth.users (id),
  platform text not null check (platform in ('android', 'web')),
  label text check (char_length(label) <= 60),
  paired_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index on public.devices (user_id);

create table public.sos_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  protected_person_id uuid not null references public.protected_people (id),
  device_id uuid not null references public.devices (id),
  status public.sos_status not null default 'received',
  sim_location_code public.sim_location_code not null,
  is_drill boolean not null default true check (is_drill),
  created_at_device timestamptz not null,
  received_at timestamptz not null default now(),
  press_count integer not null default 1 check (press_count >= 1),
  last_press_at timestamptz not null default now(),
  -- Se fijan al crear la alerta: las pulsaciones repetidas no los mueven (resolución 6 del CTO).
  escalation_first_at timestamptz not null,
  escalation_admin_at timestamptz not null,
  accepted_by uuid references auth.users (id),
  accepted_at timestamptz,
  resolved_by uuid references auth.users (id),
  resolved_at timestamptz,
  outcome public.sos_outcome,
  cancelled_at timestamptz,
  check ((status in ('accepted', 'resolved')) = (accepted_by is not null and accepted_at is not null)),
  check ((status = 'resolved') = (resolved_at is not null and resolved_by is not null and outcome is not null)),
  check ((status = 'cancelled') = (cancelled_at is not null))
);
-- Una sola alerta activa por persona protegida.
create unique index sos_events_one_active_per_person
  on public.sos_events (protected_person_id)
  where status in ('received', 'accepted');
create index on public.sos_events (workspace_id, received_at desc);

-- Cada pulsación recibida, con su clave de idempotencia. Repetir el envío no crea nada nuevo.
create table public.sos_presses (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  device_id uuid not null references public.devices (id),
  sos_event_id uuid references public.sos_events (id),
  idempotency_key uuid not null,
  created_at_device timestamptz not null,
  received_at timestamptz not null default now(),
  rate_limited boolean not null default false,
  unique (device_id, idempotency_key)
);
create index on public.sos_presses (device_id, received_at desc);
create index on public.sos_presses (sos_event_id);

create table public.sos_event_updates (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  sos_event_id uuid not null references public.sos_events (id),
  actor_user_id uuid references auth.users (id),
  event_type public.sos_update_type not null,
  details jsonb not null default '{}'::jsonb check (pg_column_size(details) <= 2048),
  -- clock_timestamp(): orden fiel aunque varios cambios ocurran en la misma transacción.
  created_at timestamptz not null default clock_timestamp()
);
create index on public.sos_event_updates (sos_event_id, created_at);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  actor_user_id uuid references auth.users (id),
  action text not null,
  resource_type text not null,
  resource_id uuid,
  metadata jsonb not null default '{}'::jsonb check (pg_column_size(metadata) <= 2048),
  created_at timestamptz not null default now()
);
create index on public.audit_logs (workspace_id, created_at desc);

-- Historial, pulsaciones y auditoría: solo INSERT.
create function private.reject_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'append_only' using errcode = '42501';
end;
$$;

create trigger sos_event_updates_append_only before update or delete on public.sos_event_updates
  for each row execute function private.reject_change();
create trigger sos_event_updates_no_truncate before truncate on public.sos_event_updates
  for each statement execute function private.reject_change();
create trigger audit_logs_append_only before update or delete on public.audit_logs
  for each row execute function private.reject_change();
create trigger audit_logs_no_truncate before truncate on public.audit_logs
  for each statement execute function private.reject_change();
create trigger sos_presses_append_only before update or delete on public.sos_presses
  for each row execute function private.reject_change();
create trigger sos_presses_no_truncate before truncate on public.sos_presses
  for each statement execute function private.reject_change();

-- ---------------------------------------------------------------------------------------------
-- Funciones auxiliares de autorización (para RLS y funciones de escritura)
-- ---------------------------------------------------------------------------------------------
create function private.active_member_id(p_workspace_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.id from public.workspace_members m
  where m.workspace_id = p_workspace_id and m.user_id = auth.uid() and m.status = 'active';
$$;

create function private.is_admin(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = p_workspace_id and m.user_id = auth.uid()
      and m.status = 'active' and m.role = 'admin'
  );
$$;

create function private.can_receive_sos(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    join public.member_permissions p on p.member_id = m.id and p.capability = 'receive_sos'
    where m.workspace_id = p_workspace_id and m.user_id = auth.uid()
      and m.status = 'active' and m.role in ('admin', 'caregiver')
  );
$$;

create function private.is_protected_person(p_protected_person_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.protected_people pp
    join public.workspace_members m on m.id = pp.member_id
    where pp.id = p_protected_person_id and m.user_id = auth.uid()
      and m.status = 'active' and m.role = 'protected'
  );
$$;

create function private.can_view_sos(p_sos_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.sos_events e
    where e.id = p_sos_event_id
      and (private.can_receive_sos(e.workspace_id) or private.is_protected_person(e.protected_person_id))
  );
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.active_member_id(uuid) to authenticated;
grant execute on function private.is_admin(uuid) to authenticated;
grant execute on function private.can_receive_sos(uuid) to authenticated;
grant execute on function private.is_protected_person(uuid) to authenticated;
grant execute on function private.can_view_sos(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Privilegios y RLS: los clientes solo leen; todo lo demás se deniega por defecto.
-- ---------------------------------------------------------------------------------------------
revoke all on all tables in schema public from public, anon, authenticated;
grant select on all tables in schema public to authenticated;

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.member_permissions enable row level security;
alter table public.protected_people enable row level security;
alter table public.devices enable row level security;
alter table public.sos_events enable row level security;
alter table public.sos_presses enable row level security;
alter table public.sos_event_updates enable row level security;
alter table public.audit_logs enable row level security;

create policy workspaces_select on public.workspaces for select to authenticated
  using (private.active_member_id(id) is not null);

create policy workspace_members_select on public.workspace_members for select to authenticated
  using (private.active_member_id(workspace_id) is not null);

create policy member_permissions_select on public.member_permissions for select to authenticated
  using (exists (
    select 1 from public.workspace_members m
    where m.id = member_id
      and (m.user_id = auth.uid() and m.status = 'active' or private.is_admin(m.workspace_id))
  ));

create policy protected_people_select on public.protected_people for select to authenticated
  using (private.active_member_id(workspace_id) is not null);

create policy devices_select on public.devices for select to authenticated
  using (
    (user_id = auth.uid() and private.active_member_id(workspace_id) is not null)
    or private.is_admin(workspace_id)
  );

create policy sos_events_select on public.sos_events for select to authenticated
  using (private.can_receive_sos(workspace_id) or private.is_protected_person(protected_person_id));

create policy sos_presses_select on public.sos_presses for select to authenticated
  using (sos_event_id is not null and private.can_view_sos(sos_event_id));

create policy sos_event_updates_select on public.sos_event_updates for select to authenticated
  using (private.can_view_sos(sos_event_id));

create policy audit_logs_select on public.audit_logs for select to authenticated
  using (private.is_admin(workspace_id));

-- ---------------------------------------------------------------------------------------------
-- Operaciones (SECURITY DEFINER). Errores:
--   28000 not_authenticated · 42501 forbidden · P0002 not_found · 55000 invalid_transition
--   22023 invalid_input
-- Una alerta que el usuario no puede ver responde not_found, para no revelar que existe.
-- ---------------------------------------------------------------------------------------------
create function public.create_sos(
  p_device_id uuid,
  p_idempotency_key uuid,
  p_sim_location_code public.sim_location_code,
  p_created_at_device timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_device public.devices;
  v_press public.sos_presses;
  v_event public.sos_events;
  v_recent integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_device_id is null or p_idempotency_key is null or p_sim_location_code is null
     or p_created_at_device is null or p_created_at_device > now() + interval '5 minutes' then
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  -- El dispositivo debe ser del usuario, no estar revocado y pertenecer a su persona protegida.
  select d.* into v_device
  from public.devices d
  where d.id = p_device_id and d.user_id = v_uid and d.revoked_at is null
    and private.is_protected_person(d.protected_person_id);
  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  -- Serializa las pulsaciones de una misma persona protegida.
  perform pg_advisory_xact_lock(hashtextextended(v_device.protected_person_id::text, 0));

  -- Reenvío de una pulsación ya recibida: devuelve lo mismo, sin crear nada.
  select * into v_press from public.sos_presses
  where device_id = p_device_id and idempotency_key = p_idempotency_key;
  if found then
    select * into v_event from public.sos_events where id = v_press.sos_event_id;
    return jsonb_build_object(
      'result', 'duplicate',
      'alert_id', v_event.id,
      'status', v_event.status,
      'press_count', v_event.press_count
    );
  end if;

  select * into v_event from public.sos_events
  where protected_person_id = v_device.protected_person_id and status in ('received', 'accepted');

  -- Límite de pulsaciones por dispositivo: se registra, pero no crea ni agrupa nada.
  -- Solo cuentan las pulsaciones válidas: los intentos limitados no prolongan el bloqueo.
  select count(*) into v_recent from public.sos_presses
  where device_id = p_device_id
    and not rate_limited
    and received_at > now() - make_interval(secs => private.setting('press_rate_limit_window_seconds'));
  if v_recent >= private.setting('press_rate_limit_count') then
    insert into public.sos_presses (workspace_id, device_id, sos_event_id, idempotency_key,
                                    created_at_device, rate_limited)
    values (v_device.workspace_id, p_device_id, v_event.id, p_idempotency_key,
            p_created_at_device, true);
    if v_event.id is not null then
      insert into public.sos_event_updates (workspace_id, sos_event_id, actor_user_id, event_type)
      values (v_event.workspace_id, v_event.id, v_uid, 'rate_limited');
    end if;
    insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
    values (v_device.workspace_id, v_uid, 'sos.rate_limited', 'device', p_device_id);
    return jsonb_build_object(
      'result', 'rate_limited',
      'alert_id', v_event.id,
      'status', v_event.status,
      'press_count', v_event.press_count
    );
  end if;

  if v_event.id is not null then
    -- Ya hay una alerta activa: la pulsación se suma a ella. Los temporizadores no se tocan.
    update public.sos_events
    set press_count = press_count + 1, last_press_at = now()
    where id = v_event.id
    returning * into v_event;
    insert into public.sos_presses (workspace_id, device_id, sos_event_id, idempotency_key,
                                    created_at_device)
    values (v_event.workspace_id, p_device_id, v_event.id, p_idempotency_key, p_created_at_device);
    insert into public.sos_event_updates (workspace_id, sos_event_id, actor_user_id, event_type, details)
    values (v_event.workspace_id, v_event.id, v_uid, 'repeated_press',
            jsonb_build_object('press_count', v_event.press_count));
    insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
    values (v_event.workspace_id, v_uid, 'sos.repeated_press', 'sos_event', v_event.id);
    return jsonb_build_object(
      'result', 'grouped',
      'alert_id', v_event.id,
      'status', v_event.status,
      'press_count', v_event.press_count
    );
  end if;

  insert into public.sos_events (workspace_id, protected_person_id, device_id, sim_location_code,
                                 created_at_device, escalation_first_at, escalation_admin_at)
  values (v_device.workspace_id, v_device.protected_person_id, p_device_id, p_sim_location_code,
          p_created_at_device,
          now() + make_interval(secs => private.setting('escalation_first_seconds')),
          now() + make_interval(secs => private.setting('escalation_admin_seconds')))
  returning * into v_event;
  insert into public.sos_presses (workspace_id, device_id, sos_event_id, idempotency_key,
                                  created_at_device)
  values (v_event.workspace_id, p_device_id, v_event.id, p_idempotency_key, p_created_at_device);
  insert into public.sos_event_updates (workspace_id, sos_event_id, actor_user_id, event_type, details)
  values (v_event.workspace_id, v_event.id, v_uid, 'created',
          jsonb_build_object('sim_location_code', v_event.sim_location_code, 'is_drill', true));
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_event.workspace_id, v_uid, 'sos.created', 'sos_event', v_event.id);
  return jsonb_build_object(
    'result', 'created',
    'alert_id', v_event.id,
    'status', v_event.status,
    'press_count', v_event.press_count
  );
end;
$$;

-- Carga una alerta visible para el usuario con bloqueo de fila, o falla con not_found.
create function private.lock_visible_sos(p_alert_id uuid)
returns public.sos_events
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.sos_events;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select * into v_event from public.sos_events where id = p_alert_id for update;
  if not found or not (private.can_receive_sos(v_event.workspace_id)
                       or private.is_protected_person(v_event.protected_person_id)) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return v_event;
end;
$$;
revoke all on function private.lock_visible_sos(uuid) from public, anon, authenticated;

create function public.accept_sos(p_alert_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_event public.sos_events := private.lock_visible_sos(p_alert_id);
begin
  if not private.can_receive_sos(v_event.workspace_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_event.status <> 'received' then
    raise exception 'invalid_transition' using errcode = '55000',
      detail = format('status=%s', v_event.status);
  end if;
  update public.sos_events
  set status = 'accepted', accepted_by = v_uid, accepted_at = now()
  where id = v_event.id
  returning * into v_event;
  insert into public.sos_event_updates (workspace_id, sos_event_id, actor_user_id, event_type)
  values (v_event.workspace_id, v_event.id, v_uid, 'accepted');
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_event.workspace_id, v_uid, 'sos.accepted', 'sos_event', v_event.id);
  return jsonb_build_object('alert_id', v_event.id, 'status', v_event.status,
                            'accepted_by', v_event.accepted_by);
end;
$$;

create function public.resolve_sos(p_alert_id uuid, p_outcome public.sos_outcome)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_event public.sos_events := private.lock_visible_sos(p_alert_id);
begin
  if p_outcome is null then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  if not ((coalesce(v_event.accepted_by = v_uid, false) and private.can_receive_sos(v_event.workspace_id))
           or private.is_admin(v_event.workspace_id)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_event.status <> 'accepted' then
    raise exception 'invalid_transition' using errcode = '55000',
      detail = format('status=%s', v_event.status);
  end if;
  update public.sos_events
  set status = 'resolved', resolved_by = v_uid, resolved_at = now(), outcome = p_outcome
  where id = v_event.id
  returning * into v_event;
  insert into public.sos_event_updates (workspace_id, sos_event_id, actor_user_id, event_type, details)
  values (v_event.workspace_id, v_event.id, v_uid, 'resolved',
          jsonb_build_object('outcome', p_outcome));
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_event.workspace_id, v_uid, 'sos.resolved', 'sos_event', v_event.id);
  return jsonb_build_object('alert_id', v_event.id, 'status', v_event.status, 'outcome', p_outcome);
end;
$$;

create function public.cancel_sos(p_alert_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_event public.sos_events := private.lock_visible_sos(p_alert_id);
begin
  if not private.is_protected_person(v_event.protected_person_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_event.status <> 'received' then
    raise exception 'invalid_transition' using errcode = '55000',
      detail = format('status=%s', v_event.status);
  end if;
  update public.sos_events
  set status = 'cancelled', cancelled_at = now()
  where id = v_event.id
  returning * into v_event;
  insert into public.sos_event_updates (workspace_id, sos_event_id, actor_user_id, event_type)
  values (v_event.workspace_id, v_event.id, v_uid, 'cancelled');
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_event.workspace_id, v_uid, 'sos.cancelled', 'sos_event', v_event.id);
  return jsonb_build_object('alert_id', v_event.id, 'status', v_event.status);
end;
$$;

revoke all on function public.create_sos(uuid, uuid, public.sim_location_code, timestamptz) from public, anon;
revoke all on function public.accept_sos(uuid) from public, anon;
revoke all on function public.resolve_sos(uuid, public.sos_outcome) from public, anon;
revoke all on function public.cancel_sos(uuid) from public, anon;
grant execute on function public.create_sos(uuid, uuid, public.sim_location_code, timestamptz) to authenticated;
grant execute on function public.accept_sos(uuid) to authenticated;
grant execute on function public.resolve_sos(uuid, public.sos_outcome) to authenticated;
grant execute on function public.cancel_sos(uuid) to authenticated;

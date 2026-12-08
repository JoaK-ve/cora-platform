-- CORA MVP — I3: outbox transaccional, escalado SOS (120 s / 300 s) y procesado SIMULADO.
-- Autorizado por el CTO el 2026-12-08. Sin FCM, sin push reales, sin Realtime, sin teléfonos.
--
-- Estados honestos:
--   * notification_outbox.status: `pending` (registrado) → `processed` (el trabajador lo procesó).
--   * notification_attempts.result: resultado SIMULADO de cada intento. Ninguno significa
--     «entregado», «visto» ni «atendido»: eso solo llegará con la confirmación del teléfono (I6).

-- ---------------------------------------------------------------------------------------------
-- Reloj controlable
-- ---------------------------------------------------------------------------------------------
-- private.now() = now() + desplazamiento opcional de la sesión (`cora.clock_offset_seconds`).
-- Solo lo usan los trabajadores internos. Un cliente de la API no puede fijar ese parámetro (solo
-- invoca funciones de `public`), así que en la práctica solo lo usan los tests.
create function private.now()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select now() + make_interval(
    secs => coalesce(nullif(current_setting('cora.clock_offset_seconds', true), '')::integer, 0)
  );
$$;

-- ---------------------------------------------------------------------------------------------
-- Tipos y columnas
-- ---------------------------------------------------------------------------------------------
alter type public.sos_update_type add value if not exists 'escalated_first';
alter type public.sos_update_type add value if not exists 'escalated_admin';

create type public.notification_reason as enum ('sos_created', 'escalation_first', 'escalation_admin');
create type public.notification_status as enum ('pending', 'processed');
create type public.notification_result as enum (
  'simulated_accepted',      -- el proveedor simulado lo aceptó (no implica entrega)
  'skipped_alert_closed',    -- escalado de una alerta ya aceptada, resuelta o cancelada
  'skipped_recipient_revoked' -- el destinatario ya no puede recibir alertas
);

alter table public.sos_events
  add column escalation_first_done_at timestamptz,
  add column escalation_admin_done_at timestamptz;

-- ---------------------------------------------------------------------------------------------
-- Outbox e intentos (sin acceso desde la API)
-- ---------------------------------------------------------------------------------------------
create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  sos_event_id uuid not null references public.sos_events (id),
  recipient_user_id uuid not null references auth.users (id),
  reason public.notification_reason not null,
  status public.notification_status not null default 'pending',
  created_at timestamptz not null default clock_timestamp(),
  processed_at timestamptz,
  check ((status = 'processed') = (processed_at is not null)),
  -- Un aviso por alerta, destinatario y motivo: reintentos y ejecuciones repetidas no duplican.
  unique (sos_event_id, recipient_user_id, reason)
);
create index notification_outbox_pending on public.notification_outbox (created_at) where status = 'pending';

create table public.notification_attempts (
  id uuid primary key default gen_random_uuid(),
  outbox_id uuid not null references public.notification_outbox (id),
  provider text not null default 'simulated' check (provider = 'simulated'),
  result public.notification_result not null,
  attempted_at timestamptz not null default clock_timestamp()
);
create index on public.notification_attempts (outbox_id);

create trigger notification_attempts_append_only before update or delete on public.notification_attempts
  for each row execute function private.reject_change();
create trigger notification_attempts_no_truncate before truncate on public.notification_attempts
  for each statement execute function private.reject_change();

alter table public.notification_outbox enable row level security;
alter table public.notification_attempts enable row level security;
revoke all on public.notification_outbox, public.notification_attempts from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Destinatarios
-- ---------------------------------------------------------------------------------------------
create function private.sos_recipients(p_workspace_id uuid, p_admins_only boolean)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.user_id from public.workspace_members m
  join public.member_permissions p on p.member_id = m.id and p.capability = 'receive_sos'
  where m.workspace_id = p_workspace_id and m.status = 'active'
    and m.role in ('admin', 'caregiver')
    and (not p_admins_only or m.role = 'admin');
$$;

create function private.enqueue(p_event public.sos_events, p_reason public.notification_reason)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.notification_outbox (workspace_id, sos_event_id, recipient_user_id, reason)
  select p_event.workspace_id, p_event.id, r, p_reason
  from private.sos_recipients(p_event.workspace_id, p_reason = 'escalation_admin') as r
  on conflict (sos_event_id, recipient_user_id, reason) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Aviso inicial en la MISMA transacción que crea la alerta.
create function private.enqueue_on_sos_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.enqueue(new, 'sos_created');
  return null;
end;
$$;

create trigger sos_events_enqueue_created after insert on public.sos_events
  for each row execute function private.enqueue_on_sos_created();

-- ---------------------------------------------------------------------------------------------
-- Trabajador de escalado
-- ---------------------------------------------------------------------------------------------
-- Solo alertas `received` (nadie ha aceptado). Bloqueo FOR UPDATE SKIP LOCKED: dos ejecuciones
-- simultáneas nunca procesan la misma alerta. Las marcas *_done_at y el único del outbox hacen
-- que repetir la ejecución no tenga efecto. Devuelve los escalados realizados.
create function private.process_escalations(p_limit integer default 100)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := private.now();
  v_event public.sos_events;
  v_done integer := 0;
begin
  for v_event in
    select * from public.sos_events
    where status = 'received'
      and ((escalation_first_done_at is null and escalation_first_at <= v_now)
           or (escalation_admin_done_at is null and escalation_admin_at <= v_now))
    order by received_at
    limit p_limit
    for update skip locked
  loop
    if v_event.escalation_first_done_at is null and v_event.escalation_first_at <= v_now then
      perform private.enqueue(v_event, 'escalation_first');
      update public.sos_events set escalation_first_done_at = v_now where id = v_event.id;
      insert into public.sos_event_updates (workspace_id, sos_event_id, event_type, details)
      values (v_event.workspace_id, v_event.id, 'escalated_first',
              jsonb_build_object('due_at', v_event.escalation_first_at));
      insert into public.audit_logs (workspace_id, action, resource_type, resource_id)
      values (v_event.workspace_id, 'sos.escalated_first', 'sos_event', v_event.id);
      v_done := v_done + 1;
    end if;
    if v_event.escalation_admin_done_at is null and v_event.escalation_admin_at <= v_now then
      perform private.enqueue(v_event, 'escalation_admin');
      update public.sos_events set escalation_admin_done_at = v_now where id = v_event.id;
      insert into public.sos_event_updates (workspace_id, sos_event_id, event_type, details)
      values (v_event.workspace_id, v_event.id, 'escalated_admin',
              jsonb_build_object('due_at', v_event.escalation_admin_at));
      insert into public.audit_logs (workspace_id, action, resource_type, resource_id)
      values (v_event.workspace_id, 'sos.escalated_admin', 'sos_event', v_event.id);
      v_done := v_done + 1;
    end if;
  end loop;
  return v_done;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Trabajador del outbox (proveedor SIMULADO)
-- ---------------------------------------------------------------------------------------------
-- Toma avisos pendientes con FOR UPDATE SKIP LOCKED, registra un intento con resultado simulado
-- y los marca como procesados en la misma transacción. Devuelve los avisos procesados.
create function private.process_outbox(p_limit integer default 100)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.notification_outbox;
  v_status public.sos_status;
  v_result public.notification_result;
  v_done integer := 0;
begin
  for v_row in
    select * from public.notification_outbox
    where status = 'pending'
    order by created_at
    limit p_limit
    for update skip locked
  loop
    select status into v_status from public.sos_events where id = v_row.sos_event_id;
    if v_row.reason <> 'sos_created' and v_status <> 'received' then
      v_result := 'skipped_alert_closed';
    elsif v_row.recipient_user_id not in (select private.sos_recipients(v_row.workspace_id, false)) then
      v_result := 'skipped_recipient_revoked';
    else
      v_result := 'simulated_accepted';
    end if;
    insert into public.notification_attempts (outbox_id, result) values (v_row.id, v_result);
    update public.notification_outbox set status = 'processed', processed_at = clock_timestamp()
    where id = v_row.id;
    v_done := v_done + 1;
  end loop;
  return v_done;
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.active_member_id(uuid) to authenticated;
grant execute on function private.is_admin(uuid) to authenticated;
grant execute on function private.can_receive_sos(uuid) to authenticated;
grant execute on function private.is_protected_person(uuid) to authenticated;
grant execute on function private.can_view_sos(uuid) to authenticated;
grant execute on function private.is_workspace_device(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Ejecución periódica en local con pg_cron (cada 10 s). Solo procesa avisos simulados.
-- ---------------------------------------------------------------------------------------------
create extension if not exists pg_cron;
select cron.schedule(
  'cora-sos-workers',
  '10 seconds',
  $$ select private.process_escalations(); select private.process_outbox(); $$
);

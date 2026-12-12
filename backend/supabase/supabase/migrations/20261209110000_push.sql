-- CORA — Avisos push reales con Firebase Cloud Messaging (decisión del propietario, 2026-12-09).
--
-- Los teléfonos registran su token FCM con `register_push_token`. Los avisos del outbox (SOS
-- nuevo, reaviso a los 2 min, aviso al administrador a los 5 min) los envía la Edge Function
-- `push-dispatch`, que pg_cron despierta cada 10 s cuando hay avisos pendientes.
--
-- Modo por defecto: SIMULADO (local y tests), como hasta ahora. En la nube el workflow activa el
-- modo FCM (`private.settings.push_mode = 2`) y guarda la URL y el secreto de la función en
-- `private.config` (nunca en el repositorio).
--
-- Honestidad: el resultado `provider_accepted` significa que FCM aceptó el mensaje, no que el
-- teléfono lo haya recibido ni que alguien lo haya visto.

insert into private.settings (key, value, description) values
  ('push_mode', 1, '1 = proveedor simulado (local), 2 = Firebase Cloud Messaging');

create table private.config (
  key text primary key,
  value text not null
);
revoke all on private.config from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Tokens de los teléfonos
-- ---------------------------------------------------------------------------------------------
create table public.push_tokens (
  token text primary key check (char_length(token) between 10 and 4096),
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('android')),
  updated_at timestamptz not null default now()
);
create index on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from public, anon, authenticated;

create function public.register_push_token(p_token text)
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
  if p_token is null or char_length(p_token) not between 10 and 4096 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  -- Un token pertenece a un único usuario: si el teléfono cambia de cuenta, pasa a la nueva.
  insert into public.push_tokens (token, user_id, platform)
  values (p_token, v_uid, 'android')
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
  return jsonb_build_object('registered', true);
end;
$$;
revoke all on function public.register_push_token(text) from public, anon;
grant execute on function public.register_push_token(text) to authenticated;

create function public.unregister_push_token(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;
revoke all on function public.unregister_push_token(text) from public, anon;
grant execute on function public.unregister_push_token(text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Intentos reales
-- ---------------------------------------------------------------------------------------------
alter type public.notification_result add value if not exists 'provider_accepted';
alter type public.notification_result add value if not exists 'provider_failed';
alter type public.notification_result add value if not exists 'no_push_token';

alter table public.notification_attempts drop constraint notification_attempts_provider_check;
alter table public.notification_attempts
  add constraint notification_attempts_provider_check check (provider in ('simulated', 'fcm')),
  add column detail text check (char_length(detail) <= 300);

alter table public.notification_outbox add column claimed_at timestamptz;

-- El trabajador SQL solo usa el proveedor simulado en modo 1. En modo FCM deja los avisos a
-- `push-dispatch`.
create or replace function private.process_outbox(p_limit integer default 100)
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
  if private.setting('push_mode') <> 1 then
    return 0;
  end if;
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

-- Reserva un lote para `push-dispatch` (solo service_role). Resuelve aquí los casos que no se
-- envían (alerta cerrada, destinatario revocado, sin token) y devuelve el resto con sus tokens.
-- Una reserva caduca a los 60 s: si la función falla a medias, otro ciclo lo reintenta.
create function public.claim_push_batch(p_limit integer default 50)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.notification_outbox;
  v_event public.sos_events;
  v_tokens text[];
  v_name text;
  v_out jsonb := '[]'::jsonb;
  v_skip public.notification_result;
begin
  for v_row in
    select * from public.notification_outbox
    where status = 'pending' and (claimed_at is null or claimed_at < clock_timestamp() - interval '60 seconds')
    order by created_at
    limit p_limit
    for update skip locked
  loop
    select * into v_event from public.sos_events where id = v_row.sos_event_id;
    select array_agg(t.token) into v_tokens from public.push_tokens t where t.user_id = v_row.recipient_user_id;
    v_skip := null;
    if v_row.reason <> 'sos_created' and v_event.status <> 'received' then
      v_skip := 'skipped_alert_closed';
    elsif v_row.recipient_user_id not in (select private.sos_recipients(v_row.workspace_id, false)) then
      v_skip := 'skipped_recipient_revoked';
    elsif v_tokens is null then
      v_skip := 'no_push_token';
    end if;
    if v_skip is not null then
      insert into public.notification_attempts (outbox_id, provider, result)
      values (v_row.id, 'fcm', v_skip);
      update public.notification_outbox set status = 'processed', processed_at = clock_timestamp()
      where id = v_row.id;
      continue;
    end if;
    select m.display_name into v_name
    from public.protected_people pp join public.workspace_members m on m.id = pp.member_id
    where pp.id = v_event.protected_person_id;
    update public.notification_outbox set claimed_at = clock_timestamp() where id = v_row.id;
    v_out := v_out || jsonb_build_object(
      'outbox_id', v_row.id,
      'alert_id', v_row.sos_event_id,
      'reason', v_row.reason,
      'person', coalesce(v_name, 'Tu familiar'),
      'tokens', to_jsonb(v_tokens)
    );
  end loop;
  return v_out;
end;
$$;

-- Registra el resultado de cada envío (solo service_role).
-- p_results: [{"outbox_id": uuid, "result": "provider_accepted"|"provider_failed", "detail": text,
--              "invalid_tokens": [text]}]
create function public.record_push_results(p_results jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r jsonb;
  v_done integer := 0;
begin
  for v_r in select * from jsonb_array_elements(p_results) loop
    update public.notification_outbox
    set status = 'processed', processed_at = clock_timestamp()
    where id = (v_r ->> 'outbox_id')::uuid and status = 'pending';
    if found then
      insert into public.notification_attempts (outbox_id, provider, result, detail)
      values ((v_r ->> 'outbox_id')::uuid, 'fcm',
              (v_r ->> 'result')::public.notification_result, left(v_r ->> 'detail', 300));
      v_done := v_done + 1;
    end if;
    delete from public.push_tokens
    where token in (select jsonb_array_elements_text(coalesce(v_r -> 'invalid_tokens', '[]'::jsonb)));
  end loop;
  return v_done;
end;
$$;

revoke all on function public.claim_push_batch(integer) from public, anon, authenticated;
revoke all on function public.record_push_results(jsonb) from public, anon, authenticated;
grant execute on function public.claim_push_batch(integer) to service_role;
grant execute on function public.record_push_results(jsonb) to service_role;

-- ---------------------------------------------------------------------------------------------
-- Despertador: en modo FCM, si hay avisos pendientes, llama a `push-dispatch` (pg_net).
-- ---------------------------------------------------------------------------------------------
create extension if not exists pg_net;

create function private.kick_push()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text := (select value from private.config where key = 'push_dispatch_url');
  v_secret text := (select value from private.config where key = 'push_dispatch_secret');
begin
  if private.setting('push_mode') <> 2 or v_url is null or v_secret is null then
    return;
  end if;
  if not exists (
    select 1 from public.notification_outbox
    where status = 'pending' and (claimed_at is null or claimed_at < clock_timestamp() - interval '60 seconds')
  ) then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cora-dispatch', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
end;
$$;
revoke all on function private.kick_push() from public, anon, authenticated;

select cron.unschedule('cora-sos-workers');
select cron.schedule(
  'cora-sos-workers',
  '10 seconds',
  $$ select private.process_escalations(); select private.process_outbox(); select private.kick_push(); $$
);

-- Activa el modo FCM (lo llama el workflow de la nube con la URL y el secreto de la función).
create function private.enable_fcm(p_url text, p_secret text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.config (key, value) values ('push_dispatch_url', p_url), ('push_dispatch_secret', p_secret)
  on conflict (key) do update set value = excluded.value;
  update private.settings set value = 2 where key = 'push_mode';
$$;
revoke all on function private.enable_fcm(text, text) from public, anon, authenticated;

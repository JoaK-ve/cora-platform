-- CORA 0.6.0 (plan aprobado por JoaK el 16/12/2026): avisos a la familia y vigilancia interna.
--
-- 1. Avisos informativos (no SOS) por push a la familia:
--    · batería baja del móvil de la persona protegida (una vez por bajada, con histéresis);
--    · móvil sin señales durante `device_offline_minutes` y cuando vuelve;
--    · alguien atiende, resuelve o la persona cancela una alerta (a los demás familiares; además
--      el teléfono quita la pantalla roja de esa alerta).
--    Van en su propia cola (`family_notices`), separada del outbox del SOS: un aviso informativo
--    nunca retrasa ni se mezcla con un SOS. Los envía la misma Edge Function `push-dispatch`.
-- 2. Vigilancia dentro de Supabase cada 5 minutos (`private.health_check`): avisos atascados,
--    tareas programadas con error, llamadas fallidas a push-dispatch y que el borrado de
--    ubicaciones a los 7 días se esté haciendo. Si algo falla, push al administrador de la
--    plataforma (como mucho cada `health_alert_hours`) y otro cuando se recupera. El último
--    resultado se ve en Familia → Círculo (solo el administrador de la plataforma).
-- 3. Tiempos de cada SOS: confirmación de entrega POR TELÉFONO (`push_receipts`), origen de la
--    alerta (widget o botón) y `sos_timing` para verlo en la app.
--
-- Honestidad: un aviso `sent` significa que Firebase lo aceptó; solo `push_receipts` indica que
-- un teléfono concreto lo recibió.

insert into private.settings (key, value, description) values
  ('battery_low_pct', 20, 'Avisar a la familia cuando la batería baja de este %'),
  ('battery_ok_pct', 30, 'La batería vuelve a contar como bien por encima de este %'),
  ('device_offline_minutes', 60, 'Avisar si el móvil de la persona protegida no da señales en estos minutos'),
  ('health_alert_hours', 6, 'Repetir el aviso de un problema del servidor como mucho cada N horas'),
  ('notice_retention_days', 30, 'Días que se guardan los avisos informativos');

-- ---------------------------------------------------------------------------------------------
-- Cola de avisos informativos
-- ---------------------------------------------------------------------------------------------
create table public.family_notices (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces (id),
  recipient_user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in (
    'battery_low', 'device_offline', 'device_back',
    'sos_accepted', 'sos_resolved', 'sos_cancelled',
    'server_problem', 'server_ok'
  )),
  protected_person_id uuid references public.protected_people (id),
  sos_event_id uuid references public.sos_events (id),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 300),
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'no_token')),
  created_at timestamptz not null default clock_timestamp(),
  claimed_at timestamptz,
  processed_at timestamptz,
  detail text check (char_length(detail) <= 300),
  check ((status = 'pending') = (processed_at is null))
);
create index family_notices_pending on public.family_notices (created_at) where status = 'pending';
create index on public.family_notices (recipient_user_id, created_at desc);
create index on public.family_notices (created_at);

alter table public.family_notices enable row level security;
revoke all on public.family_notices from public, anon, authenticated;
grant select on public.family_notices to authenticated;
create policy family_notices_own on public.family_notices for select to authenticated
  using (recipient_user_id = auth.uid());

-- Estado por persona protegida para no repetir avisos.
create table private.person_status (
  protected_person_id uuid primary key references public.protected_people (id),
  battery_low boolean not null default false,
  offline_since timestamptz,
  updated_at timestamptz not null default now()
);
revoke all on private.person_status from public, anon, authenticated;

create function private.person_name(p_protected_person_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(pp.display_name, ''), m.display_name, 'Tu familiar')
  from public.protected_people pp join public.workspace_members m on m.id = pp.member_id
  where pp.id = p_protected_person_id;
$$;
revoke all on function private.person_name(uuid) from public, anon, authenticated;

-- Encola un aviso para los familiares que reciben SOS (menos quien lo provocó).
create function private.notify_family(
  p_workspace_id uuid,
  p_kind text,
  p_protected_person_id uuid,
  p_sos_event_id uuid,
  p_title text,
  p_body text,
  p_exclude uuid default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  insert into public.family_notices
    (workspace_id, recipient_user_id, kind, protected_person_id, sos_event_id, title, body)
  select p_workspace_id, r, p_kind, p_protected_person_id, p_sos_event_id, left(p_title, 120), left(p_body, 300)
  from (select distinct r from private.sos_recipients(p_workspace_id, false) as r) s
  where p_exclude is null or r <> p_exclude;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function private.notify_family(uuid, text, uuid, uuid, text, text, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Batería baja y móvil que vuelve a dar señales (al llegar una posición)
-- ---------------------------------------------------------------------------------------------
create function private.on_location_sample()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_st private.person_status;
  v_name text;
begin
  -- Solo cuenta la posición más reciente de la persona (llegan en lotes y desordenadas).
  if exists (
    select 1 from public.location_samples s
    where s.protected_person_id = new.protected_person_id and s.recorded_at > new.recorded_at
  ) then
    return null;
  end if;
  insert into private.person_status (protected_person_id) values (new.protected_person_id)
  on conflict do nothing;
  select * into v_st from private.person_status
  where protected_person_id = new.protected_person_id for update;
  v_name := private.person_name(new.protected_person_id);

  if v_st.offline_since is not null then
    update private.person_status set offline_since = null, updated_at = now()
    where protected_person_id = new.protected_person_id;
    perform private.notify_family(new.workspace_id, 'device_back', new.protected_person_id, null,
      format('✅ El móvil de %s vuelve a dar señales', v_name),
      'CORA vuelve a recibir su ubicación.');
  end if;

  if new.battery_pct is not null then
    if not v_st.battery_low and new.battery_pct <= private.setting('battery_low_pct') then
      update private.person_status set battery_low = true, updated_at = now()
      where protected_person_id = new.protected_person_id;
      perform private.notify_family(new.workspace_id, 'battery_low', new.protected_person_id, null,
        format('🔋 Batería baja: %s', v_name),
        format('Al móvil de %s le queda un %s %%. Recuérdale que lo ponga a cargar.', v_name, new.battery_pct));
    elsif v_st.battery_low and new.battery_pct >= private.setting('battery_ok_pct') then
      update private.person_status set battery_low = false, updated_at = now()
      where protected_person_id = new.protected_person_id;
    end if;
  end if;
  return null;
end;
$$;
revoke all on function private.on_location_sample() from public, anon, authenticated;

create trigger location_samples_notices after insert on public.location_samples
  for each row execute function private.on_location_sample();

-- ---------------------------------------------------------------------------------------------
-- Versión de la app en cada teléfono protegido. Solo los teléfonos con 0.6.0 o posterior envían
-- posición cada 5 min aunque no se muevan: solo a esos se les vigila «sin señales» (con una
-- versión anterior, un móvil quieto parecería apagado).
-- ---------------------------------------------------------------------------------------------
alter table public.devices
  add column app_version text check (char_length(app_version) <= 20),
  add column app_version_at timestamptz;

create function public.device_hello(p_device_id uuid, p_app_version text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_device public.devices := private.own_device(p_device_id);
begin
  if p_app_version is null or p_app_version !~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$' then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  update public.devices set app_version = p_app_version, app_version_at = now()
  where id = v_device.id;
end;
$$;
revoke all on function public.device_hello(uuid, text) from public, anon;
grant execute on function public.device_hello(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Móvil sin señales (pg_cron cada 5 minutos)
-- ---------------------------------------------------------------------------------------------
create function private.check_offline()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
  v_n integer := 0;
  v_limit interval := make_interval(mins => private.setting('device_offline_minutes'));
begin
  for v_row in
    select pp.id, pp.workspace_id, last.device_id, last.received_at
    from public.protected_people pp
    cross join lateral (
      select s.device_id, s.received_at from public.location_samples s
      where s.protected_person_id = pp.id
      order by s.received_at desc limit 1
    ) last
    left join private.person_status st on st.protected_person_id = pp.id
    where st.offline_since is null
      and last.received_at < now() - v_limit
      -- Solo si ese teléfono sigue vinculado y comparte la ubicación.
      and exists (
        select 1 from public.devices d
        where d.id = last.device_id and d.revoked_at is null
          and string_to_array(d.app_version, '.')::int[] >= array[0, 6, 0]
      )
      and not private.consent_withdrawn(last.device_id)
  loop
    insert into private.person_status (protected_person_id, offline_since)
    values (v_row.id, now())
    on conflict (protected_person_id) do update set offline_since = now(), updated_at = now();
    perform private.notify_family(v_row.workspace_id, 'device_offline', v_row.id, null,
      format('📵 Sin noticias del móvil de %s', private.person_name(v_row.id)),
      format('Hace %s min que CORA no recibe su ubicación. Puede estar apagado, sin batería, sin internet o con CORA cerrada.',
        floor(extract(epoch from now() - v_row.received_at) / 60)::int));
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;
revoke all on function private.check_offline() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Alguien atiende, resuelve o se cancela una alerta → aviso a los demás
-- ---------------------------------------------------------------------------------------------
create function private.on_sos_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ev public.sos_events;
  v_person text;
  v_actor text;
begin
  if new.event_type not in ('accepted', 'resolved', 'cancelled') then
    return null;
  end if;
  select * into v_ev from public.sos_events where id = new.sos_event_id;
  v_person := private.person_name(v_ev.protected_person_id);
  select split_part(m.display_name, ' ', 1) into v_actor from public.workspace_members m
  where m.workspace_id = v_ev.workspace_id and m.user_id = new.actor_user_id and m.status = 'active'
  limit 1;
  v_actor := coalesce(v_actor, 'Un familiar');
  if new.event_type = 'accepted' then
    perform private.notify_family(v_ev.workspace_id, 'sos_accepted', v_ev.protected_person_id, v_ev.id,
      format('👍 %s atiende a %s', v_actor, v_person),
      format('Ya hay alguien con la alerta de %s.', v_person), new.actor_user_id);
  elsif new.event_type = 'resolved' then
    perform private.notify_family(v_ev.workspace_id, 'sos_resolved', v_ev.protected_person_id, v_ev.id,
      format('✅ Alerta de %s resuelta', v_person),
      format('%s la ha cerrado.', v_actor), new.actor_user_id);
  else
    perform private.notify_family(v_ev.workspace_id, 'sos_cancelled', v_ev.protected_person_id, v_ev.id,
      format('✅ %s ha cancelado el SOS', v_person),
      'Lo ha cancelado desde su móvil.', new.actor_user_id);
  end if;
  return null;
end;
$$;
revoke all on function private.on_sos_update() from public, anon, authenticated;

create trigger sos_event_updates_notices after insert on public.sos_event_updates
  for each row execute function private.on_sos_update();

-- ---------------------------------------------------------------------------------------------
-- Envío (push-dispatch, solo service_role)
-- ---------------------------------------------------------------------------------------------
create function public.claim_notice_batch(p_limit integer default 50)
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
      'tokens', to_jsonb(v_tokens)
    );
  end loop;
  return v_out;
end;
$$;

-- p_results: [{"notice_id": uuid, "ok": bool, "detail": text, "invalid_tokens": [text]}]
create function public.record_notice_results(p_results jsonb)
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
    update public.family_notices
    set status = case when (v_r ->> 'ok')::boolean then 'sent' else 'failed' end,
        processed_at = clock_timestamp(),
        detail = left(nullif(v_r ->> 'detail', ''), 300)
    where id = (v_r ->> 'notice_id')::uuid and status = 'pending';
    if found then
      v_done := v_done + 1;
    end if;
    delete from public.push_tokens
    where token in (select jsonb_array_elements_text(coalesce(v_r -> 'invalid_tokens', '[]'::jsonb)));
  end loop;
  return v_done;
end;
$$;

revoke all on function public.claim_notice_batch(integer) from public, anon, authenticated;
revoke all on function public.record_notice_results(jsonb) from public, anon, authenticated;
grant execute on function public.claim_notice_batch(integer) to service_role;
grant execute on function public.record_notice_results(jsonb) to service_role;

-- El despertador también mira la cola de avisos informativos. En modo simulado (local y tests)
-- los marca como enviados sin salir a Internet.
create or replace function private.kick_push()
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
    update public.family_notices set status = 'sent', processed_at = clock_timestamp(), detail = 'simulado'
    where status = 'pending';
    return;
  end if;
  if not exists (
    select 1 from public.notification_outbox
    where status = 'pending' and (claimed_at is null or claimed_at < clock_timestamp() - interval '60 seconds')
  ) and not exists (
    select 1 from public.family_notices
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

create trigger family_notices_kick_push after insert on public.family_notices
  for each statement execute function private.kick_push_on_outbox();

-- ---------------------------------------------------------------------------------------------
-- Tiempos de cada SOS
-- ---------------------------------------------------------------------------------------------
alter table public.sos_events
  add column trigger_source text check (trigger_source in ('widget', 'button'));

-- Recibido POR TELÉFONO (antes solo se guardaba el primero por familiar).
create table public.push_receipts (
  outbox_id uuid not null references public.notification_outbox (id),
  device text not null check (char_length(device) between 1 and 60),
  received_at timestamptz not null default clock_timestamp(),
  primary key (outbox_id, device)
);
alter table public.push_receipts enable row level security;
revoke all on public.push_receipts from public, anon, authenticated;

drop function public.confirm_push_delivery(uuid);
create function public.confirm_push_delivery(p_outbox_id uuid, p_device text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_first boolean;
  v_device text := left(nullif(trim(coalesce(p_device, '')), ''), 60);
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not exists (
    select 1 from public.notification_outbox where id = p_outbox_id and recipient_user_id = v_uid
  ) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  update public.notification_outbox
  set delivered_at = clock_timestamp()
  where id = p_outbox_id and delivered_at is null;
  v_first := found;
  insert into public.push_receipts (outbox_id, device)
  values (p_outbox_id, coalesce(v_device, 'teléfono'))
  on conflict do nothing;
  return jsonb_build_object('recorded', v_first);
end;
$$;
revoke all on function public.confirm_push_delivery(uuid, text) from public, anon;
grant execute on function public.confirm_push_delivery(uuid, text) to authenticated;

-- El teléfono de la persona protegida dice si la alerta salió del widget o del botón.
create function public.set_sos_source(p_device_id uuid, p_alert_id uuid, p_source text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_device public.devices := private.own_device(p_device_id);
begin
  if p_source not in ('widget', 'button') then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  update public.sos_events set trigger_source = p_source
  where id = p_alert_id and device_id = v_device.id and trigger_source is null;
end;
$$;
revoke all on function public.set_sos_source(uuid, uuid, text) from public, anon;
grant execute on function public.set_sos_source(uuid, uuid, text) to authenticated;

-- Línea de tiempos de una alerta para los familiares de esa familia.
create function public.sos_timing(p_alert_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ev public.sos_events;
begin
  select * into v_ev from public.sos_events where id = p_alert_id;
  if not found or private.active_member_id(v_ev.workspace_id) is null then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return jsonb_build_object(
    'pressed_at', v_ev.created_at_device,
    'received_at', v_ev.received_at,
    'source', v_ev.trigger_source,
    'accepted_at', v_ev.accepted_at,
    'sent_at', (
      select min(a.attempted_at) from public.notification_attempts a
      join public.notification_outbox o on o.id = a.outbox_id
      where o.sos_event_id = v_ev.id and o.reason = 'sos_created'
        and a.result in ('provider_accepted', 'simulated_accepted')
    ),
    'receipts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', split_part(coalesce(m.display_name, 'Familiar'), ' ', 1),
        'device', r.device,
        'received_at', r.received_at
      ) order by r.received_at)
      from public.push_receipts r
      join public.notification_outbox o on o.id = r.outbox_id
      left join public.workspace_members m on m.workspace_id = o.workspace_id and m.user_id = o.recipient_user_id
      where o.sos_event_id = v_ev.id and o.reason = 'sos_created'
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.sos_timing(uuid) from public, anon;
grant execute on function public.sos_timing(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Vigilancia interna (pg_cron cada 5 minutos)
-- ---------------------------------------------------------------------------------------------
create table private.health_checks (
  id bigint generated always as identity primary key,
  checked_at timestamptz not null default clock_timestamp(),
  ok boolean not null,
  problems text[] not null default '{}'
);
create index on private.health_checks (checked_at desc);
revoke all on private.health_checks from public, anon, authenticated;

create function private.health_check()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_problems text[] := '{}';
  v_n integer;
  v_was_ok boolean;
  v_retention integer := private.setting('location_retention_days');
  v_purge_job bigint;
  v_purge_ok timestamptz;
  v_title text;
  v_body text;
begin
  select count(*) into v_n from public.notification_outbox
  where status = 'pending' and created_at < now() - interval '2 minutes';
  if v_n > 0 then v_problems := v_problems || format('%s avisos SOS atascados', v_n); end if;

  select count(*) into v_n from public.family_notices
  where status = 'pending' and created_at < now() - interval '5 minutes';
  if v_n > 0 then v_problems := v_problems || format('%s avisos a la familia atascados', v_n); end if;

  select count(*) into v_n from cron.job_run_details
  where status = 'failed' and start_time > now() - interval '10 minutes';
  if v_n > 0 then v_problems := v_problems || format('%s tareas programadas fallaron', v_n); end if;

  select count(*) into v_n from net._http_response
  where created > now() - interval '10 minutes' and (status_code is null or status_code >= 300);
  if v_n > 0 then v_problems := v_problems || format('%s llamadas al envío de avisos fallaron', v_n); end if;

  -- Borrado de ubicaciones a los 7 días: no debe quedar nada más antiguo (1 día de margen) …
  select count(*) into v_n from public.location_samples
  where recorded_at < now() - make_interval(days => v_retention + 1);
  if v_n > 0 then v_problems := v_problems || format('%s ubicaciones con más de %s días sin borrar', v_n, v_retention); end if;
  -- … y la tarea diaria tiene que haber terminado bien en las últimas 26 h.
  select jobid into v_purge_job from cron.job where jobname = 'cora-purge-locations';
  if v_purge_job is null then
    v_problems := v_problems || 'falta la tarea de borrado de ubicaciones'::text;
  else
    select max(end_time) into v_purge_ok from cron.job_run_details
    where jobid = v_purge_job and status = 'succeeded';
    if v_purge_ok is null then
      -- Recién instalado: aún no le ha tocado. Solo es problema si hay datos para borrar (arriba).
      null;
    elsif v_purge_ok < now() - interval '26 hours' then
      v_problems := v_problems || 'el borrado diario de ubicaciones no se ejecuta'::text;
    end if;
  end if;

  select ok into v_was_ok from private.health_checks order by checked_at desc limit 1;
  insert into private.health_checks (ok, problems) values (cardinality(v_problems) = 0, v_problems);
  delete from private.health_checks where checked_at < now() - interval '7 days';

  if cardinality(v_problems) > 0 then
    if not exists (
      select 1 from public.family_notices
      where kind = 'server_problem'
        and created_at > now() - make_interval(hours => private.setting('health_alert_hours'))
    ) then
      v_title := '⚠️ CORA: problema en el servidor';
      v_body := left(array_to_string(v_problems, ' · '), 300);
      insert into public.family_notices (recipient_user_id, kind, title, body)
      select a.user_id, 'server_problem', v_title, v_body from private.platform_admins a;
    end if;
  elsif v_was_ok = false and exists (
    select 1 from public.family_notices
    where kind = 'server_problem' and created_at > now() - interval '7 days'
  ) then
    insert into public.family_notices (recipient_user_id, kind, title, body)
    select a.user_id, 'server_ok', '✅ CORA: servidor recuperado', 'La vigilancia vuelve a ver todo en orden.'
    from private.platform_admins a;
  end if;
  return jsonb_build_object('ok', cardinality(v_problems) = 0, 'problems', to_jsonb(v_problems));
end;
$$;
revoke all on function private.health_check() from public, anon, authenticated;

-- Último resultado, para la tarjeta «Estado del servidor» (solo administrador de la plataforma).
create function public.server_health()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_last private.health_checks;
  v_job bigint;
begin
  if not private.is_platform_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_last from private.health_checks order by checked_at desc limit 1;
  select jobid into v_job from cron.job where jobname = 'cora-purge-locations';
  return jsonb_build_object(
    'checked_at', v_last.checked_at,
    'ok', v_last.ok,
    'problems', to_jsonb(coalesce(v_last.problems, '{}')),
    'checks_24h', (select count(*) from private.health_checks where checked_at > now() - interval '24 hours'),
    'purge_last_ok', (select max(end_time) from cron.job_run_details where jobid = v_job and status = 'succeeded'),
    'oldest_location', (select min(recorded_at) from public.location_samples)
  );
end;
$$;
revoke all on function public.server_health() from public, anon;
grant execute on function public.server_health() to authenticated;

-- Avisos informativos antiguos.
create function private.purge_notices()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  delete from public.family_notices
  where created_at < now() - make_interval(days => private.setting('notice_retention_days'));
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function private.purge_notices() from public, anon, authenticated;

select cron.schedule('cora-health', '*/5 * * * *', $$ select private.check_offline(); select private.health_check(); $$);
select cron.schedule('cora-purge-notices', '47 3 * * *', $$ select private.purge_notices(); $$);

-- El SOS lleva el id de la persona (la pantalla roja muestra su foto guardada en el teléfono) y
-- el nombre de su perfil.
create or replace function public.claim_push_batch(p_limit integer default 50)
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
    v_name := private.person_name(v_event.protected_person_id);
    update public.notification_outbox set claimed_at = clock_timestamp() where id = v_row.id;
    v_out := v_out || jsonb_build_object(
      'outbox_id', v_row.id,
      'alert_id', v_row.sos_event_id,
      'reason', v_row.reason,
      'person', coalesce(v_name, 'Tu familiar'),
      'person_id', v_event.protected_person_id,
      'tokens', to_jsonb(v_tokens)
    );
  end loop;
  return v_out;
end;
$$;

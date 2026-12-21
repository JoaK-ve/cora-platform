-- CORA 0.7.1 · «¿Estás bien?» fiable
--
-- 1. A la hora de la pregunta, aviso real de Google (FCM) al teléfono de la persona protegida
--    (antes solo había un recordatorio local que dependía de que el móvil enviara su posición).
--    Va por la misma cola de avisos (family_notices), con destinatario = la cuenta del teléfono.
-- 2. Se puede contestar aunque haya pasado el plazo: si la familia ya recibió «no ha contestado»,
--    recibe «ya ha contestado».
-- 3. Desactivar el «¿Estás bien?» quita la pregunta pendiente del teléfono y no avisa a nadie.
--
-- Compatible con 0.7.0: mismas funciones públicas y mismos parámetros.

alter table public.family_notices drop constraint family_notices_kind_check;
alter table public.family_notices add constraint family_notices_kind_check check (kind in (
  'battery_low', 'device_offline', 'device_back',
  'sos_accepted', 'sos_resolved', 'sos_cancelled',
  'server_problem', 'server_ok',
  'zone_enter', 'zone_exit', 'wellbeing_missed', 'wellbeing_help',
  'wellbeing_ask', 'wellbeing_late'
));

-- Aviso al propio teléfono de la persona protegida (todas sus cuentas de dispositivo activas).
create function private.notify_device(
  p_workspace_id uuid,
  p_protected_person_id uuid,
  p_kind text,
  p_title text,
  p_body text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  insert into public.family_notices (workspace_id, recipient_user_id, kind, protected_person_id, title, body)
  select distinct p_workspace_id, d.user_id, p_kind, p_protected_person_id, left(p_title, 120), left(p_body, 300)
  from public.devices d
  where d.protected_person_id = p_protected_person_id and d.revoked_at is null;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function private.notify_device(uuid, uuid, text, text, text) from public, anon, authenticated;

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
  -- Solo si sigue activado: al desactivarlo, la pregunta pendiente desaparece del teléfono.
  select p.* into v_p from public.wellbeing_prompts p
  join public.wellbeing_settings s on s.protected_person_id = p.protected_person_id and s.enabled
  where p.protected_person_id = v_device.protected_person_id and p.answered_at is null
    and p.asked_at > now() - interval '12 hours'
  order by p.asked_at desc limit 1;
  if not found then
    return null;
  end if;
  return jsonb_build_object('prompt_id', v_p.id, 'asked_at', v_p.asked_at, 'deadline_at', v_p.deadline_at);
end;
$$;

create or replace function public.answer_wellbeing(p_device_id uuid, p_prompt_id uuid, p_answer text)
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
    -- Ya contestada (por ejemplo, desde otro intento): para la app cuenta como hecho.
    return jsonb_build_object('recorded', false);
  end if;
  v_name := private.person_name(v_p.protected_person_id);
  -- «Necesito ayuda» desde la pregunta: aviso a la familia (el SOS lo envía la app aparte).
  if p_answer = 'help' then
    perform private.notify_family(v_p.workspace_id, 'wellbeing_help', v_p.protected_person_id, null,
      format('🙋 %s ha dicho que NO está bien', v_name),
      'Ha respondido «Necesito ayuda» al «¿Estás bien?». Llámala o abre CORA.');
  elsif v_p.missed_at is not null then
    -- La familia ya recibió «no ha contestado»: se le dice que ya está.
    perform private.notify_family(v_p.workspace_id, 'wellbeing_late', v_p.protected_person_id, null,
      format('✅ %s ya ha contestado: está bien', v_name),
      format('Ha respondido «Sí, estoy bien» a las %s.',
        to_char(now() at time zone private.workspace_tz(v_p.workspace_id), 'HH24:MI')));
  end if;
  return jsonb_build_object('recorded', true);
end;
$$;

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
    -- A su hora (con 2 h de margen por si el servidor estuvo parado), una vez al día.
    if v_local - (v_local::date + v_s.local_time) between interval '0' and interval '2 hours' then
      v_id := null;
      insert into public.wellbeing_prompts (workspace_id, protected_person_id, local_date, deadline_at)
      values (v_s.workspace_id, v_s.protected_person_id, v_local::date,
              now() + make_interval(mins => v_s.response_minutes))
      on conflict (protected_person_id, local_date) do nothing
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
    -- Desactivado mientras esperaba: no se avisa a nadie.
    continue when not exists (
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

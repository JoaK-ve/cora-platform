-- CORA MVP — I3 (revisión CTO): create_sos fija los temporizadores de escalado con private.now(),
-- la misma referencia que usa private.process_escalations(). Sin desplazamiento de reloj (fuera de
-- los tests) private.now() = now(), así que el comportamiento real no cambia.
CREATE OR REPLACE FUNCTION public.create_sos(p_device_id uuid, p_idempotency_key uuid, p_sim_location_code sim_location_code, p_created_at_device timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
          private.now() + make_interval(secs => private.setting('escalation_first_seconds')),
          private.now() + make_interval(secs => private.setting('escalation_admin_seconds')))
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
$function$

;

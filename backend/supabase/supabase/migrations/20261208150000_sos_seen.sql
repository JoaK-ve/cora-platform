-- CORA — Apps Android: acuse «recibida» de una alerta.
--
-- Cuando una alerta aparece en la pantalla de CORA Familia, la app registra que ese familiar la
-- ha visto. CORA Protegido lo muestra como «Recibida por tu familia». Es un acuse de la app
-- abierta (sin push real): no cambia el estado de la alerta ni los temporizadores de escalado.
--
-- Igual que el resto del circuito: sin escritura directa (RLS), solo esta función SECURITY
-- DEFINER, que exige permiso receive_sos y deja un único acuse por familiar y alerta.
alter type public.sos_update_type add value if not exists 'seen';

create function public.mark_sos_seen(p_alert_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_event public.sos_events := private.lock_visible_sos(p_alert_id);
  v_first boolean;
begin
  if not private.can_receive_sos(v_event.workspace_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- Solo alertas abiertas; un acuse tardío de una alerta cerrada no se registra.
  if v_event.status not in ('received', 'accepted') then
    return jsonb_build_object('alert_id', v_event.id, 'recorded', false);
  end if;
  v_first := not exists (
    select 1 from public.sos_event_updates
    where sos_event_id = v_event.id and actor_user_id = v_uid and event_type = 'seen'
  );
  if v_first then
    insert into public.sos_event_updates (workspace_id, sos_event_id, actor_user_id, event_type)
    values (v_event.workspace_id, v_event.id, v_uid, 'seen');
  end if;
  return jsonb_build_object('alert_id', v_event.id, 'recorded', v_first);
end;
$$;

revoke all on function public.mark_sos_seen(uuid) from public, anon;
grant execute on function public.mark_sos_seen(uuid) to authenticated;

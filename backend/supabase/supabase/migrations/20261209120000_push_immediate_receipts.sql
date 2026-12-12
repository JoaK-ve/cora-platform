-- CORA — Avisos push inmediatos y confirmación de entrega (plan aprobado por el propietario,
-- 2026-12-09).
--
-- 1. Inmediato: al insertar avisos en el outbox (SOS nuevo o escalado) se despierta
--    `push-dispatch` en el acto, sin esperar al ciclo de pg_cron (que sigue como respaldo).
--    pg_net envía la petición al confirmarse la transacción, así la función ya ve los avisos.
-- 2. Confirmación: el teléfono del familiar llama a `confirm_push_delivery` cuando le llega el
--    aviso. `delivered_at` significa «el teléfono confirmó que lo recibió»; sin confirmación no se
--    sabe si llegó (nunca se presenta como entregado).

create function private.kick_push_on_outbox()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.kick_push();
  return null;
end;
$$;
revoke all on function private.kick_push_on_outbox() from public, anon, authenticated;

create trigger notification_outbox_kick_push after insert on public.notification_outbox
  for each statement execute function private.kick_push_on_outbox();

alter table public.notification_outbox add column delivered_at timestamptz;

create function public.confirm_push_delivery(p_outbox_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_first boolean;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  update public.notification_outbox
  set delivered_at = clock_timestamp()
  where id = p_outbox_id and recipient_user_id = v_uid and delivered_at is null;
  v_first := found;
  if not v_first and not exists (
    select 1 from public.notification_outbox where id = p_outbox_id and recipient_user_id = v_uid
  ) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('recorded', v_first);
end;
$$;
revoke all on function public.confirm_push_delivery(uuid) from public, anon;
grant execute on function public.confirm_push_delivery(uuid) to authenticated;

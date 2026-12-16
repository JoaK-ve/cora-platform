-- CORA — Retención de datos (DP-07, aprobada por JoaK el 11/12/2026).
--
--   Ubicaciones ............................ 7 días (ya existía: private.purge_locations)
--   SOS cerrados (resueltos o cancelados) .. 365 días, con su historial, pulsaciones y avisos
--   Auditoría .............................. 365 días
--   Códigos de vinculación e invitación .... 30 días después de usarse, caducar o anularse
--   Intentos fallidos de invitación ........ 1 día (solo sirven para el límite de 15 min)
--
-- Un SOS abierto no se borra nunca. Los plazos son ajustes (private.settings) y se cambian sin
-- tocar código. Se ejecuta cada noche con pg_cron.

insert into private.settings (key, value, description) values
  ('sos_retention_days', 365, 'Días que se guarda un SOS cerrado con su historial y avisos'),
  ('audit_retention_days', 365, 'Días que se guarda la auditoría'),
  ('codes_retention_days', 30, 'Días que se guardan los códigos usados, caducados o anulados');

-- Historial, pulsaciones, auditoría e intentos siguen siendo de solo inserción: únicamente el
-- borrado de retención (marca local de la transacción cora.purge) puede eliminar filas.
-- Los clientes no tienen permiso DELETE en estas tablas.
create or replace function private.reject_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and tg_level = 'ROW' and current_setting('cora.purge', true) = 'on' then
    return old;
  end if;
  raise exception 'append_only' using errcode = '42501';
end;
$$;

create function private.purge_expired()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sos timestamptz := now() - make_interval(days => private.setting('sos_retention_days'));
  v_audit timestamptz := now() - make_interval(days => private.setting('audit_retention_days'));
  v_codes timestamptz := now() - make_interval(days => private.setting('codes_retention_days'));
  v_events integer;
  v_presses integer;
  v_audit_n integer;
  v_codes_n integer;
  v_invites integer;
  v_failures integer;
begin
  perform set_config('cora.purge', 'on', true);

  drop table if exists pg_temp.old_sos;
  create temporary table pg_temp.old_sos on commit drop as
    select id from public.sos_events
    where status in ('resolved', 'cancelled')
      and coalesce(resolved_at, cancelled_at) < v_sos;

  delete from public.notification_attempts a
    using public.notification_outbox o
    where a.outbox_id = o.id and o.sos_event_id in (select id from pg_temp.old_sos);
  delete from public.notification_outbox where sos_event_id in (select id from pg_temp.old_sos);
  delete from public.sos_event_updates where sos_event_id in (select id from pg_temp.old_sos);
  delete from public.sos_presses
    where sos_event_id in (select id from pg_temp.old_sos)
       or (sos_event_id is null and received_at < v_sos);
  get diagnostics v_presses = row_count;
  delete from public.sos_events where id in (select id from pg_temp.old_sos);
  get diagnostics v_events = row_count;

  delete from public.audit_logs where created_at < v_audit;
  get diagnostics v_audit_n = row_count;

  delete from public.pairing_codes
    where coalesce(used_at, invalidated_at, expires_at) < v_codes
      and (used_at is not null or invalidated_at is not null or expires_at < now());
  get diagnostics v_codes_n = row_count;
  delete from public.member_invites
    where coalesce(used_at, invalidated_at, expires_at) < v_codes
      and (used_at is not null or invalidated_at is not null or expires_at < now());
  get diagnostics v_invites = row_count;
  delete from private.member_invite_failures where created_at < now() - interval '1 day';
  get diagnostics v_failures = row_count;

  perform set_config('cora.purge', 'off', true);
  return jsonb_build_object(
    'sos_events', v_events, 'sos_presses', v_presses, 'audit_logs', v_audit_n,
    'pairing_codes', v_codes_n, 'member_invites', v_invites, 'invite_failures', v_failures
  );
end;
$$;
revoke all on function private.purge_expired() from public, anon, authenticated;

select cron.schedule('cora-purge-retention', '27 3 * * *', $$ select private.purge_expired(); $$);

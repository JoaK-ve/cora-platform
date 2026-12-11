-- CORA — Retención: private.purge_expired() sin tabla temporal (el análisis estático de
-- `supabase db lint` no ve tablas temporales). Mismo comportamiento que 20261211200000.

create or replace function private.purge_expired()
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
  v_old uuid[];
begin
  perform set_config('cora.purge', 'on', true);

  v_old := array(
    select id from public.sos_events
    where status in ('resolved', 'cancelled')
      and coalesce(resolved_at, cancelled_at) < v_sos
  );

  delete from public.notification_attempts a
    using public.notification_outbox o
    where a.outbox_id = o.id and o.sos_event_id = any(v_old);
  delete from public.notification_outbox where sos_event_id = any(v_old);
  delete from public.sos_event_updates where sos_event_id = any(v_old);
  delete from public.sos_presses
    where sos_event_id = any(v_old)
       or (sos_event_id is null and received_at < v_sos);
  get diagnostics v_presses = row_count;
  delete from public.sos_events where id = any(v_old);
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

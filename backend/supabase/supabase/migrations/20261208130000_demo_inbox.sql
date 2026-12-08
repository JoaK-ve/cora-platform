-- CORA — Demo web: cada familiar puede leer SUS avisos simulados (bandeja dentro de la app).
-- Solo lectura, solo filas propias y solo de alertas que puede ver. Sin push ni Realtime.
grant select on public.notification_outbox, public.notification_attempts to authenticated;

create policy notification_outbox_select_own on public.notification_outbox for select to authenticated
  using (recipient_user_id = auth.uid() and private.can_view_sos(sos_event_id));

create policy notification_attempts_select_own on public.notification_attempts for select to authenticated
  using (exists (
    select 1 from public.notification_outbox o
    where o.id = outbox_id and o.recipient_user_id = auth.uid() and private.can_view_sos(o.sos_event_id)
  ));

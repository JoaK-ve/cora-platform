-- Solo lectura. El repositorio es público: nunca salen nombres, ids, correos ni posiciones.
-- Los teléfonos salen como marca + número de orden.
\set ON_ERROR_STOP on
\pset format unaligned
\pset fieldsep ' | '
\pset footer off
begin transaction read only;
set local time zone 'Europe/Madrid';
\echo == SOS: segundos desde que el servidor lo recibe (pulsado = reloj del movil de Protegido)
select row_number() over (order by e.received_at) as n,
  to_char(e.received_at, 'DD/MM HH24:MI:SS.MS') as recibido,
  e.trigger_source as origen, e.status, e.press_count as pulsaciones,
  round(extract(epoch from e.received_at - e.created_at_device)::numeric, 2) as pulsado_a_servidor,
  round(extract(epoch from e.accepted_at - e.received_at)::numeric, 1) as aceptado,
  round(extract(epoch from e.cancelled_at - e.received_at)::numeric, 1) as cancelado,
  round(extract(epoch from e.resolved_at - e.received_at)::numeric, 1) as resuelto
from public.sos_events e order by 1;
\echo == Avisos por familiar
with ev as (select id, received_at, row_number() over (order by received_at) as n from public.sos_events)
select ev.n, dense_rank() over (order by o.recipient_user_id) as familiar,
  exists (select 1 from private.platform_admins a where a.user_id = o.recipient_user_id) as propietario,
  o.reason,
  round(extract(epoch from o.created_at - ev.received_at)::numeric, 2) as en_cola,
  round(extract(epoch from o.claimed_at - ev.received_at)::numeric, 2) as recogido,
  (select string_agg(t.result::text || '@' || round(extract(epoch from t.attempted_at - ev.received_at)::numeric, 2)
     || coalesce(' ' || t.detail, ''), ', ' order by t.attempted_at)
   from public.notification_attempts t where t.outbox_id = o.id) as google,
  (select string_agg(split_part(r.device, ' ', 1) || '#' || r.k || '@'
     || round(extract(epoch from r.received_at - ev.received_at)::numeric, 2), ', ' order by r.received_at)
   from (select *, dense_rank() over (order by device) as k from public.push_receipts) r
   where r.outbox_id = o.id) as confirmado_por_movil,
  (select count(*) from public.push_tokens p where p.user_id = o.recipient_user_id) as tokens_ahora
from ev join public.notification_outbox o on o.sos_event_id = ev.id order by 1, o.created_at, 2;
\echo == Historial de cada SOS
with ev as (select id, received_at, row_number() over (order by received_at) as n from public.sos_events)
select ev.n, u.event_type, round(extract(epoch from u.created_at - ev.received_at)::numeric, 1) as segundos
from ev join public.sos_event_updates u on u.sos_event_id = ev.id order by 1, u.created_at;
\echo == Pulsaciones
select to_char(p.created_at_device, 'DD/MM HH24:MI:SS.MS') as pulsado,
  round(extract(epoch from p.received_at - p.created_at_device)::numeric, 2) as hasta_servidor, p.rate_limited
from public.sos_presses p order by p.received_at;
\echo == Avisos al telefono de Protegido y preguntas
select to_char(f.created_at, 'DD/MM HH24:MI:SS') as creado, f.kind, f.status, f.detail,
  round(extract(epoch from f.claimed_at - f.created_at)::numeric, 2) as recogido,
  round(extract(epoch from f.processed_at - f.created_at)::numeric, 2) as aceptado_google
from public.family_notices f where f.kind = 'wellbeing_ask' order by f.created_at;
select to_char(w.asked_at, 'DD/MM HH24:MI:SS') as preguntado, w.manual, w.answer,
  round(extract(epoch from w.answered_at - w.asked_at)::numeric, 1) as contestado_a_los,
  round(extract(epoch from w.missed_at - w.asked_at)::numeric, 1) as sin_contestar_a_los,
  round(extract(epoch from w.deadline_at - w.asked_at)::numeric, 0) as plazo
from public.wellbeing_prompts w order by w.asked_at;
\echo == Moviles de Protegido
select platform, app_version, to_char(paired_at, 'DD/MM HH24:MI') as vinculado, revoked_at is not null as revocado,
  (select count(*) from public.push_tokens p where p.user_id = d.user_id) as tokens
from public.devices d order by paired_at;
\echo == Reloj del movil frente al servidor (minimo y mediana de recibido - capturado, segundos)
select count(*) as muestras,
  round(min(extract(epoch from l.received_at - l.recorded_at))::numeric, 2) as minimo,
  round(percentile_cont(0.5) within group (order by extract(epoch from l.received_at - l.recorded_at))::numeric, 2) as mediana
from public.location_samples l;
rollback;

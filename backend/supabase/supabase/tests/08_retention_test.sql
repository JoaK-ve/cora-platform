-- Retención (DP-07): qué borra private.purge_expired() y qué conserva. Datos ficticios.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000008a1', 'ret-a@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000008e1', 'ret-p@ejemplo.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000008e2', 'ret-q@ejemplo.test', 'authenticated', 'authenticated');
insert into public.workspaces (id, name) values ('10000000-0000-0000-0000-000000000081', 'Familia ficticia R');
insert into public.workspace_members (id, workspace_id, user_id, role, status, display_name) values
  ('20000000-0000-0000-0000-0000000008a1', '10000000-0000-0000-0000-000000000081', '00000000-0000-0000-0000-0000000008a1', 'admin', 'active', 'Familiar A'),
  ('20000000-0000-0000-0000-0000000008e1', '10000000-0000-0000-0000-000000000081', '00000000-0000-0000-0000-0000000008e1', 'protected', 'active', 'Persona protegida'),
  ('20000000-0000-0000-0000-0000000008e2', '10000000-0000-0000-0000-000000000081', '00000000-0000-0000-0000-0000000008e2', 'protected', 'active', 'Persona protegida B');
insert into public.member_permissions (member_id, capability) values
  ('20000000-0000-0000-0000-0000000008a1', 'receive_sos');
insert into public.protected_people (id, workspace_id, member_id, display_name) values
  ('30000000-0000-0000-0000-000000000081', '10000000-0000-0000-0000-000000000081', '20000000-0000-0000-0000-0000000008e1', 'Persona protegida'),
  ('30000000-0000-0000-0000-000000000082', '10000000-0000-0000-0000-000000000081', '20000000-0000-0000-0000-0000000008e2', 'Persona protegida B');
insert into public.devices (id, workspace_id, protected_person_id, user_id, platform) values
  ('40000000-0000-0000-0000-000000000081', '10000000-0000-0000-0000-000000000081', '30000000-0000-0000-0000-000000000081', '00000000-0000-0000-0000-0000000008e1', 'android'),
  ('40000000-0000-0000-0000-000000000082', '10000000-0000-0000-0000-000000000081', '30000000-0000-0000-0000-000000000082', '00000000-0000-0000-0000-0000000008e2', 'android');

-- SOS resuelto hace 400 días (se borra), resuelto hace 10 días (se queda) y uno abierto antiguo
-- (no se borra nunca, aunque tenga más de un año).
insert into public.sos_events (id, workspace_id, protected_person_id, device_id, status, sim_location_code,
  created_at_device, received_at, escalation_first_at, escalation_admin_at,
  accepted_by, accepted_at, resolved_by, resolved_at, outcome) values
  ('50000000-0000-0000-0000-000000000081', '10000000-0000-0000-0000-000000000081', '30000000-0000-0000-0000-000000000081',
   '40000000-0000-0000-0000-000000000081', 'resolved', 'SIM-01', now() - interval '400 days', now() - interval '400 days',
   now() - interval '400 days', now() - interval '400 days', '00000000-0000-0000-0000-0000000008a1', now() - interval '400 days',
   '00000000-0000-0000-0000-0000000008a1', now() - interval '400 days', 'attended'),
  ('50000000-0000-0000-0000-000000000082', '10000000-0000-0000-0000-000000000081', '30000000-0000-0000-0000-000000000081',
   '40000000-0000-0000-0000-000000000081', 'resolved', 'SIM-01', now() - interval '10 days', now() - interval '10 days',
   now() - interval '10 days', now() - interval '10 days', '00000000-0000-0000-0000-0000000008a1', now() - interval '10 days',
   '00000000-0000-0000-0000-0000000008a1', now() - interval '10 days', 'attended');
insert into public.sos_events (id, workspace_id, protected_person_id, device_id, sim_location_code,
  created_at_device, received_at, escalation_first_at, escalation_admin_at) values
  ('50000000-0000-0000-0000-000000000083', '10000000-0000-0000-0000-000000000081', '30000000-0000-0000-0000-000000000082',
   '40000000-0000-0000-0000-000000000082', 'SIM-02', now() - interval '500 days', now() - interval '500 days',
   now() - interval '500 days', now() - interval '500 days');

insert into public.sos_presses (workspace_id, device_id, sos_event_id, idempotency_key, created_at_device, received_at) values
  ('10000000-0000-0000-0000-000000000081', '40000000-0000-0000-0000-000000000081', '50000000-0000-0000-0000-000000000081', gen_random_uuid(), now() - interval '400 days', now() - interval '400 days'),
  ('10000000-0000-0000-0000-000000000081', '40000000-0000-0000-0000-000000000081', '50000000-0000-0000-0000-000000000082', gen_random_uuid(), now() - interval '10 days', now() - interval '10 days');
insert into public.sos_event_updates (workspace_id, sos_event_id, event_type)
  select '10000000-0000-0000-0000-000000000081', id, (enum_range(null::public.sos_update_type))[1]
  from public.sos_events where workspace_id = '10000000-0000-0000-0000-000000000081';
insert into public.notification_attempts (outbox_id, result)
  select id, 'simulated_accepted' from public.notification_outbox
  where workspace_id = '10000000-0000-0000-0000-000000000081';
insert into public.audit_logs (workspace_id, action, resource_type, created_at) values
  ('10000000-0000-0000-0000-000000000081', 'prueba.antigua', 'test', now() - interval '400 days'),
  ('10000000-0000-0000-0000-000000000081', 'prueba.reciente', 'test', now() - interval '1 day');
insert into public.member_invites (workspace_id, code_hash, created_by, created_at, expires_at) values
  ('10000000-0000-0000-0000-000000000081', '\x01', '00000000-0000-0000-0000-0000000008a1', now() - interval '60 days', now() - interval '59 days'),
  ('10000000-0000-0000-0000-000000000081', '\x02', '00000000-0000-0000-0000-0000000008a1', now(), now() + interval '1 day');
insert into private.member_invite_failures (user_id, created_at) values
  ('00000000-0000-0000-0000-0000000008a1', now() - interval '2 days'),
  ('00000000-0000-0000-0000-0000000008a1', now());

select ok((select count(*) from public.notification_outbox where sos_event_id = '50000000-0000-0000-0000-000000000081') > 0,
  'el SOS antiguo tiene avisos (los creó el disparador)');
select throws_ok($$ delete from public.audit_logs where action = 'prueba.antigua' $$, '42501', 'append_only',
  'fuera de la retención, la auditoría sigue sin poder borrarse');

select lives_ok($$ select private.purge_expired() $$, 'la retención se ejecuta');

select is((select count(*)::int from public.sos_events where id = '50000000-0000-0000-0000-000000000081'), 0, 'SOS cerrado hace más de 365 días: borrado');
select is((select count(*)::int from public.notification_outbox where sos_event_id = '50000000-0000-0000-0000-000000000081'), 0, '… con sus avisos');
select is((select count(*)::int from public.sos_event_updates where sos_event_id = '50000000-0000-0000-0000-000000000081'), 0, '… y su historial');
select is((select count(*)::int from public.sos_events where id = '50000000-0000-0000-0000-000000000082'), 1, 'SOS cerrado hace 10 días: se conserva');
select is((select count(*)::int from public.sos_events where id = '50000000-0000-0000-0000-000000000083'), 1, 'SOS abierto: nunca se borra');
select is((select count(*)::int from public.audit_logs where workspace_id = '10000000-0000-0000-0000-000000000081'), 1, 'auditoría: solo queda la reciente');
select is((select count(*)::int from public.member_invites where workspace_id = '10000000-0000-0000-0000-000000000081'), 1, 'invitación caducada hace más de 30 días: borrada; la vigente, no');
select is((select count(*)::int from private.member_invite_failures where user_id = '00000000-0000-0000-0000-0000000008a1'), 1, 'intentos fallidos de más de 1 día: borrados');
select is(current_setting('cora.purge', true), 'off', 'la marca de borrado no queda activa');

select * from finish();
rollback;

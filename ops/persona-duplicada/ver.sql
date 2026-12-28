-- Solo lectura. El repositorio es público: nunca salen nombres, ids ni detalles, solo sí/no y recuentos.
\set ON_ERROR_STOP on
\pset format unaligned
\pset fieldsep ' | '
\pset footer off
begin transaction read only;
select dense_rank() over (order by w.created_at) as familia,
  row_number() over (partition by w.id order by p.created_at) as orden_de_alta,
  translate(lower(trim(p.display_name)), 'áàä', 'aaa') = 'mama' as se_llama_mama,
  to_char(p.created_at at time zone 'Europe/Madrid', 'DD/MM HH24:MI') as alta,
  (select count(*) from public.devices d where d.protected_person_id = p.id) as moviles,
  (select count(*) from public.devices d where d.protected_person_id = p.id and d.revoked_at is null) as moviles_activos,
  exists (select 1 from public.location_samples l where l.protected_person_id = p.id) as ubicaciones,
  exists (select 1 from public.sos_events s where s.protected_person_id = p.id) as sos,
  exists (select 1 from public.safe_zones z where z.protected_person_id = p.id)
    or exists (select 1 from public.medications m where m.protected_person_id = p.id)
    or exists (select 1 from public.wellbeing_prompts b where b.protected_person_id = p.id) as cuidado_en_uso,
  (select count(*) from public.pairing_codes c where c.protected_person_id = p.id) as codigos,
  (select count(*) from public.pairing_codes c where c.protected_person_id = p.id
     and c.used_at is null and c.invalidated_at is null and c.expires_at > now()) as codigos_vivos
from public.protected_people p join public.workspaces w on w.id = p.workspace_id
order by 1, 2;
rollback;

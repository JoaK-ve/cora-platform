-- Copia de la persona que se retira y de sus ajustes. Solo se guarda cifrada.
with p as (
  select * from public.protected_people
  where translate(lower(trim(display_name)), 'áàä', 'aaa') = 'mama'
)
select jsonb_build_object(
  'persona', (select jsonb_agg(to_jsonb(p)) from p),
  'person_status', (select jsonb_agg(to_jsonb(t)) from private.person_status t join p on p.id = t.protected_person_id),
  'person_notice_settings', (select jsonb_agg(to_jsonb(t)) from public.person_notice_settings t join p on p.id = t.protected_person_id),
  'wellbeing_settings', (select jsonb_agg(to_jsonb(t)) from public.wellbeing_settings t join p on p.id = t.protected_person_id),
  'medication_clocks', (select jsonb_agg(to_jsonb(t)) from public.medication_clocks t join p on p.id = t.protected_person_id),
  'pairing_codes', (select jsonb_agg(to_jsonb(t)) from public.pairing_codes t join p on p.id = t.protected_person_id),
  'avatars', (select jsonb_agg(to_jsonb(t)) from public.avatars t join p on p.id = t.protected_person_id)
);

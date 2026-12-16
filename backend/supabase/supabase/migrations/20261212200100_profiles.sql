-- CORA 0.5.0 — Perfil de cada persona (aprobado por el propietario el 2026-12-12, «go con foto»).
--
-- Cada familiar tiene nombre visible, parentesco, teléfono opcional y foto opcional, y cambia lo
-- suyo (el administrador puede cambiar el de cualquiera). La persona protegida tiene nombre,
-- teléfono (botón «Llamar» en las alertas) y foto, que cambia quien gestiona la familia. Todo
-- cambio queda en la auditoría.
--
-- La foto se guarda en la base de datos (JPEG ~50 KB en base64), no en un almacén aparte: así la
-- protegen las mismas reglas por familia (RLS) que el resto y solo se escribe vía funciones.

alter table public.workspace_members
  add column relation text check (char_length(relation) between 1 and 30),
  add column phone text check (phone ~ '^\+?[0-9][0-9 ]{5,19}$');

-- La persona protegida no es una cuenta (su teléfono usa una cuenta técnica): su perfil está en
-- protected_people y lo cambia el administrador.
alter table public.protected_people
  add column phone text check (phone ~ '^\+?[0-9][0-9 ]{5,19}$');

-- Una foto por familiar (member_id) o por persona protegida (protected_person_id).
create table public.avatars (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  member_id uuid unique references public.workspace_members (id) on delete cascade,
  protected_person_id uuid unique references public.protected_people (id) on delete cascade,
  -- JPEG en base64 (empieza por «/9j/»), como mucho ~100 KB.
  image_b64 text not null check (image_b64 ~ '^/9j/' and char_length(image_b64) <= 140000),
  updated_by uuid references auth.users (id),
  updated_at timestamptz not null default now(),
  check ((member_id is null) <> (protected_person_id is null))
);
create index on public.avatars (workspace_id);
alter table public.avatars enable row level security;
revoke all on public.avatars from public, anon, authenticated;
grant select on public.avatars to authenticated;
create policy avatars_select on public.avatars for select to authenticated
  using (private.active_member_id(workspace_id) is not null or private.is_workspace_device(workspace_id));

-- ¿Puede quien llama cambiar el perfil de ese miembro? El propio miembro activo o un administrador.
create function private.can_edit_member(p_member_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.id = p_member_id and m.status = 'active'
      and (m.user_id = auth.uid() and m.role <> 'protected' or private.is_admin(m.workspace_id))
  );
$$;

create function public.update_member_profile(
  p_member_id uuid,
  p_display_name text,
  p_relation text,
  p_phone text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ws uuid;
  v_name text := trim(coalesce(p_display_name, ''));
  v_relation text := nullif(trim(coalesce(p_relation, '')), '');
  v_phone text := nullif(regexp_replace(trim(coalesce(p_phone, '')), '[\s().-]+', ' ', 'g'), '');
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not private.can_edit_member(p_member_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(v_name) not between 1 and 60
     or (v_relation is not null and char_length(v_relation) > 30)
     or (v_phone is not null and v_phone !~ '^\+?[0-9][0-9 ]{5,19}$') then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  update public.workspace_members
  set display_name = v_name, relation = v_relation, phone = v_phone
  where id = p_member_id
  returning workspace_id into v_ws;
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_ws, v_uid, 'member.profile_updated', 'workspace_member', p_member_id);
  return jsonb_build_object('member_id', p_member_id);
end;
$$;

-- Perfil de la persona protegida: solo quien gestiona la familia.
create function public.update_protected_profile(
  p_protected_person_id uuid,
  p_display_name text,
  p_phone text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ws uuid;
  v_name text := trim(coalesce(p_display_name, ''));
  v_phone text := nullif(regexp_replace(trim(coalesce(p_phone, '')), '[\s().-]+', ' ', 'g'), '');
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select workspace_id into v_ws from public.protected_people where id = p_protected_person_id;
  if v_ws is null or not private.can_manage_members(v_ws) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(v_name) not between 1 and 60
     or (v_phone is not null and v_phone !~ '^\+?[0-9][0-9 ]{5,19}$') then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  update public.protected_people set display_name = v_name, phone = v_phone
  where id = p_protected_person_id;
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_ws, v_uid, 'protected_person.profile_updated', 'protected_person', p_protected_person_id);
  return jsonb_build_object('protected_person_id', p_protected_person_id);
end;
$$;

-- Foto. p_kind = 'member' (familiar: él mismo o un administrador) o 'protected' (persona
-- protegida: quien gestiona la familia). p_image_b64 = JPEG en base64, o null para quitarla.
create function public.set_avatar(p_kind text, p_id uuid, p_image_b64 text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ws uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_kind = 'member' then
    if not private.can_edit_member(p_id) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
    select workspace_id into v_ws from public.workspace_members where id = p_id;
  elsif p_kind = 'protected' then
    select workspace_id into v_ws from public.protected_people where id = p_id;
    if v_ws is null or not private.can_manage_members(v_ws) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
  else
    raise exception 'invalid_input' using errcode = '22023';
  end if;

  if p_image_b64 is null then
    delete from public.avatars
    where (p_kind = 'member' and member_id = p_id) or (p_kind = 'protected' and protected_person_id = p_id);
    insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
    values (v_ws, v_uid, 'avatar.removed', p_kind, p_id);
    return jsonb_build_object('avatar', false);
  end if;
  if p_image_b64 !~ '^/9j/' or char_length(p_image_b64) > 140000 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  if p_kind = 'member' then
    insert into public.avatars (workspace_id, member_id, image_b64, updated_by)
    values (v_ws, p_id, p_image_b64, v_uid)
    on conflict (member_id) do update
      set image_b64 = excluded.image_b64, updated_by = excluded.updated_by, updated_at = now();
  else
    insert into public.avatars (workspace_id, protected_person_id, image_b64, updated_by)
    values (v_ws, p_id, p_image_b64, v_uid)
    on conflict (protected_person_id) do update
      set image_b64 = excluded.image_b64, updated_by = excluded.updated_by, updated_at = now();
  end if;
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_ws, v_uid, 'avatar.updated', p_kind, p_id);
  return jsonb_build_object('avatar', true);
end;
$$;

revoke all on function private.can_edit_member(uuid) from public, anon, authenticated;
revoke all on function public.update_member_profile(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.update_protected_profile(uuid, text, text) from public, anon, authenticated;
revoke all on function public.set_avatar(text, uuid, text) from public, anon, authenticated;
grant execute on function public.update_member_profile(uuid, text, text, text) to authenticated;
grant execute on function public.update_protected_profile(uuid, text, text) to authenticated;
grant execute on function public.set_avatar(text, uuid, text) to authenticated;

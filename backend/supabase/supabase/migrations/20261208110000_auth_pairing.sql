-- CORA MVP — I2: alta de familia, persona protegida, emparejamiento de CORA Protegido y revocación.
-- Aprobado por el CTO el 2026-12-08. Supabase local, datos ficticios, sin teléfonos.
--
-- Identidades:
--   * Familiar: cuenta propia con OTP por correo (Supabase Auth).
--   * CORA Protegido: cada teléfono emparejado es una cuenta técnica creada en el servidor por la
--     función `pair-device` tras validar un código de un solo uso (10 min). La persona protegida
--     actúa a través de sus dispositivos no revocados.
--   * Sin Auth anónima.

-- ---------------------------------------------------------------------------------------------
-- Privilegios por defecto: las tablas y funciones nuevas no se conceden solas a los clientes.
-- ---------------------------------------------------------------------------------------------
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

insert into private.settings (key, value, description) values
  ('pairing_code_ttl_seconds', 600, 'Caducidad del código de emparejamiento'),
  ('max_workspaces_per_user', 3, 'Familias que puede crear una misma cuenta');

-- ---------------------------------------------------------------------------------------------
-- Persona protegida sin cuenta humana propia: el nombre pasa a protected_people.
-- ---------------------------------------------------------------------------------------------
alter table public.protected_people add column display_name text;
update public.protected_people pp
set display_name = m.display_name
from public.workspace_members m
where m.id = pp.member_id;
alter table public.protected_people
  alter column display_name set not null,
  add constraint protected_people_display_name_len check (char_length(display_name) between 1 and 60),
  alter column member_id drop not null,
  add column created_by uuid references auth.users (id);

-- ---------------------------------------------------------------------------------------------
-- Códigos de emparejamiento: solo se guarda el hash. Nadie los lee desde la API.
-- ---------------------------------------------------------------------------------------------
create table public.pairing_codes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  protected_person_id uuid not null references public.protected_people (id),
  code_hash bytea not null unique,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by_device_id uuid references public.devices (id),
  invalidated_at timestamptz,
  check ((used_at is null) = (used_by_device_id is null))
);
create index on public.pairing_codes (protected_person_id);
alter table public.pairing_codes enable row level security;
revoke all on public.pairing_codes from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Funciones auxiliares
-- ---------------------------------------------------------------------------------------------
create or replace function private.is_protected_person(p_protected_person_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.devices d
    where d.protected_person_id = p_protected_person_id and d.user_id = auth.uid()
      and d.revoked_at is null
  ) or exists (
    select 1 from public.protected_people pp
    join public.workspace_members m on m.id = pp.member_id
    where pp.id = p_protected_person_id and m.user_id = auth.uid()
      and m.status = 'active' and m.role = 'protected'
  );
$$;

create function private.is_workspace_device(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.devices d
    where d.workspace_id = p_workspace_id and d.user_id = auth.uid() and d.revoked_at is null
  );
$$;

create function private.can_manage_members(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    join public.member_permissions p on p.member_id = m.id and p.capability = 'manage_members'
    where m.workspace_id = p_workspace_id and m.user_id = auth.uid()
      and m.status = 'active' and m.role = 'admin'
  );
$$;

-- Una cuenta de dispositivo (aunque esté revocado) nunca actúa como familiar.
create function private.is_device_account(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.devices d where d.user_id = p_user_id)
    or exists (select 1 from auth.users u
               where u.id = p_user_id and u.raw_app_meta_data ->> 'cora_kind' = 'device');
$$;

create function private.normalize_pairing_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g'));
$$;

create function private.pairing_code_hash(p_code text)
returns bytea
language sql
immutable
set search_path = ''
as $$
  select extensions.digest(private.normalize_pairing_code(p_code), 'sha256');
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.active_member_id(uuid) to authenticated;
grant execute on function private.is_admin(uuid) to authenticated;
grant execute on function private.can_receive_sos(uuid) to authenticated;
grant execute on function private.is_protected_person(uuid) to authenticated;
grant execute on function private.can_view_sos(uuid) to authenticated;
grant execute on function private.is_workspace_device(uuid) to authenticated;

-- El teléfono de la persona protegida ve su familia (nombres para «Familiar A está en ello»).
drop policy workspaces_select on public.workspaces;
create policy workspaces_select on public.workspaces for select to authenticated
  using (private.active_member_id(id) is not null or private.is_workspace_device(id));

drop policy workspace_members_select on public.workspace_members;
create policy workspace_members_select on public.workspace_members for select to authenticated
  using (private.active_member_id(workspace_id) is not null or private.is_workspace_device(workspace_id));

drop policy protected_people_select on public.protected_people;
create policy protected_people_select on public.protected_people for select to authenticated
  using (private.active_member_id(workspace_id) is not null or private.is_protected_person(id));

drop policy devices_select on public.devices;
create policy devices_select on public.devices for select to authenticated
  using ((user_id = auth.uid() and revoked_at is null) or private.is_admin(workspace_id));

-- ---------------------------------------------------------------------------------------------
-- Operaciones de familiares (SECURITY DEFINER)
-- ---------------------------------------------------------------------------------------------
create function public.create_workspace(p_name text, p_admin_display_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_workspace_id uuid;
  v_member_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if private.is_device_account(v_uid) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(coalesce(trim(p_name), '')) not between 1 and 80
     or char_length(coalesce(trim(p_admin_display_name), '')) not between 1 and 60 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  if (select count(*) from public.workspaces where created_by = v_uid)
     >= private.setting('max_workspaces_per_user') then
    raise exception 'limit_reached' using errcode = '54000';
  end if;

  insert into public.workspaces (name, created_by) values (trim(p_name), v_uid)
  returning id into v_workspace_id;
  insert into public.workspace_members (workspace_id, user_id, role, display_name)
  values (v_workspace_id, v_uid, 'admin', trim(p_admin_display_name))
  returning id into v_member_id;
  insert into public.member_permissions (member_id, capability, granted_by) values
    (v_member_id, 'receive_sos', v_uid),
    (v_member_id, 'manage_members', v_uid);
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_workspace_id, v_uid, 'workspace.created', 'workspace', v_workspace_id);
  return jsonb_build_object('workspace_id', v_workspace_id, 'member_id', v_member_id);
end;
$$;

create function public.create_protected_person(p_workspace_id uuid, p_display_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not private.can_manage_members(p_workspace_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(coalesce(trim(p_display_name), '')) not between 1 and 60 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  insert into public.protected_people (workspace_id, display_name, created_by)
  values (p_workspace_id, trim(p_display_name), v_uid)
  returning id into v_id;
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (p_workspace_id, v_uid, 'protected_person.created', 'protected_person', v_id);
  return jsonb_build_object('protected_person_id', v_id);
end;
$$;

-- Devuelve el código en claro una sola vez (formato XXXX-XXXX, alfabeto Crockford, ~40 bits).
-- Invalida cualquier código anterior sin usar de la misma persona protegida.
create function public.create_pairing_code(p_protected_person_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_person public.protected_people;
  v_alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  v_bytes bytea := extensions.gen_random_bytes(8);
  v_code text := '';
  v_expires timestamptz := now() + make_interval(secs => private.setting('pairing_code_ttl_seconds'));
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select * into v_person from public.protected_people where id = p_protected_person_id;
  if not found or not private.can_manage_members(v_person.workspace_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  for i in 0..7 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
  end loop;

  update public.pairing_codes set invalidated_at = now()
  where protected_person_id = v_person.id and used_at is null and invalidated_at is null;
  insert into public.pairing_codes (workspace_id, protected_person_id, code_hash, created_by, expires_at)
  values (v_person.workspace_id, v_person.id, private.pairing_code_hash(v_code), v_uid, v_expires);
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_person.workspace_id, v_uid, 'pairing_code.created', 'protected_person', v_person.id);
  return jsonb_build_object(
    'code', substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4),
    'expires_at', v_expires
  );
end;
$$;

create function public.revoke_device(p_device_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_device public.devices;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select * into v_device from public.devices where id = p_device_id for update;
  if not found or not private.can_manage_members(v_device.workspace_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_device.revoked_at is not null then
    return jsonb_build_object('device_id', v_device.id, 'result', 'already_revoked');
  end if;
  update public.devices set revoked_at = now() where id = v_device.id;
  -- Corta la sesión del teléfono: sin refresh posible y cuenta bloqueada. El acceso con un token
  -- aún vigente ya está denegado porque cada política y operación comprueba revoked_at.
  delete from auth.sessions where user_id = v_device.user_id;
  update auth.users set banned_until = 'infinity' where id = v_device.user_id;
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_device.workspace_id, v_uid, 'device.revoked', 'device', v_device.id);
  return jsonb_build_object('device_id', v_device.id, 'result', 'revoked');
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Operaciones solo para el servidor (service_role, desde la función `pair-device`)
-- ---------------------------------------------------------------------------------------------
create function public.check_pairing_code(p_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.pairing_codes
    where code_hash = private.pairing_code_hash(p_code)
      and used_at is null and invalidated_at is null and expires_at > now()
  );
$$;

create function public.redeem_pairing_code(
  p_code text,
  p_user_id uuid,
  p_platform text,
  p_label text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code public.pairing_codes;
  v_device_id uuid;
begin
  if p_platform not in ('android', 'web') or char_length(coalesce(p_label, '')) > 60 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  select * into v_code from public.pairing_codes
  where code_hash = private.pairing_code_hash(p_code)
  for update;
  -- Un único error para inexistente, usado, invalidado o caducado: no revela cuál.
  if not found or v_code.used_at is not null or v_code.invalidated_at is not null
     or v_code.expires_at <= now() then
    raise exception 'invalid_code' using errcode = 'P0002';
  end if;
  -- Solo una cuenta técnica nueva: nunca una cuenta de familiar ni de otro dispositivo.
  if not exists (select 1 from auth.users u
                 where u.id = p_user_id and u.raw_app_meta_data ->> 'cora_kind' = 'device')
     or exists (select 1 from public.devices where user_id = p_user_id)
     or exists (select 1 from public.workspace_members where user_id = p_user_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  insert into public.devices (workspace_id, protected_person_id, user_id, platform, label)
  values (v_code.workspace_id, v_code.protected_person_id, p_user_id, p_platform, nullif(trim(p_label), ''))
  returning id into v_device_id;
  update public.pairing_codes set used_at = now(), used_by_device_id = v_device_id where id = v_code.id;
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_code.workspace_id, p_user_id, 'device.paired', 'device', v_device_id);
  return jsonb_build_object(
    'device_id', v_device_id,
    'workspace_id', v_code.workspace_id,
    'protected_person_id', v_code.protected_person_id
  );
end;
$$;

revoke all on function public.create_workspace(text, text) from public, anon, authenticated;
revoke all on function public.create_protected_person(uuid, text) from public, anon, authenticated;
revoke all on function public.create_pairing_code(uuid) from public, anon, authenticated;
revoke all on function public.revoke_device(uuid) from public, anon, authenticated;
revoke all on function public.check_pairing_code(text) from public, anon, authenticated;
revoke all on function public.redeem_pairing_code(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.create_workspace(text, text) to authenticated;
grant execute on function public.create_protected_person(uuid, text) to authenticated;
grant execute on function public.create_pairing_code(uuid) to authenticated;
grant execute on function public.revoke_device(uuid) to authenticated;
grant execute on function public.check_pairing_code(text) to service_role;
grant execute on function public.redeem_pairing_code(text, uuid, text, text) to service_role;

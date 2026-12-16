-- CORA 0.5.0 — DP-02: solo se crean cuentas con invitación o con código de alta
-- (aprobado por el propietario el 2026-12-12: «filtro al crear cuenta»).
--
-- Cómo funciona:
-- 1. Antes de pedir el código OTP, la app llama a reserve_signup(correo, código). Si el código es
--    una invitación vigente a una familia o un código de alta vigente, el correo queda autorizado
--    30 minutos. El código no se gasta aquí.
-- 2. Supabase Auth llama a public.hook_before_user_created antes de crear cualquier cuenta y la
--    rechaza si el correo no está autorizado (las cuentas técnicas de teléfono, creadas por la
--    función pair-device, pasan siempre). Las cuentas que ya existen no pasan por aquí.
-- 3. Después del OTP, la invitación se canjea como hasta ahora (redeem_member_invite) y el código
--    de alta se gasta al crear la familia (create_workspace). Sin código de alta solo puede crear
--    familias el propietario de la plataforma.

insert into private.settings (key, value, description) values
  ('signup_allowance_ttl_seconds', 1800, 'Minutos que un correo queda autorizado tras dar un código válido'),
  ('signup_code_ttl_seconds', 604800, 'Caducidad del código de alta de una familia nueva (7 días)'),
  ('signup_max_failures_per_email', 10, 'Códigos erróneos por correo cada 15 minutos'),
  ('signup_max_failures_global', 300, 'Códigos erróneos en total cada hora (freno contra adivinar)');

-- Propietarios de la plataforma: pueden crear familias sin código y generar códigos de alta.
create table private.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
revoke all on private.platform_admins from public, anon, authenticated;

-- El propietario es quien creó la primera familia del proyecto (en la nube, JoaK). Sin nombres ni
-- correos en el repositorio. En una base vacía no inserta nada.
insert into private.platform_admins (user_id)
select w.created_by from public.workspaces w order by w.created_at limit 1
on conflict do nothing;

create table public.signup_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash bytea not null unique,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users (id),
  check ((used_at is null) = (used_by is null))
);
alter table public.signup_codes enable row level security;
revoke all on public.signup_codes from public, anon, authenticated;

-- Correos autorizados a crear cuenta (o a crear familia con código de alta).
create table private.signup_allowances (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email)),
  kind text not null check (kind in ('invite', 'alta')),
  member_invite_id uuid references public.member_invites (id),
  signup_code_id uuid references public.signup_codes (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check ((kind = 'invite') = (member_invite_id is not null)),
  check ((kind = 'alta') = (signup_code_id is not null))
);
create index on private.signup_allowances (email, expires_at desc);
revoke all on private.signup_allowances from public, anon, authenticated;

create table private.signup_failures (
  email text not null,
  created_at timestamptz not null default now()
);
create index on private.signup_failures (created_at desc);
create index on private.signup_failures (email, created_at desc);
revoke all on private.signup_failures from public, anon, authenticated;

create function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.platform_admins a where a.user_id = auth.uid());
$$;

create function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_platform_admin();
$$;

-- Paso 1: autorizar un correo con un código. Se puede llamar sin sesión (clave pública): no crea
-- cuentas ni da acceso a datos, solo deja el correo autorizado unos minutos.
create function public.reserve_signup(p_email text, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, auth.email(), '')));
  v_hash bytea := private.pairing_code_hash(p_code);
  v_invite_id uuid;
  v_code_id uuid;
  v_kind text;
  v_expires timestamptz := now() + make_interval(secs => private.setting('signup_allowance_ttl_seconds'));
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 254
     or char_length(private.normalize_pairing_code(p_code)) <> 8 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  if (select count(*) from private.signup_failures
      where email = v_email and created_at > now() - interval '15 minutes')
       >= private.setting('signup_max_failures_per_email')
     or (select count(*) from private.signup_failures where created_at > now() - interval '1 hour')
       >= private.setting('signup_max_failures_global') then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  select i.id into v_invite_id from public.member_invites i
  where i.code_hash = v_hash and i.used_at is null and i.invalidated_at is null and i.expires_at > now();
  if v_invite_id is not null then
    v_kind := 'invite';
  else
    select c.id into v_code_id from public.signup_codes c
    where c.code_hash = v_hash and c.used_at is null and c.expires_at > now();
    if v_code_id is not null then
      v_kind := 'alta';
    end if;
  end if;

  if v_kind is null then
    -- Se devuelve (no se lanza) para que el intento fallido quede guardado.
    insert into private.signup_failures (email) values (v_email);
    return jsonb_build_object('error', 'invalid_code');
  end if;

  insert into private.signup_allowances (email, kind, member_invite_id, signup_code_id, expires_at)
  values (v_email, v_kind, v_invite_id, v_code_id, v_expires);
  return jsonb_build_object('kind', v_kind, 'expires_at', v_expires);
end;
$$;

-- Paso 2: Supabase Auth pregunta antes de crear cada cuenta.
create function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text := lower(coalesce(event -> 'user' ->> 'email', ''));
begin
  -- Cuenta técnica del teléfono de la persona protegida (la crea pair-device con service_role).
  if event -> 'user' -> 'app_metadata' ->> 'cora_kind' = 'device'
     and v_email like 'device-%@devices.cora.invalid' then
    return '{}'::jsonb;
  end if;
  if v_email <> '' and exists (
    select 1 from private.signup_allowances a
    where a.email = v_email and a.expires_at > now()
  ) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'signup_requires_code'
  ));
end;
$$;

-- Código de alta para una familia nueva: solo el propietario de la plataforma.
create function public.create_signup_code()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  v_bytes bytea := extensions.gen_random_bytes(8);
  v_code text := '';
  v_expires timestamptz := now() + make_interval(secs => private.setting('signup_code_ttl_seconds'));
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not private.is_platform_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  for i in 0..7 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
  end loop;
  insert into public.signup_codes (code_hash, created_by, expires_at)
  values (private.pairing_code_hash(v_code), v_uid, v_expires);
  return jsonb_build_object(
    'code', substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4),
    'expires_at', v_expires
  );
end;
$$;

-- Paso 3: crear una familia exige ser propietario de la plataforma o haber autorizado el correo
-- con un código de alta vigente, que se gasta aquí. Misma firma que antes (compatible con 0.4.0).
create or replace function public.create_workspace(p_name text, p_admin_display_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(coalesce(auth.email(), ''));
  v_workspace_id uuid;
  v_member_id uuid;
  v_code_id uuid;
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

  if not private.is_platform_admin() then
    select c.id into v_code_id
    from private.signup_allowances a
    join public.signup_codes c on c.id = a.signup_code_id
    where a.email = v_email and a.kind = 'alta' and a.expires_at > now()
      and c.used_at is null and c.expires_at > now()
    order by a.created_at desc
    limit 1
    for update of c;
    if v_code_id is null then
      raise exception 'signup_code_required' using errcode = '42501';
    end if;
    update public.signup_codes set used_at = now(), used_by = v_uid where id = v_code_id;
  end if;

  insert into public.workspaces (name, created_by) values (trim(p_name), v_uid)
  returning id into v_workspace_id;
  insert into public.workspace_members (workspace_id, user_id, role, display_name)
  values (v_workspace_id, v_uid, 'admin', trim(p_admin_display_name))
  returning id into v_member_id;
  insert into public.member_permissions (member_id, capability, granted_by) values
    (v_member_id, 'receive_sos', v_uid),
    (v_member_id, 'manage_members', v_uid);
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id, metadata)
  values (v_workspace_id, v_uid, 'workspace.created', 'workspace', v_workspace_id,
          jsonb_build_object('signup_code', v_code_id is not null));
  return jsonb_build_object('workspace_id', v_workspace_id, 'member_id', v_member_id);
end;
$$;

-- Limpieza: autorizaciones y fallos viejos (se usan minutos; se guardan 30 días).
create or replace function private.purge_signup()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.signup_allowances where expires_at < now() - interval '30 days';
  delete from private.signup_failures where created_at < now() - interval '30 days';
$$;
select cron.schedule('cora-purge-signup', '37 3 * * *', 'select private.purge_signup()');

revoke all on function private.is_platform_admin() from public, anon, authenticated;
revoke all on function private.purge_signup() from public, anon, authenticated;
revoke all on function public.is_platform_admin() from public, anon, authenticated;
revoke all on function public.reserve_signup(text, text) from public, anon, authenticated;
revoke all on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
revoke all on function public.create_signup_code() from public, anon, authenticated;
revoke all on function public.create_workspace(text, text) from public, anon, authenticated;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.reserve_signup(text, text) to anon, authenticated;
grant execute on function public.create_signup_code() to authenticated;
grant execute on function public.create_workspace(text, text) to authenticated;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;

-- CORA 0.3.0 — Invitar a un familiar al círculo (aprobado por el propietario el 2026-12-11).
--
-- Un administrador genera un código de un solo uso (24 h). Otra persona, con su propia cuenta
-- (OTP por correo), lo canjea y entra como familiar («caregiver») que recibe los SOS. Mismo
-- patrón que el emparejamiento: solo se guarda el hash del código; los clientes solo usan RPC.

insert into private.settings (key, value, description) values
  ('member_invite_ttl_seconds', 86400, 'Caducidad del código para invitar a un familiar'),
  ('member_invite_max_failures', 10, 'Intentos fallidos de canje por cuenta cada 15 minutos'),
  ('max_members_per_workspace', 10, 'Familiares (incluido el administrador) por familia');

create table public.member_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  code_hash bytea not null unique,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users (id),
  invalidated_at timestamptz,
  check ((used_at is null) = (used_by is null))
);
create index on public.member_invites (workspace_id);
alter table public.member_invites enable row level security;
revoke all on public.member_invites from public, anon, authenticated;

-- Intentos fallidos de canje (límite contra adivinar códigos). Se guardan aparte: audit_logs exige
-- familia y aquí todavía no la hay.
create table private.member_invite_failures (
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on private.member_invite_failures (user_id, created_at desc);
revoke all on private.member_invite_failures from public, anon, authenticated;

create function public.create_member_invite(p_workspace_id uuid)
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
  v_expires timestamptz := now() + make_interval(secs => private.setting('member_invite_ttl_seconds'));
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not private.can_manage_members(p_workspace_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  for i in 0..7 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
  end loop;
  -- Un solo código vigente por familia: el anterior deja de valer.
  update public.member_invites set invalidated_at = now()
  where workspace_id = p_workspace_id and used_at is null and invalidated_at is null;
  insert into public.member_invites (workspace_id, code_hash, created_by, expires_at)
  values (p_workspace_id, private.pairing_code_hash(v_code), v_uid, v_expires);
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (p_workspace_id, v_uid, 'member_invite.created', 'workspace', p_workspace_id);
  return jsonb_build_object(
    'code', substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4),
    'expires_at', v_expires
  );
end;
$$;

create function public.redeem_member_invite(p_code text, p_display_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_invite public.member_invites;
  v_member_id uuid;
  v_failures integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if private.is_device_account(v_uid) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(coalesce(trim(p_display_name), '')) not between 1 and 60 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  select count(*) into v_failures from private.member_invite_failures
  where user_id = v_uid and created_at > now() - interval '15 minutes';
  if v_failures >= private.setting('member_invite_max_failures') then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  select * into v_invite from public.member_invites
  where code_hash = private.pairing_code_hash(p_code)
    and used_at is null and invalidated_at is null and expires_at > now()
  for update;
  if not found then
    -- Se devuelve (no se lanza) para que el intento fallido quede guardado.
    insert into private.member_invite_failures (user_id) values (v_uid);
    return jsonb_build_object('error', 'invalid_code');
  end if;
  if exists (select 1 from public.workspace_members
             where workspace_id = v_invite.workspace_id and user_id = v_uid) then
    raise exception 'already_member' using errcode = '23505';
  end if;
  if (select count(*) from public.workspace_members
      where workspace_id = v_invite.workspace_id and status = 'active')
     >= private.setting('max_members_per_workspace') then
    raise exception 'limit_reached' using errcode = '54000';
  end if;

  update public.member_invites set used_at = now(), used_by = v_uid where id = v_invite.id;
  insert into public.workspace_members (workspace_id, user_id, role, display_name)
  values (v_invite.workspace_id, v_uid, 'caregiver', trim(p_display_name))
  returning id into v_member_id;
  insert into public.member_permissions (member_id, capability, granted_by)
  values (v_member_id, 'receive_sos', v_invite.created_by);
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_invite.workspace_id, v_uid, 'member_invite.redeemed', 'workspace_member', v_member_id);
  return jsonb_build_object('workspace_id', v_invite.workspace_id, 'member_id', v_member_id);
end;
$$;

revoke all on function public.create_member_invite(uuid) from public, anon, authenticated;
revoke all on function public.redeem_member_invite(text, text) from public, anon, authenticated;
grant execute on function public.create_member_invite(uuid) to authenticated;
grant execute on function public.redeem_member_invite(text, text) to authenticated;

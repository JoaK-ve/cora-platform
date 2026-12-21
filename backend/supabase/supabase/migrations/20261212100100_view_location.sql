-- CORA — DP-06: permiso de ubicación por familiar.
--
-- Antes, cualquier familiar activo veía la ubicación. Ahora:
--   * el administrador la ve siempre;
--   * cada familiar (cuidador) la ve solo con el permiso `view_location`, que el administrador
--     da o quita desde Círculo (set_member_location), con registro en la auditoría;
--   * los familiares que ya estaban lo conservan (nadie pierde la vista al actualizar) y los
--     invitados nuevos lo reciben al unirse; el administrador puede quitárselo.

insert into public.member_permissions (member_id, capability, granted_by)
select m.id, 'view_location', null
from public.workspace_members m
where m.role = 'caregiver' and m.status = 'active'
on conflict (member_id, capability) do nothing;

create or replace function private.can_view_location(p_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = p_workspace_id and m.user_id = auth.uid() and m.status = 'active'
      and (
        m.role = 'admin'
        or (m.role = 'caregiver' and exists (
          select 1 from public.member_permissions p
          where p.member_id = m.id and p.capability = 'view_location'
        ))
      )
  );
$$;

create function public.set_member_location(p_member_id uuid, p_allowed boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.workspace_members;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_allowed is null then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  select * into v_member from public.workspace_members where id = p_member_id;
  if not found or not private.is_admin(v_member.workspace_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_member.role <> 'caregiver' or v_member.status <> 'active' then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  if p_allowed then
    insert into public.member_permissions (member_id, capability, granted_by)
    values (p_member_id, 'view_location', auth.uid())
    on conflict (member_id, capability) do nothing;
  else
    delete from public.member_permissions
    where member_id = p_member_id and capability = 'view_location';
  end if;
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_member.workspace_id, auth.uid(),
          case when p_allowed then 'member.location_granted' else 'member.location_revoked' end,
          'workspace_member', p_member_id);
  return jsonb_build_object('member_id', p_member_id, 'view_location', p_allowed);
end;
$$;
revoke all on function public.set_member_location(uuid, boolean) from public, anon, authenticated;
grant execute on function public.set_member_location(uuid, boolean) to authenticated;

-- Los invitados nuevos reciben los avisos SOS y la ubicación.
create or replace function public.redeem_member_invite(p_code text, p_display_name text)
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
  values (v_member_id, 'receive_sos', v_invite.created_by),
         (v_member_id, 'view_location', v_invite.created_by);
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_invite.workspace_id, v_uid, 'member_invite.redeemed', 'workspace_member', v_member_id);
  return jsonb_build_object('workspace_id', v_invite.workspace_id, 'member_id', v_member_id);
end;
$$;

revoke all on function public.redeem_member_invite(text, text) from public, anon, authenticated;
grant execute on function public.redeem_member_invite(text, text) to authenticated;

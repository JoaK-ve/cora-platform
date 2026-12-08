-- CORA — Corrección I2: bloqueo de la cuenta del teléfono al revocar un dispositivo.
--
-- `revoke_device` guardaba `auth.users.banned_until = 'infinity'`. GoTrue (Go) no puede leer
-- 'infinity' como fecha y la administración de usuarios (GET /auth/v1/admin/users) fallaba con 500.
-- Se usa una fecha finita lejana (100 años, el mismo «para siempre» que GoTrue usa con
-- ban_duration = 876000h). La revocación no cambia: revoked_at, sesiones borradas y cuenta bloqueada.

create or replace function public.revoke_device(p_device_id uuid)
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
  update auth.users set banned_until = now() + interval '100 years' where id = v_device.user_id;
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_device.workspace_id, v_uid, 'device.revoked', 'device', v_device.id);
  return jsonb_build_object('device_id', v_device.id, 'result', 'revoked');
end;
$$;

-- Cuentas ya revocadas con el valor antiguo.
update auth.users set banned_until = now() + interval '100 years' where banned_until = 'infinity';

-- CORA — DP-05 (aprobada por JoaK el 11/12/2026): consentimiento de la persona protegida.
--
-- Al instalar CORA Protegido, la persona protegida lee qué se comparte y lo acepta. Se guarda en el
-- servidor con fecha y versión del texto. Puede retirarlo desde la app: desde ese momento el
-- servidor no guarda más posiciones de ese teléfono (el SOS sigue funcionando) y la familia ve en
-- Círculo que lo ha retirado. Aceptar de nuevo lo reactiva.
--
-- Compatible con los teléfonos que aún no tienen la versión con la pantalla de consentimiento:
-- solo un consentimiento RETIRADO bloquea la ubicación.

create table public.protected_consents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id),
  protected_person_id uuid not null references public.protected_people (id),
  device_id uuid not null references public.devices (id),
  text_version text not null check (text_version ~ '^v[0-9]{1,3}$'),
  accepted_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  check (withdrawn_at is null or withdrawn_at >= accepted_at)
);
create index on public.protected_consents (device_id, accepted_at desc);
create index on public.protected_consents (protected_person_id, accepted_at desc);

alter table public.protected_consents enable row level security;
revoke all on public.protected_consents from public, anon, authenticated;
grant select on public.protected_consents to authenticated;
create policy protected_consents_select on public.protected_consents for select to authenticated
  using (private.active_member_id(workspace_id) is not null
         or private.is_protected_person(protected_person_id));

-- Dispositivo del usuario actual, activo y de una persona protegida.
create function private.own_device(p_device_id uuid)
returns public.devices
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_device public.devices;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select d.* into v_device from public.devices d
  where d.id = p_device_id and d.user_id = auth.uid() and d.revoked_at is null
    and private.is_protected_person(d.protected_person_id);
  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_device;
end;
$$;
revoke all on function private.own_device(uuid) from public, anon, authenticated;

create function public.accept_consent(p_device_id uuid, p_text_version text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_device public.devices := private.own_device(p_device_id);
  v_id uuid;
begin
  if p_text_version is null or p_text_version !~ '^v[0-9]{1,3}$' then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  insert into public.protected_consents (workspace_id, protected_person_id, device_id, text_version)
  values (v_device.workspace_id, v_device.protected_person_id, v_device.id, p_text_version)
  returning id into v_id;
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id, metadata)
  values (v_device.workspace_id, auth.uid(), 'consent.accepted', 'protected_person',
          v_device.protected_person_id, jsonb_build_object('text_version', p_text_version));
  return jsonb_build_object('consent_id', v_id, 'text_version', p_text_version);
end;
$$;

create function public.withdraw_consent(p_device_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_device public.devices := private.own_device(p_device_id);
  v_n integer;
begin
  update public.protected_consents set withdrawn_at = now()
  where device_id = v_device.id and withdrawn_at is null;
  get diagnostics v_n = row_count;
  if v_n = 0 then
    -- Sin consentimiento previo registrado (teléfono de una versión anterior): se deja constancia.
    insert into public.protected_consents (workspace_id, protected_person_id, device_id,
                                           text_version, accepted_at, withdrawn_at)
    values (v_device.workspace_id, v_device.protected_person_id, v_device.id, 'v0', now(), now());
  end if;
  insert into public.audit_logs (workspace_id, actor_user_id, action, resource_type, resource_id)
  values (v_device.workspace_id, auth.uid(), 'consent.withdrawn', 'protected_person',
          v_device.protected_person_id);
  return jsonb_build_object('withdrawn', true);
end;
$$;

revoke all on function public.accept_consent(uuid, text) from public, anon, authenticated;
revoke all on function public.withdraw_consent(uuid) from public, anon, authenticated;
grant execute on function public.accept_consent(uuid, text) to authenticated;
grant execute on function public.withdraw_consent(uuid) to authenticated;

-- Con el consentimiento retirado (y sin otro aceptado después) no se guardan posiciones.
create function private.consent_withdrawn(p_device_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select c.withdrawn_at is not null from public.protected_consents c
    where c.device_id = p_device_id
    order by c.accepted_at desc, c.withdrawn_at nulls first
    limit 1
  ), false);
$$;
revoke all on function private.consent_withdrawn(uuid) from public, anon, authenticated;

create function private.skip_location_without_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.consent_withdrawn(new.device_id) then
    return null;
  end if;
  return new;
end;
$$;
revoke all on function private.skip_location_without_consent() from public, anon, authenticated;

create trigger location_samples_consent before insert on public.location_samples
  for each row execute function private.skip_location_without_consent();

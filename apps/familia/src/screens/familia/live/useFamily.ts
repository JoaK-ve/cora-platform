import { useCallback } from 'react';

import type { Client } from '../../../backend/api';
import type {
  Consent,
  Device,
  Member,
  Permission,
  ProtectedPerson,
  SosEvent,
  Workspace,
} from '../../../backend/types';
import { usePolling } from '../../../backend/usePolling';

export type FamilyData = {
  workspace: Workspace | null;
  me: Member | null;
  members: Member[];
  protectedPeople: ProtectedPerson[];
  devices: Device[];
  /** Alertas recientes de la familia (la primera de cada persona es su estado actual). */
  recentSos: SosEvent[];
  /** Permisos visibles (los propios; el administrador ve los de todos). */
  permissions: Permission[];
  /** Consentimientos de las personas protegidas, del más reciente al más antiguo. */
  consents: Consent[];
};

/** El administrador ve siempre la ubicación; un familiar, solo con el permiso (DP-06). */
export function canSeeLocation(family: FamilyData, memberId = family.me?.id): boolean {
  const m = family.members.find((x) => x.id === memberId) ?? family.me;
  if (!m) return false;
  if (m.role === 'admin') return true;
  return family.permissions.some((p) => p.member_id === m.id && p.capability === 'view_location');
}

/** Familia del usuario (la primera en la que es miembro activo), con RLS. */
export function useFamily(client: Client) {
  const load = useCallback(async (): Promise<FamilyData> => {
    const uid = client.session?.userId ?? '';
    const mine = await client.select<Member>(
      'workspace_members',
      `user_id=eq.${uid}&status=eq.active&order=joined_at.asc&limit=1`,
    );
    const me = mine[0] ?? null;
    if (!me)
      return {
        workspace: null,
        me: null,
        members: [],
        protectedPeople: [],
        devices: [],
        recentSos: [],
        permissions: [],
        consents: [],
      };
    const ws = `workspace_id=eq.${me.workspace_id}`;
    const [workspaces, members, protectedPeople, devices, recentSos, consents] = await Promise.all([
      client.select<Workspace>('workspaces', `id=eq.${me.workspace_id}`),
      client.select<Member>('workspace_members', `${ws}&order=joined_at.asc`),
      client.select<ProtectedPerson>('protected_people', `${ws}&order=created_at.asc`),
      client.select<Device>('devices', `${ws}&order=paired_at.asc`),
      client.select<SosEvent>('sos_events', `${ws}&order=received_at.desc&limit=20`),
      // Tabla nueva en 0.4.0: si el servidor aún no la tiene, la app sigue funcionando.
      client
        .select<Consent>('protected_consents', `${ws}&order=accepted_at.desc&limit=50`)
        .catch(() => [] as Consent[]),
    ]);
    const ids = members.map((m) => m.id).join(',');
    const permissions = ids
      ? await client.select<Permission>('member_permissions', `member_id=in.(${ids})`)
      : [];
    return {
      workspace: workspaces[0] ?? null,
      me,
      members,
      protectedPeople,
      devices,
      recentSos,
      permissions,
      consents,
    };
  }, [client]);
  return usePolling(load, 4000);
}

import { useCallback } from 'react';

import type { Client } from '../../../backend/api';
import type { Device, Member, ProtectedPerson, SosEvent, Workspace } from '../../../backend/types';
import { usePolling } from '../../../backend/usePolling';

export type FamilyData = {
  workspace: Workspace | null;
  me: Member | null;
  members: Member[];
  protectedPeople: ProtectedPerson[];
  devices: Device[];
  /** Alertas recientes de la familia (la primera de cada persona es su estado actual). */
  recentSos: SosEvent[];
};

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
      };
    const ws = `workspace_id=eq.${me.workspace_id}`;
    const [workspaces, members, protectedPeople, devices, recentSos] = await Promise.all([
      client.select<Workspace>('workspaces', `id=eq.${me.workspace_id}`),
      client.select<Member>('workspace_members', `${ws}&order=joined_at.asc`),
      client.select<ProtectedPerson>('protected_people', `${ws}&order=created_at.asc`),
      client.select<Device>('devices', `${ws}&order=paired_at.asc`),
      client.select<SosEvent>('sos_events', `${ws}&order=received_at.desc&limit=20`),
    ]);
    return { workspace: workspaces[0] ?? null, me, members, protectedPeople, devices, recentSos };
  }, [client]);
  return usePolling(load, 4000);
}

import { useCallback } from 'react';

import { CoraAlarm } from '../../../../modules/cora-alarm';

import type { Client } from '../../../backend/api';
import type {
  AvatarMeta,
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
  /** Fotos (JPEG base64) por «m:<miembro>» o «p:<persona protegida>» (0.5.0). */
  avatars: Record<string, string>;
};

// Las fotos pesan (~30 KB): se descargan solo cuando cambian, no en cada sondeo de 4 s.
const avatarCache = new Map<string, { updatedAt: string; b64: string }>();

async function loadAvatars(client: Client, workspaceId: string): Promise<Record<string, string>> {
  const metas = await client
    .select<AvatarMeta>(
      'avatars',
      `workspace_id=eq.${workspaceId}&select=id,member_id,protected_person_id,updated_at`,
    )
    .catch(() => [] as AvatarMeta[]);
  const stale = metas.filter((m) => avatarCache.get(m.id)?.updatedAt !== m.updated_at);
  if (stale.length > 0) {
    const rows = await client.select<{ id: string; image_b64: string; updated_at: string }>(
      'avatars',
      `id=in.(${stale.map((m) => m.id).join(',')})&select=id,image_b64,updated_at`,
    );
    for (const r of rows) {
      avatarCache.set(r.id, { updatedAt: r.updated_at, b64: r.image_b64 });
      // La pantalla roja nativa enseña la foto de la persona protegida sin abrir la app.
      const pid = stale.find((m) => m.id === r.id)?.protected_person_id;
      if (pid) CoraAlarm.saveAvatar(pid, r.image_b64);
    }
  }
  const out: Record<string, string> = {};
  for (const m of metas) {
    const b64 = avatarCache.get(m.id)?.b64;
    if (!b64) continue;
    out[m.member_id ? `m:${m.member_id}` : `p:${m.protected_person_id}`] = b64;
  }
  return out;
}

/** El administrador ve siempre la ubicación; un familiar, solo con el permiso (DP-06). */
export function canSeeLocation(family: FamilyData, memberId = family.me?.id): boolean {
  const m = family.members.find((x) => x.id === memberId) ?? family.me;
  if (!m) return false;
  if (m.role === 'admin') return true;
  return family.permissions.some((p) => p.member_id === m.id && p.capability === 'view_location');
}

/**
 * Administrador con «gestionar miembros»: lo mismo que private.can_manage_members en el servidor.
 * (Un cuidador con ese permiso no puede cambiar los avisos: el servidor lo rechaza.)
 */
export function canManage(family: FamilyData): boolean {
  const m = family.me;
  if (!m || m.role !== 'admin') return false;
  return family.permissions.some((p) => p.member_id === m.id && p.capability === 'manage_members');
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
        avatars: {},
      };
    const ws = `workspace_id=eq.${me.workspace_id}`;
    const [workspaces, members, protectedPeople, devices, recentSos, consents, avatars] =
      await Promise.all([
        client.select<Workspace>('workspaces', `id=eq.${me.workspace_id}`),
        client.select<Member>('workspace_members', `${ws}&order=joined_at.asc`),
        client.select<ProtectedPerson>('protected_people', `${ws}&order=created_at.asc`),
        client.select<Device>('devices', `${ws}&order=paired_at.asc`),
        client.select<SosEvent>('sos_events', `${ws}&order=received_at.desc&limit=20`),
        // Tabla nueva en 0.4.0: si el servidor aún no la tiene, la app sigue funcionando.
        client
          .select<Consent>('protected_consents', `${ws}&order=accepted_at.desc&limit=50`)
          .catch(() => [] as Consent[]),
        loadAvatars(client, me.workspace_id),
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
      avatars,
    };
  }, [client]);
  return usePolling(load, 4000);
}

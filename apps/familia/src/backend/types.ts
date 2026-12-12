export type SosStatus = 'received' | 'accepted' | 'resolved' | 'cancelled';
export type SosOutcome = 'attended' | 'false_alarm' | 'other';
export type SimLocation = 'SIM-01' | 'SIM-02' | 'SIM-03' | 'SIM-04';

export type SosEvent = {
  id: string;
  workspace_id: string;
  protected_person_id: string;
  status: SosStatus;
  sim_location_code: SimLocation;
  press_count: number;
  received_at: string;
  accepted_by: string | null;
  accepted_at: string | null;
  resolved_at: string | null;
  outcome: SosOutcome | null;
  cancelled_at: string | null;
  escalation_first_at: string;
  escalation_admin_at: string;
};

export type SosUpdate = {
  id: string;
  sos_event_id: string;
  actor_user_id: string | null;
  event_type:
    | 'created'
    | 'repeated_press'
    | 'rate_limited'
    | 'accepted'
    | 'resolved'
    | 'cancelled'
    | 'escalated_first'
    | 'escalated_admin'
    | 'seen';
  created_at: string;
};

export type Member = {
  id: string;
  workspace_id: string;
  user_id: string;
  role: 'admin' | 'caregiver' | 'protected';
  status: 'active' | 'revoked';
  display_name: string;
  /** Parentesco (0.5.0), p. ej. «Hija». */
  relation?: string | null;
  /** Teléfono para llamar (0.5.0). */
  phone?: string | null;
};

export type Permission = {
  member_id: string;
  capability: 'receive_sos' | 'manage_members' | 'view_location';
};

/** Consentimiento de la persona protegida (DP-05), por teléfono vinculado. */
export type Consent = {
  device_id: string;
  protected_person_id: string;
  text_version: string;
  accepted_at: string;
  withdrawn_at: string | null;
};

export type ProtectedPerson = {
  id: string;
  workspace_id: string;
  display_name: string;
  /** Teléfono para llamarla desde las alertas (0.5.0). */
  phone?: string | null;
};

/** Foto de un familiar o de una persona protegida (0.5.0), sin la imagen. */
export type AvatarMeta = {
  id: string;
  member_id: string | null;
  protected_person_id: string | null;
  updated_at: string;
};

export type Device = {
  id: string;
  protected_person_id: string;
  platform: string;
  label: string | null;
  paired_at: string;
  revoked_at: string | null;
};

export type Workspace = { id: string; name: string };

export type InboxItem = {
  id: string;
  sos_event_id: string;
  reason: 'sos_created' | 'escalation_first' | 'escalation_admin';
  status: 'pending' | 'processed';
  created_at: string;
  /** El teléfono confirmó que recibió el aviso (null = sin confirmar, no implica que no llegara). */
  delivered_at: string | null;
  notification_attempts: { result: string; attempted_at: string }[];
};

/** Plano ficticio de la demo: códigos simulados, nunca coordenadas (A-04). */
export const simPlaces: Record<SimLocation, string> = {
  'SIM-01': 'Casa',
  'SIM-02': 'Centro de día',
  'SIM-03': 'Farmacia',
  'SIM-04': 'Parque',
};

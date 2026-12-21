import { ApiError } from './api';
import { firstName } from '../domain/names';
import type { Member, SosEvent, SosUpdate } from './types';

export { firstName };

export function nameOf(members: Member[], userId: string | null): string {
  if (!userId) return 'Sistema';
  return members.find((m) => m.user_id === userId)?.display_name ?? 'Un familiar';
}

const outcomeLabel = { attended: 'atendida', false_alarm: 'falsa alarma', other: 'otro motivo' };

export function statusLabel(
  e: SosEvent,
  members: Member[],
): { text: string; tone: 'urgent' | 'attention' | 'ok' | 'neutral' } {
  switch (e.status) {
    case 'received':
      return { text: 'Sin confirmar', tone: 'urgent' };
    case 'accepted':
      return { text: `Lo atiende ${firstName(nameOf(members, e.accepted_by))}`, tone: 'attention' };
    case 'resolved':
      return { text: `Resuelta · ${e.outcome ? outcomeLabel[e.outcome] : ''}`, tone: 'ok' };
    case 'cancelled':
      return { text: 'Cancelada por la persona protegida', tone: 'neutral' };
  }
}

export function updateLabel(u: SosUpdate, members: Member[]): string {
  const who = nameOf(members, u.actor_user_id);
  switch (u.event_type) {
    case 'created':
      return 'SOS recibido';
    case 'repeated_press':
      return 'Ha vuelto a pulsar SOS';
    case 'rate_limited':
      return 'Pulsación registrada (límite de pulsaciones)';
    case 'seen':
      return `${who} la ha visto en CORA Familia`;
    case 'escalated_first':
      return '2 min sin respuesta: se reavisa a toda la familia';
    case 'escalated_admin':
      return '5 min sin respuesta: se avisa al administrador';
    case 'accepted':
      return `${who} la ha aceptado`;
    case 'resolved':
      return `${who} la ha marcado como resuelta`;
    case 'cancelled':
      return 'La persona protegida la ha cancelado';
  }
}

export function timeOf(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 0)
      return 'Sin conexión. Comprueba los datos móviles o el wifi; se reintentará solo.';
    if (e.code === 'invalid_code') return 'El código no es válido, ya se usó o ha caducado.';
    if (e.code === 'signup_requires_code')
      return 'Este correo aún no tiene cuenta: escribe el código que te dieron.';
    if (e.code === 'signup_code_required')
      return 'Para crear una familia nueva hace falta un código de alta.';
    if (e.code === 'already_member') return 'Ya formas parte de esta familia.';
    if (e.code === 'rate_limited') return 'Demasiados intentos. Espera unos minutos.';
    if (e.code === 'limit_reached') return 'Se ha llegado al máximo permitido.';
    if (/otp|token|expired|invalid/i.test(e.code)) return 'El código no es correcto o ha caducado.';
    if (e.code === 'forbidden') return 'No tienes permiso para esta acción.';
    if (e.code === 'invalid_transition') return 'La alerta ya cambió de estado.';
    return `Error: ${e.code}`;
  }
  return 'Error inesperado';
}

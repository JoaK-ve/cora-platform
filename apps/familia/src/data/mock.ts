/**
 * Datos simulados de demostración.
 *
 * - Sin nombres reales (A-14, C-014): «Persona protegida», «Familiar A», etc.
 * - Sin coordenadas (A-04): las posiciones son puntos de un plano ficticio normalizado (0–1),
 *   no latitud/longitud. No hay forma de convertirlas en una ubicación del mundo real.
 */
import type { LocationState } from '../domain/presence';

/** «Ahora» fijo para que la demo y las capturas sean reproducibles. */
export const DEMO_NOW = Date.UTC(2026, 11, 7, 10, 42, 0);
const ago = (minutes: number) => DEMO_NOW - minutes * 60_000;

export type MapPoint = { x: number; y: number };

export type Place = { id: string; name: string; point: MapPoint; radius: number };

export type Role = 'protected' | 'admin' | 'family';

export type Member = {
  id: string;
  name: string;
  initials: string;
  role: Role;
  roleLabel: string;
  tint: string;
  location: LocationState;
  point?: MapPoint;
  placeLabel?: string;
  batteryPct?: number;
  moving?: boolean;
};

export type AlertKind = 'sos' | 'arrival' | 'departure' | 'movement' | 'offline' | 'ok';

export type FamilyAlert = {
  id: string;
  kind: AlertKind;
  memberId: string;
  title: string;
  detail: string;
  at: number;
};

export const places: Place[] = [
  { id: 'casa', name: 'Casa', point: { x: 0.3, y: 0.5 }, radius: 0.085 },
  { id: 'centro', name: 'Centro de día', point: { x: 0.76, y: 0.36 }, radius: 0.07 },
  { id: 'farmacia', name: 'Farmacia', point: { x: 0.66, y: 0.7 }, radius: 0.05 },
];

export const members: Member[] = [
  {
    id: 'protegida',
    name: 'Persona protegida',
    initials: 'PP',
    role: 'protected',
    roleLabel: 'Persona protegida',
    tint: '#35B8A5',
    location: { kind: 'shared', updatedAt: ago(2) },
    point: { x: 0.33, y: 0.54 },
    placeLabel: 'En Casa',
    batteryPct: 68,
  },
  {
    id: 'familiar-a',
    name: 'Familiar A',
    initials: 'FA',
    role: 'admin',
    roleLabel: 'Administrador',
    tint: '#142B3A',
    location: { kind: 'shared', updatedAt: ago(0) },
    point: { x: 0.63, y: 0.73 },
    placeLabel: 'Cerca de Farmacia',
    batteryPct: 82,
    moving: true,
  },
  {
    id: 'familiar-b',
    name: 'Familiar B',
    initials: 'FB',
    role: 'family',
    roleLabel: 'Familiar',
    tint: '#C98A2E',
    location: { kind: 'shared', updatedAt: ago(34) },
    point: { x: 0.78, y: 0.4 },
    placeLabel: 'En Centro de día',
    batteryPct: 41,
  },
  {
    id: 'familiar-c',
    name: 'Familiar C',
    initials: 'FC',
    role: 'family',
    roleLabel: 'Familiar',
    tint: '#6C7A86',
    location: { kind: 'paused' },
  },
];

export const alerts: FamilyAlert[] = [
  {
    id: 'a1',
    kind: 'arrival',
    memberId: 'protegida',
    title: 'Llegada a Casa',
    detail: 'Persona protegida',
    at: ago(6),
  },
  {
    id: 'a2',
    kind: 'movement',
    memberId: 'familiar-a',
    title: 'En movimiento',
    detail: 'Familiar A',
    at: ago(11),
  },
  {
    id: 'a3',
    kind: 'departure',
    memberId: 'protegida',
    title: 'Salida de Centro de día',
    detail: 'Persona protegida',
    at: ago(38),
  },
  {
    id: 'a4',
    kind: 'ok',
    memberId: 'protegida',
    title: '«Estoy bien»',
    detail: 'Persona protegida',
    at: ago(95),
  },
  {
    id: 'a5',
    kind: 'sos',
    memberId: 'protegida',
    title: 'SOS de prueba resuelto',
    detail: 'Simulación · Familiar A lo marcó como atendido',
    at: ago(60 * 26),
  },
];

export const familyCircleName = 'Familia';

export function memberById(id: string): Member | undefined {
  return members.find((m) => m.id === id);
}

/** Avisos no leídos en la demo (los dos más recientes). */
export const unreadCount = 2;

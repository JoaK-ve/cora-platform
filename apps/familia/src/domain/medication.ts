/**
 * Alertas de medicación (0.9.0). Horas en la hora local de la persona protegida. Una toma se
 * identifica por «YYYY-MM-DD HH:MM», igual que en el servidor y en el código nativo.
 */
import { hasDay } from './wellbeing';

export type Medication = {
  id: string;
  name: string;
  dose: string;
  /** «HH:MM:SS» (así llega de la base de datos). */
  times: string[];
  days: number;
  enabled: boolean;
  paused_until: string | null;
  updated_at: string;
};

export type DoseRow = {
  medication_id: string;
  name: string;
  dose: string;
  local_date: string;
  local_time: string;
  taken_at: string | null;
  missed_at: string | null;
};

export type SlotItem = { name: string; dose: string };
/** Respuesta de `my_medications` al teléfono de la persona protegida. */
export type MedsForDevice = {
  items: { id: string; name: string; dose: string; times: string[] }[];
  pending: { slot: string; items: SlotItem[] }[];
};

export const MAX_TIMES = 6;

/** «9:00» a partir de «09:00:00» o «09:00». */
export function shortTime(t: string): string {
  return t.slice(0, 5).replace(/^0/, '');
}

/**
 * Lee las horas que escribe la familia: «9, 14:30 y 21.00» → ['09:00', '14:30', '21:00'].
 * null si algo no es una hora, no hay ninguna o hay más de seis.
 */
export function parseTimes(text: string): string[] | null {
  const parts = text
    .split(/[,;\s]+|\by\b/)
    .map((p) => p.trim())
    .filter(Boolean);
  const out = new Set<string>();
  for (const p of parts) {
    const m = /^(\d{1,2})(?:[:.](\d{2}))?h?$/.exec(p);
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2] ?? '0');
    if (h > 23 || min > 59) return null;
    out.add(`${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
  }
  if (out.size === 0 || out.size > MAX_TIMES) return null;
  return [...out].sort();
}

/** Fecha y hora locales en una zona horaria: { date: 'YYYY-MM-DD', time: 'HH:MM' }. */
export function localNow(now: Date, timeZone: string | undefined): { date: string; time: string } {
  const read = (tz: string | undefined) => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
    return {
      date: `${get('year')}-${get('month')}-${get('day')}`,
      time: `${get('hour')}:${get('minute')}`,
    };
  };
  try {
    return read(timeZone);
  } catch {
    return read(undefined);
  }
}

/** Suma días a «YYYY-MM-DD» sin depender de la zona horaria. */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = lunes … 6 = domingo. */
export function weekday(date: string): number {
  return (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
}

export function isPaused(m: Medication, today: string): boolean {
  return m.paused_until !== null && m.paused_until >= today;
}

export type DoseStatus = 'taken' | 'waiting' | 'missed' | 'upcoming';
export type TodaySlot = {
  time: string;
  names: string[];
  status: DoseStatus;
  takenAt: string | null;
};

/**
 * Las tomas de hoy por hora: las que ya apuntó el servidor y las que faltan. Una toma con varias
 * medicinas se confirma de una vez; si a alguna le falta, no cuenta como confirmada.
 */
export function todaySlots(
  meds: Medication[],
  doses: DoseRow[],
  now: { date: string; time: string },
): TodaySlot[] {
  const slots = new Map<string, { names: string[]; rows: DoseRow[] }>();
  const at = (t: string) => {
    const key = t.slice(0, 5);
    let s = slots.get(key);
    if (!s) slots.set(key, (s = { names: [], rows: [] }));
    return s;
  };
  for (const d of doses) {
    if (d.local_date !== now.date) continue;
    const s = at(d.local_time);
    s.names.push(d.name);
    s.rows.push(d);
  }
  for (const m of meds) {
    if (!m.enabled || isPaused(m, now.date) || !hasDay(m.days, weekday(now.date))) continue;
    for (const t of m.times) {
      // Solo las que faltan por llegar: una hora pasada sin apuntar no se pidió hoy.
      if (t.slice(0, 5) < now.time) continue;
      if (doses.some((d) => d.medication_id === m.id && isSlot(d, now.date, t))) continue;
      at(t).names.push(m.name);
    }
  }
  return [...slots.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, s]) => {
      const open = s.rows.filter((r) => !r.taken_at);
      const status: DoseStatus =
        s.rows.length === 0
          ? 'upcoming'
          : open.length === 0
            ? 'taken'
            : open.some((r) => r.missed_at)
              ? 'missed'
              : 'waiting';
      return {
        time,
        names: [...s.names].sort((a, b) => a.localeCompare(b)),
        status,
        takenAt: status === 'taken' ? (s.rows[0]?.taken_at ?? null) : null,
      };
    });
}

function isSlot(d: DoseRow, date: string, time: string): boolean {
  return d.local_date === date && d.local_time.slice(0, 5) === time.slice(0, 5);
}

export type MedDayMark = 'ok' | 'missed' | 'waiting' | 'none';

/** Una marca por día (de hace 6 días a hoy): ✗ si quedó alguna toma sin confirmar. */
export function medWeek(doses: DoseRow[], today: string): { date: string; mark: MedDayMark }[] {
  return [6, 5, 4, 3, 2, 1, 0].map((k) => {
    const date = addDays(today, -k);
    const rows = doses.filter((d) => d.local_date === date);
    const open = rows.filter((r) => !r.taken_at);
    const mark: MedDayMark =
      rows.length === 0
        ? 'none'
        : open.length === 0
          ? 'ok'
          : open.some((r) => r.missed_at)
            ? 'missed'
            : 'waiting';
    return { date, mark };
  });
}

/** Confirmaciones guardadas por el código nativo ({"YYYY-MM-DD HH:MM": ms}), por orden. */
export function parseAnswers(json: string): { slot: string; takenAt: string }[] {
  let o: unknown;
  try {
    o = JSON.parse(json);
  } catch {
    return [];
  }
  if (typeof o !== 'object' || o === null) return [];
  return Object.entries(o)
    .filter((e): e is [string, number] => typeof e[1] === 'number' && e[1] > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([slot, ms]) => ({ slot, takenAt: new Date(ms).toISOString() }));
}

/** El servidor no la aceptará nunca (no es falta de red ni de sesión). */
export function isFinalAnswerError(status: number): boolean {
  return status === 400 || status === 404 || status === 409 || status === 422;
}

/** Texto del botón de confirmar según cuántas medicinas tocan. */
export function takenLabel(n: number): string {
  return n > 1 ? 'Ya las tomé' : 'Ya la tomé';
}

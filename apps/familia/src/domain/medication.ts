/**
 * Alertas de medicación (0.9.0; tratamientos con fecha de fin desde 0.10.0). Horas en la hora local de la persona protegida. Una toma se
 * identifica por «YYYY-MM-DD HH:MM», igual que en el servidor y en el código nativo.
 */
import { ALL_DAYS, DAY_LONG, daysLabel, hasDay } from './wellbeing';

export type Medication = {
  id: string;
  name: string;
  dose: string;
  /** «HH:MM:SS» (así llega de la base de datos). */
  times: string[];
  days: number;
  enabled: boolean;
  paused_until: string | null;
  /** Tratamiento: primer y último día, los dos incluidos. Sin fechas = de por vida. */
  starts_on: string | null;
  ends_on: string | null;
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

/** ¿Toca este día? Igual que el servidor y la alarma del móvil. */
export function appliesOn(m: Medication, date: string): boolean {
  return (
    m.enabled &&
    !isPaused(m, date) &&
    hasDay(m.days, weekday(date)) &&
    (m.starts_on === null || date >= m.starts_on) &&
    (m.ends_on === null || date <= m.ends_on)
  );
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
    if (!appliesOn(m, now.date)) continue;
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

/** Días de `a` a `b`, los dos incluidos (del 23 al 29 = 7). */
export function daySpan(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000) + 1;
}

export type Treatment = {
  state: 'future' | 'active' | 'ended';
  /** Día en el que va (1…total). */
  day: number;
  total: number;
  starts: string;
  ends: string;
};

/** null si es de por vida. */
export function treatmentOf(m: Medication, today: string): Treatment | null {
  if (!m.starts_on || !m.ends_on) return null;
  const total = daySpan(m.starts_on, m.ends_on);
  const state = today < m.starts_on ? 'future' : today > m.ends_on ? 'ended' : 'active';
  const day = Math.min(total, Math.max(1, daySpan(m.starts_on, today)));
  return { state, day, total, starts: m.starts_on, ends: m.ends_on };
}

/** Última toma de un tratamiento; null si ninguno de sus días coincide con los elegidos. */
export function lastDose(
  days: number,
  times: string[],
  starts: string,
  ends: string,
): { date: string; time: string } | null {
  const time = [...times].sort().at(-1);
  if (!time) return null;
  for (let d = ends; d >= starts; d = addDays(d, -1))
    if (hasDay(days, weekday(d))) return { date: d, time };
  return null;
}

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

export function monthName(date: string): string {
  return MONTHS[Number(date.slice(5, 7)) - 1] ?? '';
}
const dayNum = (date: string) => Number(date.slice(8, 10));

/** «martes 29 de diciembre». */
export function longDate(date: string): string {
  return `${DAY_LONG[weekday(date)]} ${dayNum(date)} de ${monthName(date)}`;
}

/** «Hoy, 23 dic» / «Mar, 29 dic». */
export function buttonDate(date: string, today: string): string {
  const d = (DAY_LONG[weekday(date)] ?? '').slice(0, 3);
  const day = date === today ? 'Hoy' : d.charAt(0).toUpperCase() + d.slice(1);
  return `${day}, ${dayNum(date)} ${monthName(date).slice(0, 3)}`;
}

/** «martes 29» si es de esta semana; si no, «4 de enero». */
export function nearDate(date: string, today: string): string {
  const k = daySpan(today, date) - 1;
  return k >= 0 && k < 7
    ? `${DAY_LONG[weekday(date)]} ${dayNum(date)}`
    : `${dayNum(date)} de ${monthName(date)}`;
}

/** «a», «a y b», «a, b y c» («e» delante de i- o hi-). */
export function joinAnd(items: string[]): string {
  const last = items.at(-1);
  if (items.length < 2 || last === undefined) return last ?? '';
  const and = /^h?i(?![aeou])/i.test(last) ? 'e' : 'y';
  return `${items.slice(0, -1).join(', ')} ${and} ${last}`;
}

/** Días de la pauta: «todos los días», «lunes y jueves». */
export function medDays(mask: number): string {
  const label = daysLabel(mask);
  return label.includes(', ') ? joinAnd(label.split(', ')) : label;
}

/** «Sonará los lunes y jueves hasta que la apagues.» */
export function foreverText(days: number): string {
  const named = DAY_LONG.filter((_, i) => hasDay(days, i));
  const when =
    days === ALL_DAYS || days === 31 || days === 96 ? daysLabel(days) : `los ${joinAnd(named)}`;
  return `Sonará ${when} hasta que la apagues.`;
}

/** La hora como se dice: «21:00» → «Las 9 de la noche», «13:30» → «La 1 y media de la tarde». */
export function spokenTime(time: string): string {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const part =
    h === 0
      ? 'de la noche'
      : h < 6
        ? 'de la madrugada'
        : h < 12
          ? 'de la mañana'
          : h === 12
            ? 'del mediodía'
            : h < 20
              ? 'de la tarde'
              : 'de la noche';
  const min = m === 0 ? '' : m === 15 ? ' y cuarto' : m === 30 ? ' y media' : ` y ${m}`;
  return `${h12 === 1 ? 'La' : 'Las'} ${h12}${min} ${part}`;
}

/** «35 min» o «2 h» desde una hora local. */
export function sinceSlot(
  date: string,
  time: string,
  now: { date: string; time: string },
): { minutes: number; text: string } {
  const at = (d: string, t: string) => Date.parse(`${d}T${t.slice(0, 5)}:00Z`) / 60_000;
  const minutes = Math.max(0, at(now.date, now.time) - at(date, time));
  return { minutes, text: minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h` };
}

export type HomeSlot = TodaySlot & { date: string };

/**
 * Lo que enseña Inicio: las tomas de hoy y, si anoche quedó una sin confirmar (hace 12 h como
 * mucho), también esa.
 */
export function homeSlots(
  meds: Medication[],
  doses: DoseRow[],
  now: { date: string; time: string },
): HomeSlot[] {
  const yesterday = addDays(now.date, -1);
  const late = todaySlots([], doses, { date: yesterday, time: '24:00' }).filter(
    (s) => s.status === 'missed' && sinceSlot(yesterday, s.time, now).minutes <= 12 * 60,
  );
  return [
    ...late.map((s) => ({ ...s, date: yesterday })),
    ...todaySlots(meds, doses, now).map((s) => ({ ...s, date: now.date })),
  ];
}

/** Semanas (lunes a domingo) del mes de `date`; '' donde no hay día. */
export function monthGrid(date: string): string[][] {
  const first = `${date.slice(0, 7)}-01`;
  const cells: string[] = Array.from({ length: weekday(first) }, () => '');
  for (let d = first; d.slice(0, 7) === first.slice(0, 7); d = addDays(d, 1)) cells.push(d);
  while (cells.length % 7 !== 0) cells.push('');
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** Primer día del mes siguiente (n = 1) o anterior (n = -1). */
export function shiftMonth(date: string, n: 1 | -1): string {
  const first = `${date.slice(0, 7)}-01`;
  return n === 1 ? `${addDays(first, 31).slice(0, 7)}-01` : `${addDays(first, -1).slice(0, 7)}-01`;
}

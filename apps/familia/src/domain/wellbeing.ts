/**
 * «¿Estás bien?» (0.8.0): días de la semana, próxima pregunta y resumen de los últimos días.
 * Días en máscara de bits: bit 0 = lunes … bit 6 = domingo (127 = todos), igual que el servidor.
 */
export const DAY_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;
export const DAY_LONG = [
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
  'domingo',
] as const;
export const ALL_DAYS = 127;

/** 0 = lunes … 6 = domingo. */
export function weekdayIndex(d: Date): number {
  return (d.getDay() + 6) % 7;
}

export function hasDay(mask: number, i: number): boolean {
  return (mask & (1 << i)) !== 0;
}

export function toggleDay(mask: number, i: number): number {
  return mask ^ (1 << i);
}

export function daysLabel(mask: number): string {
  if (mask === ALL_DAYS) return 'todos los días';
  if (mask === 0) return 'ningún día';
  if (mask === 31) return 'de lunes a viernes';
  if (mask === 96) return 'los fines de semana';
  return DAY_LONG.filter((_, i) => hasDay(mask, i)).join(', ');
}

export type WellbeingSchedule = {
  enabled: boolean;
  local_time: string;
  days: number;
  paused_until: string | null;
};

function ymd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * Próxima pregunta en la hora local del móvil: «hoy a las 10:00», «mañana a las 10:00»,
 * «el jueves a las 10:00». null si está apagado o no hay días.
 * `askedToday`: ya se preguntó hoy (la de hoy ya no cuenta aunque la hora no haya pasado).
 */
export function nextAsk(s: WellbeingSchedule, now: Date, askedToday = false): string | null {
  if (!s.enabled || s.days === 0) return null;
  const [h, m] = s.local_time.split(':').map(Number);
  for (let k = 0; k < 8 + 60; k++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, h, m);
    if (!hasDay(s.days, weekdayIndex(d))) continue;
    if (s.paused_until && ymd(d) <= s.paused_until) continue;
    if (k === 0 && (askedToday || d.getTime() < now.getTime())) continue;
    const hhmm = s.local_time.slice(0, 5);
    if (k === 0) return `hoy a las ${hhmm}`;
    if (k === 1) return `mañana a las ${hhmm}`;
    if (k < 7) return `el ${DAY_LONG[weekdayIndex(d)]} a las ${hhmm}`;
    return `el ${d.getDate()}/${d.getMonth() + 1} a las ${hhmm}`;
  }
  return null;
}

export type PromptRow = {
  asked_at: string;
  answered_at: string | null;
  answer: 'ok' | 'help' | null;
  missed_at: string | null;
  manual?: boolean;
};

export type DayMark = 'ok' | 'help' | 'missed' | 'waiting' | 'none';

/** Una marca por día (de hace 6 días a hoy): lo mejor que pasó ese día. */
export function lastSevenDays(prompts: PromptRow[], now: Date): { day: string; mark: DayMark }[] {
  const out: { day: string; mark: DayMark }[] = [];
  for (let k = 6; k >= 0; k--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - k);
    const key = ymd(d);
    const today = prompts.filter((p) => ymd(new Date(p.asked_at)) === key);
    let mark: DayMark = 'none';
    if (today.some((p) => p.answer === 'help')) mark = 'help';
    else if (today.some((p) => p.answer === 'ok')) mark = 'ok';
    else if (today.some((p) => p.missed_at)) mark = 'missed';
    else if (today.length > 0) mark = 'waiting';
    out.push({ day: DAY_SHORT[weekdayIndex(d)] ?? '', mark });
  }
  return out;
}

function hhmm(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Resumen de hoy para la tarjeta de Inicio. null = hoy no se ha preguntado ni ha dicho nada. */
export function todaySummary(
  prompts: PromptRow[],
  now: Date,
): { tone: 'ok' | 'attention' | 'urgent'; text: string } | null {
  const key = ymd(now);
  const today = prompts
    .filter((p) => ymd(new Date(p.asked_at)) === key)
    .sort((a, b) => b.asked_at.localeCompare(a.asked_at));
  const p = today[0];
  if (!p) return null;
  if (p.answer === 'help')
    return {
      tone: 'urgent',
      text: `Dijo «Necesito ayuda» a las ${hhmm(p.answered_at ?? p.asked_at)}`,
    };
  if (p.answer === 'ok')
    return { tone: 'ok', text: `Dijo «Estoy bien» a las ${hhmm(p.answered_at ?? p.asked_at)}` };
  if (p.missed_at)
    return { tone: 'attention', text: `No contestó al «¿Estás bien?» de las ${hhmm(p.asked_at)}` };
  return { tone: 'attention', text: `Preguntado a las ${hhmm(p.asked_at)}: esperando respuesta` };
}

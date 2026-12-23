import { describe, expect, it } from 'vitest';

import { daysLabel, lastSevenDays, nextAsk, todaySummary, toggleDay } from './wellbeing';

// Lunes 21/12/2026, 12:00 (hora local del proceso de pruebas).
const MON_NOON = new Date(2026, 11, 21, 12, 0);
const base = { enabled: true, local_time: '10:00:00', days: 127, paused_until: null };

describe('«¿Estás bien?» (0.8.0)', () => {
  it('días: etiqueta y cambio', () => {
    expect(daysLabel(127)).toBe('todos los días');
    expect(daysLabel(31)).toBe('de lunes a viernes');
    expect(daysLabel(toggleDay(0, 2))).toBe('miércoles');
    expect(toggleDay(127, 6)).toBe(63);
  });

  it('próxima pregunta', () => {
    expect(nextAsk(base, MON_NOON)).toBe('mañana a las 10:00');
    expect(nextAsk({ ...base, local_time: '18:30:00' }, MON_NOON)).toBe('hoy a las 18:30');
    expect(nextAsk({ ...base, local_time: '18:30:00' }, MON_NOON, true)).toBe('mañana a las 18:30');
    expect(nextAsk({ ...base, days: 1 << 3 }, MON_NOON)).toBe('el jueves a las 10:00');
    expect(nextAsk({ ...base, paused_until: '2026-12-22' }, MON_NOON)).toBe(
      'el miércoles a las 10:00',
    );
    expect(nextAsk({ ...base, enabled: false }, MON_NOON)).toBeNull();
    expect(nextAsk({ ...base, days: 0 }, MON_NOON)).toBeNull();
  });

  it('últimos 7 días y resumen de hoy', () => {
    const at = (d: number, h: number) => new Date(2026, 11, d, h, 0).toISOString();
    const prompts = [
      { asked_at: at(21, 10), answered_at: at(21, 10), answer: 'ok' as const, missed_at: null },
      { asked_at: at(20, 10), answered_at: null, answer: null, missed_at: at(20, 11) },
      { asked_at: at(19, 10), answered_at: at(19, 10), answer: 'help' as const, missed_at: null },
    ];
    const week = lastSevenDays(prompts, MON_NOON);
    expect(week.map((w) => w.day).join('')).toBe('MXJVSDL');
    expect(week.slice(-3).map((w) => w.mark)).toEqual(['help', 'missed', 'ok']);
    expect(todaySummary(prompts, MON_NOON)).toEqual({
      tone: 'ok',
      text: 'Dijo «Estoy bien» a las 10:00',
    });
    expect(todaySummary([], MON_NOON)).toBeNull();
  });
});

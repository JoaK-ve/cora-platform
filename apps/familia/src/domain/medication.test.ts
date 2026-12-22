import { describe, expect, it } from 'vitest';

import {
  addDays,
  isFinalAnswerError,
  localNow,
  medWeek,
  parseAnswers,
  parseTimes,
  shortTime,
  todaySlots,
  weekday,
  type DoseRow,
  type Medication,
} from './medication';

const med = (o: Partial<Medication> = {}): Medication => ({
  id: 'a',
  name: 'Tensión',
  dose: '1 pastilla',
  times: ['09:00:00', '21:00:00'],
  days: 127,
  enabled: true,
  paused_until: null,
  updated_at: '2026-12-01T00:00:00Z',
  ...o,
});
const dose = (o: Partial<DoseRow> = {}): DoseRow => ({
  medication_id: 'a',
  name: 'Tensión',
  dose: '1 pastilla',
  local_date: '2026-12-23',
  local_time: '09:00:00',
  taken_at: null,
  missed_at: null,
  ...o,
});
const now = { date: '2026-12-23', time: '09:10' };

describe('parseTimes', () => {
  it('admite las formas habituales, ordena y quita repetidas', () => {
    expect(parseTimes('21:00, 9 y 14.30')).toEqual(['09:00', '14:30', '21:00']);
    expect(parseTimes('9:00 9')).toEqual(['09:00']);
  });
  it('rechaza lo que no es una hora, nada o demasiadas', () => {
    for (const t of ['', 'nueve', '24:00', '9:60', '9:5', '1,2,3,4,5,6,7'])
      expect(parseTimes(t)).toBeNull();
  });
});

describe('fechas', () => {
  it('usa la zona horaria de la persona, no la del familiar', () => {
    const t = new Date('2026-12-23T03:30:00Z');
    expect(localNow(t, 'Europe/Madrid')).toEqual({ date: '2026-12-23', time: '04:30' });
    expect(localNow(t, 'America/Managua')).toEqual({ date: '2026-12-22', time: '21:30' });
  });
  it('medianoche es 00, no 24', () => {
    expect(localNow(new Date('2026-12-22T23:05:00Z'), 'Europe/Madrid').time).toBe('00:05');
  });
  it('días de la semana y sumas', () => {
    expect(weekday('2026-12-21')).toBe(0);
    expect(weekday('2026-12-27')).toBe(6);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(shortTime('09:00:00')).toBe('9:00');
  });
});

describe('todaySlots', () => {
  it('junta lo apuntado y lo que falta', () => {
    const s = todaySlots([med()], [dose()], now);
    expect(s.map((x) => [x.time, x.status])).toEqual([
      ['09:00', 'waiting'],
      ['21:00', 'upcoming'],
    ]);
  });
  it('una toma con varias medicinas solo está confirmada si lo están todas', () => {
    const t = '2026-12-23T08:04:00Z';
    const b = med({ id: 'b', name: 'Vitamina', times: ['09:00:00'] });
    const a = med({ times: ['09:00:00'] });
    const one = todaySlots(
      [a, b],
      [dose({ taken_at: t }), dose({ medication_id: 'b', name: 'Vitamina', missed_at: t })],
      now,
    );
    expect(one).toHaveLength(1);
    expect(one[0]).toMatchObject({ status: 'missed', names: ['Tensión', 'Vitamina'] });
    const all = todaySlots(
      [a, b],
      [dose({ taken_at: t }), dose({ medication_id: 'b', name: 'Vitamina', taken_at: t })],
      now,
    );
    expect(all[0]).toMatchObject({ status: 'taken', takenAt: t });
  });
  it('no enseña horas pasadas sin apuntar, ni pausadas, apagadas o de otro día', () => {
    expect(todaySlots([med({ times: ['08:00:00'] })], [], now)).toEqual([]);
    expect(todaySlots([med({ paused_until: '2026-12-23' })], [], now)).toEqual([]);
    expect(todaySlots([med({ enabled: false })], [], now)).toEqual([]);
    expect(todaySlots([med({ days: 1 })], [], now)).toEqual([]); // miércoles
  });
});

describe('medWeek', () => {
  it('marca cada día', () => {
    const t = '2026-12-22T08:00:00Z';
    const w = medWeek(
      [
        dose(),
        dose({ local_date: '2026-12-22', taken_at: t }),
        dose({ local_date: '2026-12-21', missed_at: t }),
        // Confirmada tarde: cuenta como tomada.
        dose({ local_date: '2026-12-20', missed_at: t, taken_at: t }),
      ],
      now.date,
    );
    expect(w.map((d) => d.mark)).toEqual(['none', 'none', 'none', 'ok', 'missed', 'ok', 'waiting']);
  });
});

describe('confirmaciones del móvil', () => {
  it('las lee por orden e ignora lo que no entiende', () => {
    expect(parseAnswers('{"2026-12-23 09:00":1000,"2026-12-22 21:00":2000,"x":"y"}')).toEqual([
      { slot: '2026-12-22 21:00', takenAt: '1970-01-01T00:00:02.000Z' },
      { slot: '2026-12-23 09:00', takenAt: '1970-01-01T00:00:01.000Z' },
    ]);
    expect(parseAnswers('nada')).toEqual([]);
  });
  it('sin red o sin sesión se reintenta; rechazada para siempre no', () => {
    expect([0, 401, 403, 500].map(isFinalAnswerError)).toEqual([false, false, false, false]);
    expect(isFinalAnswerError(400)).toBe(true);
  });
});

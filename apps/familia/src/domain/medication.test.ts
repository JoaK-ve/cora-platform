import { describe, expect, it } from 'vitest';

import {
  addDays,
  buttonDate,
  foreverText,
  homeSlots,
  isFinalAnswerError,
  joinAnd,
  lastDose,
  localNow,
  longDate,
  medDays,
  medWeek,
  monthGrid,
  nearDate,
  parseAnswers,
  shiftMonth,
  shortTime,
  sinceSlot,
  spokenTime,
  todaySlots,
  treatmentOf,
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
  starts_on: null,
  ends_on: null,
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

describe('tratamientos (0.10.0)', () => {
  const week = { starts_on: '2026-12-23', ends_on: '2026-12-29' };
  it('día en el que va, antes y después', () => {
    expect(treatmentOf(med(), now.date)).toBeNull();
    expect(treatmentOf(med(week), '2026-12-25')).toMatchObject({
      state: 'active',
      day: 3,
      total: 7,
    });
    expect(treatmentOf(med(week), '2026-12-22')?.state).toBe('future');
    expect(treatmentOf(med(week), '2026-12-29')?.state).toBe('active');
    expect(treatmentOf(med(week), '2026-12-30')?.state).toBe('ended');
  });
  it('fuera de sus fechas no hay tomas', () => {
    const at = (date: string) => todaySlots([med(week)], [], { date, time: '08:00' }).length;
    expect(['2026-12-22', '2026-12-23', '2026-12-29', '2026-12-30'].map(at)).toEqual([0, 2, 2, 0]);
  });
  it('última toma: el último día elegido, a la última hora', () => {
    expect(lastDose(127, ['21:00', '09:00'], '2026-12-23', '2026-12-29')).toEqual({
      date: '2026-12-29',
      time: '21:00',
    });
    expect(lastDose(1, ['09:00'], '2026-12-23', '2026-12-29')?.date).toBe('2026-12-28');
    expect(lastDose(1, ['09:00'], '2026-12-23', '2026-12-25')).toBeNull();
  });
});

describe('textos', () => {
  it('fechas', () => {
    expect(longDate('2026-12-29')).toBe('martes 29 de diciembre');
    expect(buttonDate('2026-12-23', now.date)).toBe('Hoy, 23 dic');
    expect(buttonDate('2026-12-29', now.date)).toBe('Mar, 29 dic');
    expect(nearDate('2026-12-29', now.date)).toBe('martes 29');
    expect(nearDate('2027-01-04', now.date)).toBe('4 de enero');
    expect(nearDate('2026-12-12', now.date)).toBe('12 de diciembre');
  });
  it('horas como se dicen', () => {
    expect(['21:00', '09:30', '13:15', '12:00', '00:00', '01:05', '19:00'].map(spokenTime)).toEqual(
      [
        'Las 9 de la noche',
        'Las 9 y media de la mañana',
        'La 1 y cuarto de la tarde',
        'Las 12 del mediodía',
        'Las 12 de la noche',
        'La 1 y 5 de la madrugada',
        'Las 7 de la tarde',
      ],
    );
  });
  it('listas y días', () => {
    expect(joinAnd(['Tensión', 'Vitamina D'])).toBe('Tensión y Vitamina D');
    expect(joinAnd(['A', 'B', 'Ibuprofeno'])).toBe('A, B e Ibuprofeno');
    expect(joinAnd(['Agua', 'Hierro'])).toBe('Agua y Hierro');
    expect(medDays(0b1001)).toBe('lunes y jueves');
    expect(foreverText(127)).toBe('Sonará todos los días hasta que la apagues.');
    expect(foreverText(0b1001)).toBe('Sonará los lunes y jueves hasta que la apagues.');
  });
});

describe('Inicio', () => {
  it('añade la de anoche sin confirmar, pero no una de hace más de 12 h ni confirmada', () => {
    const t = '2026-12-22T21:30:00Z';
    const y = { local_date: '2026-12-22', missed_at: t };
    const s = homeSlots(
      [med()],
      [
        dose({ ...y, local_time: '22:00:00' }),
        dose({ ...y, local_time: '20:00:00' }),
        dose({ ...y, local_time: '23:00:00', taken_at: t }),
        dose(),
      ],
      now,
    );
    expect(s.map((x) => [x.date, x.time, x.status])).toEqual([
      ['2026-12-22', '22:00', 'missed'],
      ['2026-12-23', '09:00', 'waiting'],
      ['2026-12-23', '21:00', 'upcoming'],
    ]);
  });
  it('tiempo desde la toma', () => {
    expect(sinceSlot('2026-12-23', '08:35:00', now).text).toBe('35 min');
    expect(sinceSlot('2026-12-22', '22:00', now).text).toBe('11 h');
  });
});

describe('calendario', () => {
  it('semanas de lunes a domingo y cambio de mes', () => {
    const g = monthGrid('2026-12-23');
    expect(g).toHaveLength(5);
    expect(g[0]).toEqual([
      '',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(g[4]?.slice(0, 5)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '']);
    expect([shiftMonth('2026-12-23', 1), shiftMonth('2026-03-31', -1)]).toEqual([
      '2027-01-01',
      '2026-02-01',
    ]);
  });
});

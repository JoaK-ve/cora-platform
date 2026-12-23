import { describe, expect, it } from 'vitest';

import { describeAge, isStale, placeName } from './location';

const now = Date.parse('2026-12-09T12:00:00Z');
const ago = (min: number) => new Date(now - min * 60_000).toISOString();

describe('antigüedad de la ubicación', () => {
  it('describe en minutos, horas y días', () => {
    expect(describeAge(ago(0), now)).toBe('ahora mismo');
    expect(describeAge(ago(5), now)).toBe('hace 5 min');
    expect(describeAge(ago(120), now)).toBe('hace 2 h');
    expect(describeAge(ago(60 * 48), now)).toBe('hace 2 d');
  });
  it('marca como antigua pasados 15 minutos', () => {
    expect(isStale(ago(10), now)).toBe(false);
    expect(isStale(ago(16), now)).toBe(true);
  });
});

describe('placeName', () => {
  const casa = { name: 'Casa', lat: 40, lon: -3, radius_m: 100 };
  it('dice la zona en la que está, la más cercana', () => {
    expect(placeName({ lat: 40.0005, lon: -3 }, [casa])).toBe('En casa');
    expect(placeName({ lat: 40.002, lon: -3 }, [casa])).toBeNull();
    const plaza = { name: 'Plaza', lat: 40.0005, lon: -3, radius_m: 500 };
    expect(placeName({ lat: 40.0005, lon: -3 }, [casa, plaza])).toBe('En Plaza');
  });
});

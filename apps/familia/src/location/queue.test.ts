import { describe, expect, it } from 'vitest';

import { MAX_QUEUE, enqueue, round, toRpcPoints, type Point } from './queue';

const p = (ms: number): Point => [40.1, -3.7, 12, 80, ms];

describe('cola de ubicaciones', () => {
  it('ordena, quita duplicados por instante y conserva las más recientes', () => {
    const many = Array.from({ length: MAX_QUEUE + 5 }, (_, i) => p(1000 + i));
    const q = enqueue([p(1000)], [...many, p(1000)]);
    expect(q).toHaveLength(MAX_QUEUE);
    expect(q[0]?.[4]).toBe(1005);
    expect(q.at(-1)?.[4]).toBe(1000 + MAX_QUEUE + 4);
  });

  it('convierte al formato de report_locations', () => {
    expect(toRpcPoints([p(0)])).toEqual([
      {
        lat: 40.1,
        lon: -3.7,
        accuracy_m: 12,
        battery_pct: 80,
        recorded_at: '1970-01-01T00:00:00.000Z',
      },
    ]);
  });

  it('redondea', () => {
    expect(round(40.1234567, 5)).toBe(40.12346);
  });
});

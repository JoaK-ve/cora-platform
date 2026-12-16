import { describe, expect, it } from 'vitest';

import { classifyFreshness, formatAgo, freshnessLabel } from './presence';

const NOW = Date.UTC(2026, 11, 7, 10, 0, 0);
const min = (m: number) => NOW - m * 60_000;

describe('classifyFreshness', () => {
  it('distingue reciente, última conocida y antigua por antigüedad', () => {
    expect(classifyFreshness({ kind: 'shared', updatedAt: min(2) }, NOW)).toBe('recent');
    expect(classifyFreshness({ kind: 'shared', updatedAt: min(10) }, NOW)).toBe('recent');
    expect(classifyFreshness({ kind: 'shared', updatedAt: min(11) }, NOW)).toBe('stale');
    expect(classifyFreshness({ kind: 'shared', updatedAt: min(61) }, NOW)).toBe('old');
  });

  it('nunca presenta como reciente una posición sin permiso, en pausa o desconocida', () => {
    expect(classifyFreshness({ kind: 'no-permission' }, NOW)).toBe('no-permission');
    expect(classifyFreshness({ kind: 'paused' }, NOW)).toBe('paused');
    expect(classifyFreshness({ kind: 'unknown' }, NOW)).toBe('unknown');
  });

  it('trata una marca de tiempo futura como reciente sin valores negativos', () => {
    expect(classifyFreshness({ kind: 'shared', updatedAt: NOW + 60_000 }, NOW)).toBe('recent');
    expect(formatAgo(NOW + 60_000, NOW)).toBe('ahora');
  });
});

describe('formatAgo', () => {
  it('formatea minutos, horas y días en español', () => {
    expect(formatAgo(min(0.5), NOW)).toBe('ahora');
    expect(formatAgo(min(4), NOW)).toBe('hace 4 min');
    expect(formatAgo(min(125), NOW)).toBe('hace 2 h');
    expect(formatAgo(min(60 * 24), NOW)).toBe('hace 1 día');
    expect(formatAgo(min(60 * 72), NOW)).toBe('hace 3 días');
  });
});

describe('freshnessLabel', () => {
  it('usa textos distintos para cada estado', () => {
    const labels = (['recent', 'stale', 'old', 'paused', 'no-permission', 'unknown'] as const).map(
      freshnessLabel,
    );
    expect(new Set(labels).size).toBe(labels.length);
  });
});

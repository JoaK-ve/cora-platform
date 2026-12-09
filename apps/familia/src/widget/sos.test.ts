import { describe, expect, it } from 'vitest';

import { isSosLink, SOS_URI, widgetStatus } from './sos';

describe('enlace del widget SOS', () => {
  it('reconoce solo el enlace del widget', () => {
    expect(isSosLink(SOS_URI)).toBe(true);
    expect(isSosLink('cora-protegido://sos/')).toBe(true);
    expect(isSosLink('cora-protegido://sos?w=1')).toBe(true);
    expect(isSosLink('cora-protegido://otra')).toBe(false);
    expect(isSosLink('https://example.com/sos')).toBe(false);
    expect(isSosLink('cora-protegido://sosx')).toBe(false);
    expect(isSosLink(null)).toBe(false);
  });
});

describe('estado del widget', () => {
  const now = new Date('2026-12-09T20:00:00');
  it('sin datos pide abrir la app', () => {
    expect(widgetStatus(null, now)).toBe('Abre CORA una vez');
  });
  it('muestra la ubicación', () => {
    expect(widgetStatus({ location: 'on', lastSosAt: null }, now)).toBe('Ubicación activa');
    expect(widgetStatus({ location: 'off', lastSosAt: null }, now)).toBe('Ubicación desactivada');
  });
  it('añade el último SOS', () => {
    const s = widgetStatus({ location: 'on', lastSosAt: '2026-12-09T19:05:00' }, now);
    expect(s).toMatch(/^Ubicación activa · último SOS 19:05$/);
    const old = widgetStatus({ location: 'on', lastSosAt: '2026-12-07T08:30:00' }, now);
    expect(old).toContain('último SOS 7');
  });
});

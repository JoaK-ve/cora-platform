import { describe, expect, it } from 'vitest';

import { brandOf } from './brand';

describe('brandOf', () => {
  it('reconoce las marcas de la familia y del piloto', () => {
    expect(brandOf('HONOR').id).toBe('honor');
    expect(brandOf('Xiaomi').id).toBe('xiaomi');
    expect(brandOf('redmi').id).toBe('xiaomi');
    expect(brandOf('samsung').autostart).toBe(false);
    expect(brandOf('OnePlus').id).toBe('oppo');
  });
  it('marca desconocida: guía genérica con su nombre', () => {
    const b = brandOf('nothing');
    expect(b.id).toBe('otro');
    expect(b.label).toBe('Nothing');
    expect(brandOf('').label).toBe('Android');
  });
});

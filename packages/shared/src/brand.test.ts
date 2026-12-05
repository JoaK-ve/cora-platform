import { describe, expect, it } from 'vitest';
import { brand } from './index';

describe('brand', () => {
  it('expone el nombre provisional desde un único punto de configuración', () => {
    expect(brand.platformName).toBe('CORA');
    expect(brand.firstProductName.startsWith(brand.platformName)).toBe(true);
  });

  it('no está vacío ningún campo de marca', () => {
    for (const value of Object.values(brand)) {
      expect(value.trim().length).toBeGreaterThan(0);
    }
  });
});

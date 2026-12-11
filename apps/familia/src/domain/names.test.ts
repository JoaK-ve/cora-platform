import { describe, expect, it } from 'vitest';

import { firstName } from './names';

describe('firstName', () => {
  it('se queda con el nombre de pila', () => {
    expect(firstName('Familiar Apellido Apellido')).toBe('Familiar');
    expect(firstName('  Ana ')).toBe('Ana');
  });
  it('no deja el texto vacío', () => {
    expect(firstName('')).toBe('');
  });
});

import { describe, expect, it } from 'vitest';

import { firstName, initialsOf, telUri } from './names';

describe('firstName', () => {
  it('se queda con el nombre de pila', () => {
    expect(firstName('Familiar Apellido Apellido')).toBe('Familiar');
    expect(firstName('  Ana ')).toBe('Ana');
  });
  it('no deja el texto vacío', () => {
    expect(firstName('')).toBe('');
  });
});

describe('initialsOf y telUri (0.5.0)', () => {
  it('iniciales de una o dos palabras', () => {
    expect(initialsOf('Ana María López')).toBe('AM');
    expect(initialsOf(' mamá ')).toBe('M');
    expect(initialsOf('')).toBe('?');
  });
  it('teléfono sin espacios para marcar', () => {
    expect(telUri('+34 600 11 22 33')).toBe('tel:+34600112233');
  });
});

import { describe, expect, it } from 'vitest';

import { initialRoute } from './routes';

describe('initialRoute', () => {
  it('abre el selector por defecto', () => {
    expect(initialRoute(undefined)).toEqual({ name: 'selector' });
    expect(initialRoute('?perfil=otro')).toEqual({ name: 'selector' });
  });
  it('abre cada experiencia por perfil', () => {
    expect(initialRoute('?perfil=protegido')).toEqual({ name: 'protegido' });
    expect(initialRoute('?perfil=familia')).toEqual({ name: 'familia', tab: 'mapa' });
    expect(initialRoute('?perfil=familia&tab=avisos')).toEqual({ name: 'familia', tab: 'avisos' });
    expect(initialRoute('?perfil=familia&tab=x')).toEqual({ name: 'familia', tab: 'mapa' });
  });
});

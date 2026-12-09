import { describe, expect, it } from 'vitest';

import { connectionState } from './connection';
import { ApiError, isTransientError } from './errors';
import { singleFlight } from './singleFlight';

describe('singleFlight', () => {
  it('comparte una sola ejecución entre llamadas simultáneas', async () => {
    let calls = 0;
    let release!: (v: string) => void;
    const run = singleFlight(() => {
      calls += 1;
      return new Promise<string>((r) => (release = r));
    });
    const a = run();
    const b = run();
    const c = run();
    release('token-nuevo');
    expect(await Promise.all([a, b, c])).toEqual(['token-nuevo', 'token-nuevo', 'token-nuevo']);
    expect(calls).toBe(1);
  });

  it('vuelve a ejecutar cuando la anterior terminó, también si falló', async () => {
    let calls = 0;
    const run = singleFlight(async () => {
      calls += 1;
      if (calls === 1) throw new Error('fallo');
      return calls;
    });
    await expect(run()).rejects.toThrow('fallo');
    expect(await run()).toBe(2);
    expect(calls).toBe(2);
  });
});

describe('isTransientError', () => {
  it('reintenta sin conexión, 408, 429 y 5xx', () => {
    for (const s of [0, 408, 429, 500, 502, 503])
      expect(isTransientError(new ApiError(s, 'x'))).toBe(true);
  });
  it('no reintenta rechazos definitivos ni errores ajenos', () => {
    for (const s of [400, 401, 403, 404])
      expect(isTransientError(new ApiError(s, 'x'))).toBe(false);
    expect(isTransientError(new Error('x'))).toBe(false);
  });
});

describe('connectionState', () => {
  it('muestra «comprobando» hasta la primera consulta', () => {
    expect(connectionState(false, null)).toBe('checking');
  });
  it('conectado tras una consulta correcta y sin conexión tras un fallo', () => {
    expect(connectionState(true, null)).toBe('online');
    expect(connectionState(false, new Error('x'))).toBe('offline');
    expect(connectionState(true, new Error('x'))).toBe('offline');
  });
});

/* global URL */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Metro busca primero por extensión (.ts antes que .tsx) y después por plataforma: si existe
 * `x.ts` y `x.native.tsx`, Android carga `x.ts` (la versión web). Así se coló el widget sin
 * módulo nativo en 0.2.0. Cada par web/nativo debe usar la misma extensión.
 */
function files(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

describe('pares web / nativo', () => {
  it('usan la misma extensión', () => {
    const all = new Set(files(new URL('../apps/familia/src', import.meta.url).pathname));
    const bad = [];
    for (const f of all) {
      const m = /^(.*)\.native\.(tsx?)$/.exec(f);
      if (!m) continue;
      const other = m[2] === 'ts' ? 'tsx' : 'ts';
      if (all.has(`${m[1]}.${other}`)) bad.push(f);
    }
    expect(bad).toEqual([]);
  });
});

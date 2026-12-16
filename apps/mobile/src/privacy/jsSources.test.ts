/// <reference types="node" />
/** La capa JS no transmite nada mientras A-08 esté pendiente ni lleva claves de Supabase. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const APP_ROOT = join(__dirname, '..', '..');
const DIRS = ['src', join('modules', 'cora-diagnostics', 'src')];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sources(full);
    return /\.(ts|tsx)$/.test(name) && !name.endsWith('.test.ts') ? [full] : [];
  });
}

describe('capa JS (A-08, C-012)', () => {
  const files = DIRS.flatMap((d) => sources(join(APP_ROOT, d)));

  it('no hace peticiones de red', () => {
    const network = /\bfetch\s*\(|XMLHttpRequest|WebSocket|@supabase\//;
    expect(
      files.filter((f) => network.test(readFileSync(f, 'utf8'))).map((f) => relative(APP_ROOT, f)),
    ).toEqual([]);
  });

  it('no contiene claves de Supabase', () => {
    const keys = /sb_secret_|sb_publishable_|service_role|SUPABASE_[A-Z_]*KEY/;
    expect(
      files.filter((f) => keys.test(readFileSync(f, 'utf8'))).map((f) => relative(APP_ROOT, f)),
    ).toEqual([]);
  });
});

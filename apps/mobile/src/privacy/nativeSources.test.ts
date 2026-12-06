/// <reference types="node" />
/**
 * Comprobación estática de privacidad (A-04, PT-16) sobre el código nativo.
 *
 * El código Kotlin no puede leer coordenadas reales ni datos que permitan reconstruir la
 * ubicación (altitud, velocidad, rumbo) ni escribir en el log del sistema. Única excepción:
 * los archivos `Simulated*.kt`, que contienen el conjunto fijo de coordenadas ficticias.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const NATIVE_ROOT = join(
  __dirname,
  '..',
  '..',
  'modules',
  'cora-diagnostics',
  'android',
  'src',
  'main',
);

/** Código sin comentarios, para que la documentación pueda nombrar lo prohibido. */
function code(file: string): string {
  return readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

function kotlinFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return kotlinFiles(full);
    return full.endsWith('.kt') ? [full] : [];
  });
}

const FORBIDDEN_LOCATION_ACCESS: readonly RegExp[] = [
  /\.latitude\b/,
  /\.longitude\b/,
  /\bgetLatitude\s*\(/,
  /\bgetLongitude\s*\(/,
  /\.altitude\b/,
  /\bgetAltitude\s*\(/,
  /\.speed\b/,
  /\bgetSpeed\s*\(/,
  /\.bearing\b/,
  /\bgetBearing\s*\(/,
  /\.extras\b/,
  /\bdistanceTo\s*\(/,
  /\bLocation\.convert\b/,
];

const FORBIDDEN_LOGGING: readonly RegExp[] = [
  /import\s+android\.util\.Log\b/,
  /\bLog\.[vdiwe]\s*\(/,
  /\bprintln\s*\(/,
  /\bprintStackTrace\s*\(/,
];

describe('privacidad del código nativo (A-04)', () => {
  const files = kotlinFiles(NATIVE_ROOT);

  it('encuentra el código Kotlin del módulo', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it('ningún archivo (salvo Simulated*.kt) accede a coordenadas, altitud, velocidad o rumbo', () => {
    const violations: string[] = [];
    for (const file of files) {
      if (basename(file).startsWith('Simulated')) continue;
      const source = code(file);
      for (const pattern of FORBIDDEN_LOCATION_ACCESS) {
        if (pattern.test(source)) violations.push(`${relative(NATIVE_ROOT, file)}: ${pattern}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('ningún archivo escribe en el log del sistema', () => {
    const violations: string[] = [];
    for (const file of files) {
      const source = code(file);
      for (const pattern of FORBIDDEN_LOGGING) {
        if (pattern.test(source)) violations.push(`${relative(NATIVE_ROOT, file)}: ${pattern}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it('la cola nunca borra eventos: sin @Delete ni DELETE FROM', () => {
    const violations = files.filter((file) =>
      /@Delete\b|DELETE\s+FROM|\.delete\s*\(|clearAllTables/i.test(code(file)),
    );
    expect(violations.map((f) => relative(NATIVE_ROOT, f))).toEqual([]);
  });

  it('sin cliente de red mientras A-08 esté pendiente (no hay transmisión al backend)', () => {
    const network = /HttpURLConnection|java\.net\.URL\b|okhttp3|Socket\(|supabase/i;
    const violations = files.filter((file) => network.test(code(file)));
    expect(violations.map((f) => relative(NATIVE_ROOT, f))).toEqual([]);
    const gate = readFileSync(
      join(
        NATIVE_ROOT,
        'java',
        'digital',
        'joak',
        'cora',
        'spike',
        'diagnostics',
        'sos',
        'TransmissionGate.kt',
      ),
      'utf8',
    );
    expect(gate).toMatch(/const val ENABLED = false/);
  });

  it('Room usa KSP y no kapt (kapt falla en Windows con toolchain 17; ver README)', () => {
    const gradle = readFileSync(join(NATIVE_ROOT, '..', '..', 'build.gradle'), 'utf8');
    expect(gradle).toMatch(/ksp\s+"androidx\.room:room-compiler:/);
    expect(gradle).toContain("apply plugin: 'com.google.devtools.ksp'");
    expect(gradle).not.toMatch(/\bkapt\s*[("']|kotlin-kapt/);
    expect(gradle).not.toMatch(/room\.verifyQueries|skipVerification/i);
  });

  it('el manifiesto del módulo no declara ubicación en segundo plano ni arranque al encender', () => {
    const manifest = readFileSync(join(NATIVE_ROOT, 'AndroidManifest.xml'), 'utf8');
    expect(manifest).not.toMatch(/ACCESS_BACKGROUND_LOCATION"\s*\/>/);
    expect(manifest).not.toContain('RECEIVE_BOOT_COMPLETED');
    expect(manifest).toContain('android:foregroundServiceType="location"');
    expect(manifest).toContain('android:exported="false"');
  });
});

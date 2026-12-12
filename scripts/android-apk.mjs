/* eslint-disable no-console -- script de terminal */
/* global process, console */
// CORA — Compila los APK debug de CORA Protegido y CORA Familia (misma base de código).
//
// Uso:  pnpm android:apk            (las dos apps)
//       pnpm android:apk protegido  (solo una)
// Requiere JDK 21 y el Android SDK (ANDROID_HOME). Deja los APK en apps/familia/dist-android/.
//
// Backend:
// - Nube (lo normal): CORA_SUPABASE_URL=https://<ref>.supabase.co y CORA_SUPABASE_ANON_KEY. Lo usa
//   el workflow «Nube» de GitHub Actions; los teléfonos funcionan con cualquier conexión a Internet.
// - Local (desarrollo): sin CORA_SUPABASE_URL la app llama a http://127.0.0.1:54321, extremo del
//   túnel USB `adb reverse` hacia Supabase local (ver ANDROID.md).
// Solo se incluye la clave pública (anon); nunca service_role.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { localAnonKey } from './android-comun.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(root, 'apps', 'familia');
const out = join(app, 'dist-android');
const isWin = process.platform === 'win32';
const API_URL = process.env.CORA_SUPABASE_URL || 'http://127.0.0.1:54321';
if (process.env.CORA_SUPABASE_URL && !API_URL.startsWith('https://')) {
  console.error('[CORA] CORA_SUPABASE_URL debe empezar por https://');
  process.exit(1);
}

// CORA_BUILD=release: APK optimizado (más pequeño y rápido). Desde 0.5.0 (DP-01) se firma con la
// clave propia de CORA rotando desde la clave debug de la plantilla (scripts/android-firmar.mjs):
// se instala encima de las versiones anteriores sin desinstalar.
const release = process.env.CORA_BUILD === 'release';

const pedidas = process.argv.slice(2).filter((a) => a === 'protegido' || a === 'familia');
const apps = pedidas.length > 0 ? pedidas : ['protegido', 'familia'];

function run(cmd, args, opts) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: isWin, ...opts });
  if (r.status !== 0) {
    console.error(`[CORA] Falló: ${cmd} ${args.join(' ')}`);
    process.exit(r.status ?? 1);
  }
}

if (process.env.CORA_SUPABASE_URL && !process.env.CORA_SUPABASE_ANON_KEY) {
  console.error('[CORA] Con CORA_SUPABASE_URL hace falta también CORA_SUPABASE_ANON_KEY.');
  process.exit(1);
}
const key = localAnonKey(root);
mkdirSync(out, { recursive: true });

// Compilación visible en la app («Versión 0.1.0 · a1b2c3d · 10 dic 08:15»): commit y fecha.
const commit = (process.env.GITHUB_SHA ?? '').slice(0, 7) || gitShort();
const BUILD = `${commit} · ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`;

function gitShort() {
  try {
    return execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { cwd: root }).toString().trim();
  } catch {
    return 'local';
  }
}

for (const name of apps) {
  console.log(`\n[CORA] Compilando CORA ${name === 'protegido' ? 'Protegido' : 'Familia'}…`);
  const env = {
    ...process.env,
    CORA_APP: name,
    EXPO_PUBLIC_CORA_APP: name,
    EXPO_PUBLIC_CORA_BUILD: BUILD,
    EXPO_PUBLIC_SUPABASE_URL: API_URL,
    EXPO_PUBLIC_SUPABASE_KEY: key,
    EXPO_OFFLINE: '1',
    NODE_ENV: release ? 'production' : 'development',
  };
  // Las dos apps comparten apps/familia/android: se regenera limpio para cada una.
  run('pnpm', ['exec', 'expo', 'prebuild', '--platform', 'android', '--clean', '--no-install'], {
    cwd: app,
    env,
  });
  run(
    isWin ? 'gradlew.bat' : './gradlew',
    [release ? 'assembleRelease' : 'assembleDebug', '--no-daemon'],
    {
      cwd: join(app, 'android'),
      env,
    },
  );
  const variant = release ? 'release' : 'debug';
  const apk = join(out, `CORA-${name === 'protegido' ? 'Protegido' : 'Familia'}-${variant}.apk`);
  copyFileSync(
    join(app, 'android', 'app', 'build', 'outputs', 'apk', variant, `app-${variant}.apk`),
    apk,
  );
  // Copia de la clave debug pública de la plantilla: la CI borra android/ para liberar disco y la
  // rotación de firma (DP-01) la necesita después, en el E2E.
  copyFileSync(join(app, 'android', 'app', 'debug.keystore'), join(out, 'debug.keystore'));
  // DP-01: en release, firma propia rotando desde la clave debug (sin secretos, se queda la debug).
  if (release) run('node', [join(root, 'scripts', 'android-firmar.mjs'), apk], { env });
  console.log(`[CORA] Listo: ${apk}`);
}

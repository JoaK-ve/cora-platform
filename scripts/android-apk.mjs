/* eslint-disable no-console -- script de terminal */
/* global process, console */
// CORA — Compila los APK debug de CORA Protegido y CORA Familia (misma base de código).
//
// Uso:  pnpm android:apk            (las dos apps)
//       pnpm android:apk protegido  (solo una)
// Requiere JDK 21 y el Android SDK (ANDROID_HOME). Deja los APK en apps/familia/dist-android/.
//
// Backend: la app llama a http://127.0.0.1:54321, que en el teléfono es el extremo del túnel USB
// `adb reverse` hacia Supabase local en el portátil (ver ANDROID.md). Solo se incluye la clave
// pública (anon) de Supabase local; nunca service_role.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { localAnonKey } from './android-comun.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(root, 'apps', 'familia');
const out = join(app, 'dist-android');
const isWin = process.platform === 'win32';
const API_URL = 'http://127.0.0.1:54321';

const pedidas = process.argv.slice(2).filter((a) => a === 'protegido' || a === 'familia');
const apps = pedidas.length > 0 ? pedidas : ['protegido', 'familia'];

function run(cmd, args, opts) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: isWin, ...opts });
  if (r.status !== 0) {
    console.error(`[CORA] Falló: ${cmd} ${args.join(' ')}`);
    process.exit(r.status ?? 1);
  }
}

const key = localAnonKey(root);
mkdirSync(out, { recursive: true });

for (const name of apps) {
  console.log(`\n[CORA] Compilando CORA ${name === 'protegido' ? 'Protegido' : 'Familia'}…`);
  const env = {
    ...process.env,
    CORA_APP: name,
    EXPO_PUBLIC_CORA_APP: name,
    EXPO_PUBLIC_SUPABASE_URL: API_URL,
    EXPO_PUBLIC_SUPABASE_KEY: key,
    EXPO_OFFLINE: '1',
    NODE_ENV: 'development',
  };
  // Las dos apps comparten apps/familia/android: se regenera limpio para cada una.
  run('pnpm', ['exec', 'expo', 'prebuild', '--platform', 'android', '--clean', '--no-install'], {
    cwd: app,
    env,
  });
  run(isWin ? 'gradlew.bat' : './gradlew', ['assembleDebug', '--no-daemon'], {
    cwd: join(app, 'android'),
    env,
  });
  const apk = join(out, `CORA-${name === 'protegido' ? 'Protegido' : 'Familia'}-debug.apk`);
  copyFileSync(
    join(app, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'),
    apk,
  );
  console.log(`[CORA] Listo: ${apk}`);
}

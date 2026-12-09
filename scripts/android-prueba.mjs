/* eslint-disable no-console -- script de terminal */
/* global process, console, setInterval */
// CORA — Prueba con dos teléfonos Android: arranca Supabase local y conecta cada teléfono por USB.
//
// Uso: pnpm android:prueba <SERIE_1> [<SERIE_2>]
//      (los números de serie salen de `adb devices`; deja la ventana abierta mientras dure la
//      prueba; Ctrl+C para salir). Solo esos teléfonos reciben el túnel: cualquier otro
//      dispositivo enchufado al portátil se queda sin acceso al backend.
//
// Conexión segura: cada teléfono llega a Supabase por su cable USB con `adb reverse`
// (127.0.0.1:54321 del teléfono → 127.0.0.1:54321 del portátil). No se usa la Wi-Fi: Supabase
// publica sus puertos solo en 127.0.0.1 (red Docker cora_local, R2) y nada se expone a la red
// local ni a Internet (decisión A-10). Si un cable se suelta, el túnel se rehace solo al volver a
// conectarlo.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  devicesToTunnel,
  isDefaultLocalAnonKey,
  parseAdbDevices,
  supabaseEnv,
} from './android-comun.mjs';
import { ErrorSupabaseLocal, arrancarSupabase, asegurarPlantillasOtp } from './supabase-local.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const PORT = 'tcp:54321';

function run(cmd, args, opts = {}) {
  return spawnSync(cmd, args, { cwd: root, shell: isWin, encoding: 'utf8', ...opts });
}

function adbPath() {
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT;
  const local =
    isWin && process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Android', 'Sdk') : '';
  for (const base of [sdk, local]) {
    if (!base) continue;
    const p = join(base, 'platform-tools', isWin ? 'adb.exe' : 'adb');
    if (existsSync(p)) return p;
  }
  return 'adb';
}

const adb = adbPath();
if (run(adb, ['version']).status !== 0) {
  console.error(
    '[CORA] No encuentro adb. Instala «Android SDK Platform-Tools» o define ANDROID_HOME.',
  );
  process.exit(1);
}

const seleccionados = process.argv.slice(2).filter((a) => a.trim() !== '');
if (seleccionados.length === 0) {
  const conectadosAhora = parseAdbDevices(run(adb, ['devices']).stdout);
  console.error(
    '[CORA] Indica los números de serie de los teléfonos de la prueba:\n' +
      '         pnpm android:prueba <SERIE_PROTEGIDO> <SERIE_FAMILIA>\n' +
      `       Conectados ahora: ${conectadosAhora.length > 0 ? conectadosAhora.join(', ') : 'ninguno'}`,
  );
  process.exit(1);
}

console.log('\n[CORA] 1/3 Comprobando Docker…');
if (run('docker', ['info'], { stdio: 'ignore' }).status !== 0) {
  console.error('[CORA] Docker no responde. Abre Docker Desktop y repite: pnpm android:prueba');
  process.exit(1);
}

console.log('[CORA] 2/3 Arrancando Supabase local solo en 127.0.0.1…');
// Red cora_local + arranque + verificación de puertos (R2), antes de las plantillas OTP y de
// crear ningún túnel adb.
try {
  arrancarSupabase();
  asegurarPlantillasOtp();
} catch (e) {
  if (!(e instanceof ErrorSupabaseLocal)) throw e;
  console.error(`[CORA] ${e.message}`);
  process.exit(1);
}

const env = supabaseEnv();
if (env.ANON_KEY && !isDefaultLocalAnonKey(env.ANON_KEY)) {
  console.log(
    '[CORA] AVISO: la clave anon de este Supabase no es la de serie. Los APK entregados no podrán\n' +
      '       conectarse; recompílalos aquí con  pnpm android:apk',
  );
}

console.log(`
[CORA] 3/3 Conectando por USB solo estos teléfonos: ${seleccionados.join(', ')}
   (túnel adb reverse al puerto 54321).
   Correos con los códigos de acceso (en el portátil): ${env.MAILPIT_URL ?? 'http://127.0.0.1:54324'}
   Deja esta ventana abierta. Ctrl+C para terminar (Supabase sigue en marcha: pnpm demo:parar).
`);

const conectados = new Set();
function vigilar() {
  const r = run(adb, ['devices']);
  const ahora = new Set(devicesToTunnel(seleccionados, parseAdbDevices(r.stdout)));
  for (const serial of ahora) {
    const lista = run(adb, ['-s', serial, 'reverse', '--list']).stdout ?? '';
    if (lista.includes(`${PORT} ${PORT}`) && conectados.has(serial)) continue;
    const ok = run(adb, ['-s', serial, 'reverse', PORT, PORT]).status === 0;
    if (ok && !conectados.has(serial))
      console.log(`[CORA] Teléfono ${serial} conectado al backend.`);
    if (ok) conectados.add(serial);
    else
      console.log(`[CORA] No pude crear el túnel en ${serial}. ¿Has aceptado la depuración USB?`);
  }
  for (const serial of [...conectados]) {
    if (!ahora.has(serial)) {
      conectados.delete(serial);
      console.log(
        `[CORA] Teléfono ${serial} desconectado. Al volver a enchufarlo se reconecta solo.`,
      );
    }
  }
}
vigilar();
setInterval(vigilar, 3000);

/* eslint-disable no-console -- script de terminal */
/* global process, console, Buffer */
// CORA — DP-01: firma los APK con la clave propia de CORA, ROTANDO desde la clave «debug» de la
// plantilla (APK Signature Scheme v3, apksigner rotate). Así los teléfonos que tienen instalada una
// versión firmada con la clave debug ACTUALIZAN sin desinstalar, y a partir de ahí Android solo
// acepta actualizaciones firmadas con la clave propia (la clave debug pierde el permiso de
// «rollback»: no puede volver a publicar encima).
//
// Uso:  node scripts/android-firmar.mjs <apk> [<apk>…]   (firma cada APK en su sitio)
// Necesita: ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS (secretos de
// GitHub, nunca en el repositorio) y el Android SDK (build-tools con apksigner).
// La clave debug es la pública de la plantilla de React Native (apps/familia/android/app o la
// copia en scripts/). Sin los secretos no hace nada y lo dice (los APK quedan con la clave debug).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const apks = process.argv.slice(2);
const {
  ANDROID_KEYSTORE_BASE64: B64,
  ANDROID_KEYSTORE_PASSWORD: PASS,
  ANDROID_KEY_ALIAS: ALIAS,
} = process.env;

if (apks.length === 0) {
  console.error('[CORA] Uso: node scripts/android-firmar.mjs <apk> [<apk>…]');
  process.exit(1);
}
if (!B64 || !PASS || !ALIAS) {
  console.log(
    '[CORA] Firma propia: faltan los secretos ANDROID_KEYSTORE_*; se deja la clave debug.',
  );
  process.exit(process.env.CORA_FIRMA_OBLIGATORIA === '1' ? 1 : 0);
}

// La versión más reciente de build-tools que tenga apksigner.
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
if (!sdk) {
  console.error('[CORA] Falta ANDROID_HOME.');
  process.exit(1);
}
const bt = join(sdk, 'build-tools');
const ver = readdirSync(bt)
  .filter((d) => existsSync(join(bt, d, 'apksigner')))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  .pop();
if (!ver) {
  console.error('[CORA] No encuentro apksigner en build-tools.');
  process.exit(1);
}
const apksigner = join(bt, ver, 'apksigner');

const debugKs = [
  join(root, 'apps', 'familia', 'android', 'app', 'debug.keystore'),
  join(root, 'apps', 'familia', 'dist-android', 'debug.keystore'),
  join(root, 'scripts', 'debug.keystore'),
].find((p) => existsSync(p));
if (!debugKs) {
  console.error('[CORA] No encuentro la clave debug de la plantilla (debug.keystore).');
  process.exit(1);
}

const tmp = mkdtempSync(join(tmpdir(), 'cora-firma-'));
const ks = join(tmp, 'cora.p12');
const lineage = join(tmp, 'lineage.bin');
writeFileSync(ks, Buffer.from(B64.replace(/\s+/g, ''), 'base64'), { mode: 0o600 });
// Las contraseñas van por variables de entorno, nunca en la línea de órdenes.
const env = { ...process.env, CORA_KS_PASS: PASS, CORA_DEBUG_PASS: 'android' };
const oldSigner = [
  '--ks',
  debugKs,
  '--ks-key-alias',
  'androiddebugkey',
  '--ks-pass',
  'env:CORA_DEBUG_PASS',
];
const newSigner = ['--ks', ks, '--ks-key-alias', ALIAS, '--ks-pass', 'env:CORA_KS_PASS'];

function run(args) {
  const r = spawnSync(apksigner, args, { stdio: 'inherit', env });
  if (r.status !== 0) {
    rmSync(tmp, { recursive: true, force: true });
    console.error(`[CORA] apksigner falló (${args[0]}).`);
    process.exit(r.status ?? 1);
  }
}

try {
  // Linaje debug → propia. La clave debug NO conserva «rollback»: no puede publicar encima después.
  run([
    'rotate',
    '--out',
    lineage,
    '--old-signer',
    ...oldSigner,
    '--set-rollback',
    'false',
    '--new-signer',
    ...newSigner,
  ]);
  for (const apk of apks) {
    run([
      'sign',
      ...oldSigner,
      '--next-signer',
      ...newSigner,
      '--lineage',
      lineage,
      // Android 9 (API 28) en adelante usa ya la clave propia; los anteriores ven la debug.
      '--rotation-min-sdk-version',
      '28',
      apk,
    ]);
    run(['verify', '--print-certs', '--min-sdk-version', '28', apk]);
    console.log(`[CORA] Firmado con la clave propia (rotación desde la debug): ${apk}`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

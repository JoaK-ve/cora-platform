/* eslint-disable no-console -- script de terminal para arrancar la demo local */
/* global process, console */
// CORA — Arranca la demo local: Supabase en Docker + CORA Familia y CORA Protegido en el navegador.
// Uso: pnpm demo   (Windows, macOS o Linux; requiere Docker Desktop abierto y Node 22)
import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const SUPABASE = ['--yes', 'supabase@3.5.0'];
const workdir = ['--workdir', join(root, 'backend', 'supabase')];

function run(cmd, args, opts = {}) {
  return spawnSync(cmd, args, { cwd: root, shell: isWin, encoding: 'utf8', ...opts });
}

console.log('\n[CORA] 1/3 Comprobando Docker…');
if (run('docker', ['info'], { stdio: 'ignore' }).status !== 0) {
  console.error(
    '[CORA] Docker no responde. Abre Docker Desktop, espera a que arranque y repite: pnpm demo',
  );
  process.exit(1);
}

console.log(
  '[CORA] 2/3 Arrancando Supabase local (la primera vez descarga imágenes: varios minutos)…',
);
const start = run('npx', [...SUPABASE, 'start', ...workdir], { stdio: 'inherit' });
if (start.status !== 0) {
  console.error('[CORA] Supabase no arrancó. Prueba: pnpm demo:parar  y después  pnpm demo');
  process.exit(1);
}

// Auth puede arrancar antes que Kong y quedarse sin las plantillas del código OTP.
if (
  run('node', [join(root, 'scripts', 'supabase-auth-plantillas.mjs')], { stdio: 'inherit' })
    .status !== 0
) {
  process.exit(1);
}

const status = run('npx', [...SUPABASE, 'status', '-o', 'env', ...workdir]);
const env = Object.fromEntries(
  (status.stdout ?? '')
    .split(/\r?\n/)
    .map((l) => /^([A-Z_]+)="?(.*?)"?$/.exec(l))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
);
if (!env.API_URL || !env.ANON_KEY) {
  console.error('[CORA] No pude leer la configuración local de Supabase.');
  process.exit(1);
}
// Solo la URL local y la clave pública (anon). Nunca la clave service_role en el cliente.
writeFileSync(
  join(root, 'apps', 'familia', '.env.local'),
  `EXPO_PUBLIC_SUPABASE_URL=${env.API_URL}\nEXPO_PUBLIC_SUPABASE_KEY=${env.ANON_KEY}\n`,
);

console.log(`
[CORA] 3/3 Abriendo la app web. Cuando termine de cargar, abre en el navegador:

   CORA Familia    http://localhost:8081/?perfil=familia
   CORA Protegido  http://localhost:8081/?perfil=protegido   (en otra pestaña)
   Correos (códigos de acceso)  ${env.MAILPIT_URL ?? 'http://127.0.0.1:54324'}

   Adelantar el reloj para ver el escalado:  pnpm demo:reloj 120   (y luego 300)
   Parar todo: Ctrl+C aquí y después  pnpm demo:parar
`);
const web = spawn(
  'pnpm',
  ['--filter', '@cora/familia', 'exec', 'expo', 'start', '--web', '--port', '8081'],
  {
    cwd: root,
    shell: isWin,
    stdio: 'inherit',
  },
);
web.on('exit', (code) => process.exit(code ?? 0));

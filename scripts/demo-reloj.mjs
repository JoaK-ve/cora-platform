/* eslint-disable no-console -- script de terminal de la demo local */
/* global process, console */
// CORA — Adelanta el reloj de la demo y ejecuta al momento los trabajadores de escalado y avisos.
// Uso: pnpm demo:reloj 120   → simula que han pasado 120 s (primer escalado)
//      pnpm demo:reloj 300   → simula 300 s (aviso al administrador)
// Solo en Supabase local: cambia el reloj de esa ejecución, no la hora del sistema ni los datos.
import { spawnSync } from 'node:child_process';

const seconds = Number.parseInt(process.argv[2] ?? '120', 10);
if (!Number.isInteger(seconds) || seconds < 0 || seconds > 86_400) {
  console.error('Uso: pnpm demo:reloj <segundos>   (por ejemplo 120 o 300)');
  process.exit(1);
}
const res = spawnSync(
  'docker',
  [
    'exec',
    'supabase_db_cora-mvp',
    'psql',
    '-U',
    'postgres',
    '-d',
    'postgres',
    '-X',
    '-q',
    '-A',
    '-t',
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
    'begin',
    '-c',
    `set local cora.clock_offset_seconds = ${seconds}`,
    '-c',
    'select private.process_escalations()',
    '-c',
    'commit',
    '-c',
    'select private.process_outbox()',
  ],
  { encoding: 'utf8' },
);
if (res.status !== 0) {
  console.error('[CORA] No pude ejecutar el reloj. ¿Está arrancada la demo (pnpm demo)?');
  console.error(res.stderr);
  process.exit(1);
}
const [escalations = '0', processed = '0'] = res.stdout.split(/\r?\n/).filter(Boolean);
console.log(
  `[CORA] Reloj +${seconds} s · escalados realizados: ${escalations} · avisos simulados procesados: ${processed}`,
);

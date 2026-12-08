/* eslint-disable no-console -- script de terminal */
/* global process, console, fetch, setTimeout */
// CORA — Garantiza que Supabase Auth (GoTrue) usa las plantillas de correo con código OTP.
//
// Causa: al arrancar, GoTrue descarga las plantillas propias desde Kong
// (http://supabase_kong_cora-mvp:8088/email/*.html). `supabase start` arranca Auth antes de que
// Kong acepte conexiones; la descarga falla («connection refused») y GoTrue usa unos 10 s sus
// plantillas por defecto, que solo traen un enlace. El primer OTP salía sin código de 6 cifras.
//
// Si el registro de Auth muestra ese fallo, se reinicia solo Auth (Kong ya está listo) y se
// comprueba que esta vez carga las plantillas sin error. Uso: node scripts/supabase-auth-plantillas.mjs
import { spawnSync } from 'node:child_process';

const AUTH = 'supabase_auth_cora-mvp';
const API = process.env.SUPABASE_API_URL ?? 'http://127.0.0.1:54321';
const isWin = process.platform === 'win32';
const FAILED = /templatemailer: template type .*(connection refused|no such host|EOF)/;

function authLogs(since) {
  const args = ['logs', ...(since ? ['--since', since] : []), AUTH];
  const r = spawnSync('docker', args, { encoding: 'utf8', shell: isWin });
  if (r.status !== 0) throw new Error(`No pude leer el registro de ${AUTH}`);
  return `${r.stdout}\n${r.stderr}`;
}

async function waitHealthy() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${API}/auth/v1/health`)).ok) return;
    } catch {
      // Auth aún reiniciando.
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Supabase Auth no respondió tras reiniciarse');
}

// Solo el registro del arranque actual (el de arranques anteriores se conserva tras un reinicio).
const started = spawnSync('docker', ['inspect', '-f', '{{.State.StartedAt}}', AUTH], {
  encoding: 'utf8',
  shell: isWin,
}).stdout?.trim();
if (!FAILED.test(authLogs(started))) {
  console.log('[CORA] Auth cargó las plantillas de correo con código OTP.');
  process.exit(0);
}

console.log('[CORA] Auth arrancó antes que Kong y no cargó las plantillas OTP. Reiniciando Auth…');
const restartedAt = new Date().toISOString();
if (spawnSync('docker', ['restart', AUTH], { stdio: 'inherit', shell: isWin }).status !== 0) {
  console.error(`[CORA] No pude reiniciar ${AUTH}.`);
  process.exit(1);
}
await waitHealthy();
if (FAILED.test(authLogs(restartedAt))) {
  console.error('[CORA] Auth sigue sin poder descargar las plantillas de correo desde Kong.');
  process.exit(1);
}
console.log('[CORA] Auth reiniciado: plantillas de correo con código OTP cargadas.');

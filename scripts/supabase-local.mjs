/* eslint-disable no-console -- script de terminal */
/* global process, console */
// CORA — Supabase local solo en 127.0.0.1 (riesgo R2, decisión A-10).
//
// La CLI de Supabase 3.5.0 publica sus puertos con `docker create -p 54321:8000` sin IP, y Docker
// los abre entonces en todas las interfaces (0.0.0.0 y [::]): la API, Postgres y Mailpit quedaban
// accesibles desde la Wi-Fi/LAN. Solución: una red Docker propia, `cora_local`, creada con
// `com.docker.network.bridge.host_binding_ipv4=127.0.0.1`, y SUPABASE_NETWORK_ID=cora_local en
// todas las órdenes de la CLI. Tras cada arranque se comprueba que ningún contenedor de CORA
// publica fuera de 127.0.0.1 ni está fuera de `cora_local`; si ocurre, se para Supabase.
//
// Uso:  node scripts/supabase-local.mjs <orden>
//   start      crea/comprueba la red, arranca Supabase, verifica los puertos y las plantillas OTP
//   stop       para Supabase (conserva los datos)
//   status     muestra el estado (admite opciones extra, p. ej. `status -o env`)
//   reset      reinicia la base de datos de prueba (BORRA los datos locales) y verifica
//   test       tests pgTAP (`supabase test db`) en la red cora_local
//   verificar  comprueba los puertos; si alguno escucha fuera de 127.0.0.1, para Supabase
//   red        solo crea/comprueba la red `cora_local`
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RED = 'cora_local';
export const OPCION_IP = 'com.docker.network.bridge.host_binding_ipv4';
export const IP_LOCAL = '127.0.0.1';
export const PROYECTO = 'cora-mvp';
export const ETIQUETA_PROYECTO = `com.supabase.cli.project=${PROYECTO}`;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const WORKDIR = join(root, 'backend', 'supabase');

export class ErrorSupabaseLocal extends Error {}

/** Entorno para la CLI de Supabase: siempre en la red `cora_local`. */
export function entornoSupabase(base = process.env) {
  return { ...base, SUPABASE_NETWORK_ID: RED };
}

/** docker sin shell: los formatos {{…}} con tabuladores llegan intactos también en Windows. */
export function ejecutarDocker(args) {
  const r = spawnSync('docker', args, { encoding: 'utf8' });
  return {
    status: r.status ?? 1,
    stdout: r.stdout ?? '',
    stderr: r.stderr ?? String(r.error ?? ''),
  };
}

/**
 * Ejecuta la CLI de Supabase 3.5.0 con el entorno de `cora_local`. Por defecto vía npx (igual que
 * el resto de scripts); en la CI se puede usar el binario instalado con CORA_SUPABASE_CLI=supabase.
 */
export function ejecutarSupabase(args, opts = {}) {
  const bin = process.env.CORA_SUPABASE_CLI;
  const [cmd, base] = bin ? [bin, []] : ['npx', ['--yes', 'supabase@3.5.0']];
  // Variable de entorno y opción explícita: `supabase test db` (3.5.0) ignora la variable y solo
  // respeta --network-id; las demás órdenes aceptan las dos.
  return spawnSync(cmd, [...base, ...args, '--workdir', WORKDIR, '--network-id', RED], {
    cwd: root,
    shell: isWin,
    encoding: 'utf8',
    env: entornoSupabase(),
    ...opts,
  });
}

/**
 * Estado de la red a partir de `docker network inspect cora_local` (JSON).
 * @returns {'inexistente' | 'correcta' | 'incorrecta'}
 */
export function estadoRed(inspeccion) {
  let redes;
  try {
    redes = JSON.parse(inspeccion || '[]');
  } catch {
    return 'incorrecta';
  }
  if (!Array.isArray(redes) || redes.length === 0) return 'inexistente';
  const red = redes[0] ?? {};
  return red.Driver === 'bridge' && red.Options?.[OPCION_IP] === IP_LOCAL
    ? 'correcta'
    : 'incorrecta';
}

const NO_EXISTE = /not found|no such network/i;

const AYUDA_RED_INCORRECTA = `La red Docker «${RED}» existe pero no obliga a publicar en ${IP_LOCAL}.
No se reutiliza: Supabase quedaría expuesto a la red local. Para corregirla:
  1. pnpm demo:parar                      (para Supabase; los datos se conservan)
  2. docker network rm ${RED}
  3. Vuelve a lanzar la orden: la red se crea de nuevo con ${OPCION_IP}=${IP_LOCAL}`;

/** Crea `cora_local` si no existe; si existe con otra configuración, se detiene. */
export function asegurarRed({ docker = ejecutarDocker } = {}) {
  const r = docker(['network', 'inspect', RED]);
  if (r.status === 0) {
    if (estadoRed(r.stdout) === 'correcta') return 'existente';
    throw new ErrorSupabaseLocal(AYUDA_RED_INCORRECTA);
  }
  if (!NO_EXISTE.test(`${r.stderr}\n${r.stdout}`)) {
    throw new ErrorSupabaseLocal(
      `Docker no responde (${r.stderr.trim() || 'sin detalle'}). Abre Docker Desktop y repite.`,
    );
  }
  const c = docker([
    'network',
    'create',
    '--driver',
    'bridge',
    '--opt',
    `${OPCION_IP}=${IP_LOCAL}`,
    '--label',
    'digital.joak.cora.red=supabase-local',
    RED,
  ]);
  if (c.status !== 0) {
    throw new ErrorSupabaseLocal(`No pude crear la red ${RED}: ${c.stderr.trim()}`);
  }
  if (estadoRed(docker(['network', 'inspect', RED]).stdout) !== 'correcta') {
    throw new ErrorSupabaseLocal(AYUDA_RED_INCORRECTA);
  }
  return 'creada';
}

/** Formato de `docker ps` que se analiza: nombre, redes y puertos separados por tabuladores. */
export const FORMATO_PS = '{{.Names}}\t{{.Networks}}\t{{.Ports}}';

/** Convierte la salida de `docker ps --format FORMATO_PS` en contenedores. */
export function analizarContenedores(salida) {
  return (salida ?? '')
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '')
    .map((l) => {
      const [nombre = '', redes = '', puertos = ''] = l.split('\t');
      return {
        nombre: nombre.trim(),
        redes: redes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        publicaciones: puertos
          .split(',')
          .map((s) => s.trim())
          .filter((s) => s.includes('->')),
      };
    });
}

/** IP de escucha de una publicación: «0.0.0.0:54321->8000/tcp» → «0.0.0.0»; «:::54321->…» → «::». */
export function ipDePublicacion(publicacion) {
  const host = publicacion.split('->')[0] ?? '';
  const i = host.lastIndexOf(':');
  return i < 0 ? '' : host.slice(0, i);
}

/**
 * Publicaciones que NO están limitadas a 127.0.0.1: 0.0.0.0, [::], ::: o cualquier otra IP.
 * @returns {{ contenedor: string, publicacion: string }[]}
 */
export function puertosNoLocales(salida) {
  return analizarContenedores(salida).flatMap((c) =>
    c.publicaciones
      .filter((p) => ipDePublicacion(p) !== IP_LOCAL)
      .map((p) => ({ contenedor: c.nombre, publicacion: p })),
  );
}

/**
 * Comprueba los contenedores de Supabase de CORA. Si alguno publica fuera de 127.0.0.1 o no está en
 * `cora_local`, para Supabase y lanza un error. Devuelve las publicaciones (todas locales).
 */
export function verificarSoloLocal({
  docker = ejecutarDocker,
  parar = () => ejecutarSupabase(['stop'], { stdio: 'inherit' }),
} = {}) {
  const r = docker(['ps', '--filter', `label=${ETIQUETA_PROYECTO}`, '--format', FORMATO_PS]);
  if (r.status !== 0) {
    throw new ErrorSupabaseLocal(`No pude listar los contenedores: ${r.stderr.trim()}`);
  }
  const contenedores = analizarContenedores(r.stdout);
  if (contenedores.length === 0) {
    throw new ErrorSupabaseLocal('Supabase local no está en marcha: no hay nada que verificar.');
  }
  const inseguros = puertosNoLocales(r.stdout);
  const fueraDeRed = contenedores.filter((c) => !c.redes.includes(RED)).map((c) => c.nombre);
  if (inseguros.length > 0 || fueraDeRed.length > 0) {
    parar();
    const lineas = [
      ...inseguros.map((x) => `  - ${x.contenedor}: ${x.publicacion}`),
      ...(fueraDeRed.length > 0 ? [`  - Fuera de la red ${RED}: ${fueraDeRed.join(', ')}`] : []),
    ];
    throw new ErrorSupabaseLocal(
      `INSEGURO (R2): Supabase publicaba fuera de ${IP_LOCAL}. Lo he parado (los datos se conservan).\n` +
        `${lineas.join('\n')}\n` +
        `Arráncalo siempre con  pnpm demo, pnpm android:prueba  o  node scripts/supabase-local.mjs start.`,
    );
  }
  return contenedores.flatMap((c) => c.publicaciones.map((p) => `${c.nombre}: ${p}`));
}

function informarVerificacion(publicaciones) {
  console.log(`[CORA] Puertos de Supabase solo en ${IP_LOCAL} (red ${RED}):`);
  for (const p of publicaciones) console.log(`         ${p}`);
}

/** Contenedores de CORA ya en marcha fuera de `cora_local` (arranques de versiones anteriores). */
function enMarchaFueraDeRed(docker = ejecutarDocker) {
  const r = docker(['ps', '--filter', `label=${ETIQUETA_PROYECTO}`, '--format', FORMATO_PS]);
  return analizarContenedores(r.stdout).filter((c) => !c.redes.includes(RED));
}

/** Red + arranque + verificación. Lanza ErrorSupabaseLocal si algo falla. */
export function arrancarSupabase() {
  if (asegurarRed() === 'creada') {
    console.log(`[CORA] Red Docker ${RED} creada (publica solo en ${IP_LOCAL}).`);
  }
  if (enMarchaFueraDeRed().length > 0) {
    console.log(
      `[CORA] Supabase estaba en marcha fuera de ${RED} (arranque anterior a R2). ` +
        'Lo paro (los datos se conservan) y lo arranco de nuevo en la red segura…',
    );
    if (ejecutarSupabase(['stop'], { stdio: 'inherit' }).status !== 0) {
      throw new ErrorSupabaseLocal('No pude parar el Supabase anterior. Prueba: pnpm demo:parar');
    }
  }
  if (ejecutarSupabase(['start'], { stdio: 'inherit' }).status !== 0) {
    throw new ErrorSupabaseLocal('Supabase no arrancó. Prueba: pnpm demo:parar  y repite.');
  }
  informarVerificacion(verificarSoloLocal());
}

/** Plantillas OTP: Auth puede arrancar antes que Kong (ver supabase-auth-plantillas.mjs). */
export function asegurarPlantillasOtp() {
  const r = spawnSync(process.execPath, [join(root, 'scripts', 'supabase-auth-plantillas.mjs')], {
    cwd: root,
    stdio: 'inherit',
    env: entornoSupabase(),
  });
  if (r.status !== 0) throw new ErrorSupabaseLocal('Las plantillas OTP no se cargaron.');
}

/** `supabase status -o env` como objeto (API_URL, ANON_KEY, MAILPIT_URL…); {} si no responde. */
export function leerEstado() {
  const r = ejecutarSupabase(['status', '-o', 'env']);
  if (r.status !== 0) return {};
  return Object.fromEntries(
    (r.stdout ?? '')
      .split(/\r?\n/)
      .map((l) => /^([A-Z_]+)="?(.*?)"?$/.exec(l))
      .filter(Boolean)
      .map((m) => [m[1], m[2]]),
  );
}

function main(orden, extra) {
  switch (orden) {
    case 'red': {
      const r = asegurarRed();
      console.log(`[CORA] Red Docker ${RED} ${r} (publica solo en ${IP_LOCAL}).`);
      return 0;
    }
    case 'start':
      arrancarSupabase();
      asegurarPlantillasOtp();
      return 0;
    case 'stop':
      // Sin --no-backup: los volúmenes (datos de prueba) se conservan.
      return ejecutarSupabase(['stop'], { stdio: 'inherit' }).status ?? 1;
    case 'status':
      return ejecutarSupabase(['status', ...extra], { stdio: 'inherit' }).status ?? 1;
    case 'reset': {
      console.log('[CORA] Reinicio de la base de datos local: se BORRAN los datos de prueba.');
      asegurarRed();
      if (ejecutarSupabase(['db', 'reset', ...extra], { stdio: 'inherit' }).status !== 0) {
        throw new ErrorSupabaseLocal('El reinicio de la base de datos falló.');
      }
      informarVerificacion(verificarSoloLocal());
      asegurarPlantillasOtp();
      return 0;
    }
    case 'test':
      return ejecutarSupabase(['test', 'db', ...extra], { stdio: 'inherit' }).status ?? 1;
    case 'verificar':
      informarVerificacion(verificarSoloLocal());
      return 0;
    default:
      console.error(
        'Uso: node scripts/supabase-local.mjs <start|stop|status|reset|test|verificar|red> [opciones]',
      );
      return 2;
  }
}

const esPrincipal =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (esPrincipal) {
  try {
    process.exit(main(process.argv[2], process.argv.slice(3)));
  } catch (e) {
    if (!(e instanceof ErrorSupabaseLocal)) throw e;
    console.error(`[CORA] ${e.message}`);
    process.exit(1);
  }
}

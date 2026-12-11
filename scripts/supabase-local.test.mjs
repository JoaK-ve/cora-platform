import { describe, expect, it, vi } from 'vitest';

import {
  ErrorSupabaseLocal,
  RED,
  analizarContenedores,
  asegurarRed,
  entornoSupabase,
  estadoRed,
  ipDePublicacion,
  puertosNoLocales,
  verificarSoloLocal,
} from './supabase-local.mjs';

const OPT = 'com.docker.network.bridge.host_binding_ipv4';
const red = (opciones, driver = 'bridge') =>
  JSON.stringify([{ Name: RED, Driver: driver, Options: opciones }]);

// Salida real de `docker ps` con Supabase CLI 3.5.0 arrancado en la red por defecto (antes de R2).
const ANTES = [
  'supabase_edge_runtime_cora-mvp\tsupabase_network_cora-mvp\t',
  'supabase_rest_cora-mvp\tsupabase_network_cora-mvp\t3000/tcp',
  'supabase_inbucket_cora-mvp\tsupabase_network_cora-mvp\t1025/tcp, 1110/tcp, 0.0.0.0:54324->8025/tcp',
  'supabase_kong_cora-mvp\tsupabase_network_cora-mvp\t8001/tcp, 8088/tcp, 8443-8444/tcp, 0.0.0.0:54321->8000/tcp, [::]:54321->8000/tcp',
  'supabase_db_cora-mvp\tsupabase_network_cora-mvp\t0.0.0.0:54322->5432/tcp',
].join('\n');

const DESPUES = [
  `supabase_edge_runtime_cora-mvp\t${RED}\t`,
  `supabase_inbucket_cora-mvp\t${RED}\t1025/tcp, 1110/tcp, 127.0.0.1:54324->8025/tcp`,
  `supabase_kong_cora-mvp\t${RED}\t8001/tcp, 8088/tcp, 127.0.0.1:54321->8000/tcp`,
  `supabase_db_cora-mvp\t${RED}\t127.0.0.1:54322->5432/tcp`,
].join('\r\n');

describe('entornoSupabase', () => {
  it('fija SUPABASE_NETWORK_ID=cora_local aunque el entorno traiga otra red', () => {
    expect(entornoSupabase({ PATH: '/x', SUPABASE_NETWORK_ID: 'otra' })).toEqual({
      PATH: '/x',
      SUPABASE_NETWORK_ID: RED,
    });
  });
});

describe('ipDePublicacion', () => {
  it('extrae la IP de escucha en IPv4, IPv6 entre corchetes y la forma antigua :::', () => {
    expect(ipDePublicacion('0.0.0.0:54321->8000/tcp')).toBe('0.0.0.0');
    expect(ipDePublicacion('[::]:54321->8000/tcp')).toBe('[::]');
    expect(ipDePublicacion(':::54321->8000/tcp')).toBe('::');
    expect(ipDePublicacion('127.0.0.1:54320-54322->5432-5434/tcp')).toBe('127.0.0.1');
  });
});

describe('puertosNoLocales', () => {
  it('detecta publicaciones en 0.0.0.0', () => {
    expect(puertosNoLocales('db\tred\t0.0.0.0:54322->5432/tcp')).toEqual([
      { contenedor: 'db', publicacion: '0.0.0.0:54322->5432/tcp' },
    ]);
  });
  it('detecta publicaciones en [::]', () => {
    expect(puertosNoLocales('kong\tred\t[::]:54321->8000/tcp')).toEqual([
      { contenedor: 'kong', publicacion: '[::]:54321->8000/tcp' },
    ]);
  });
  it('detecta publicaciones en ::: (formato antiguo de Docker)', () => {
    expect(puertosNoLocales('kong\tred\t:::54321->8000/tcp')).toEqual([
      { contenedor: 'kong', publicacion: ':::54321->8000/tcp' },
    ]);
  });
  it('detecta cualquier otra IP (p. ej. la de la Wi-Fi)', () => {
    expect(puertosNoLocales('mail\tred\t192.168.1.20:54324->8025/tcp')).toHaveLength(1);
  });
  it('acepta las publicaciones solo en 127.0.0.1 y los puertos solo expuestos', () => {
    expect(puertosNoLocales(DESPUES)).toEqual([]);
  });
  it('en una mezcla devuelve solo las inseguras (salida real anterior a R2)', () => {
    expect(puertosNoLocales(ANTES)).toEqual([
      { contenedor: 'supabase_inbucket_cora-mvp', publicacion: '0.0.0.0:54324->8025/tcp' },
      { contenedor: 'supabase_kong_cora-mvp', publicacion: '0.0.0.0:54321->8000/tcp' },
      { contenedor: 'supabase_kong_cora-mvp', publicacion: '[::]:54321->8000/tcp' },
      { contenedor: 'supabase_db_cora-mvp', publicacion: '0.0.0.0:54322->5432/tcp' },
    ]);
    const mezcla = 'a\tr\t127.0.0.1:1->1/tcp, 0.0.0.0:2->2/tcp';
    expect(puertosNoLocales(mezcla)).toEqual([
      { contenedor: 'a', publicacion: '0.0.0.0:2->2/tcp' },
    ]);
  });
  it('con salida vacía no hay publicaciones inseguras', () => {
    expect(puertosNoLocales('')).toEqual([]);
    expect(puertosNoLocales(undefined)).toEqual([]);
    expect(analizarContenedores('\n\n')).toEqual([]);
  });
});

describe('estadoRed', () => {
  it('distingue red inexistente, correcta e incorrecta', () => {
    expect(estadoRed('[]')).toBe('inexistente');
    expect(estadoRed(red({ [OPT]: '127.0.0.1' }))).toBe('correcta');
    expect(estadoRed(red({}))).toBe('incorrecta');
    expect(estadoRed(red({ [OPT]: '0.0.0.0' }))).toBe('incorrecta');
    expect(estadoRed(red({ [OPT]: '127.0.0.1' }, 'overlay'))).toBe('incorrecta');
    expect(estadoRed('no es json')).toBe('incorrecta');
  });
});

/** Docker simulado: responde según la orden y registra las llamadas. */
function dockerFalso(respuestas) {
  const llamadas = [];
  const docker = (args) => {
    llamadas.push(args.join(' '));
    const clave = args.slice(0, 2).join(' ');
    const r = respuestas[clave];
    const valor = typeof r === 'function' ? r(llamadas) : r;
    return { status: 0, stdout: '', stderr: '', ...valor };
  };
  return { docker, llamadas };
}

describe('asegurarRed', () => {
  it('red inexistente: la crea con host_binding_ipv4=127.0.0.1', () => {
    let creada = false;
    const { docker, llamadas } = dockerFalso({
      'network inspect': () =>
        creada
          ? { stdout: red({ [OPT]: '127.0.0.1' }) }
          : { status: 1, stderr: 'Error response from daemon: network cora_local not found' },
      'network create': () => {
        creada = true;
        return {};
      },
    });
    expect(asegurarRed({ docker })).toBe('creada');
    expect(llamadas[1]).toBe(
      `network create --driver bridge --opt ${OPT}=127.0.0.1 --label digital.joak.cora.red=supabase-local ${RED}`,
    );
  });
  it('red existente y correcta: la reutiliza sin crear nada', () => {
    const { docker, llamadas } = dockerFalso({
      'network inspect': { stdout: red({ [OPT]: '127.0.0.1' }) },
    });
    expect(asegurarRed({ docker })).toBe('existente');
    expect(llamadas).toEqual([`network inspect ${RED}`]);
  });
  it('red existente con configuración incorrecta: se detiene y explica cómo corregirla', () => {
    const { docker, llamadas } = dockerFalso({ 'network inspect': { stdout: red({}) } });
    expect(() => asegurarRed({ docker })).toThrow(ErrorSupabaseLocal);
    expect(() => asegurarRed({ docker })).toThrow(/docker network rm cora_local/);
    expect(llamadas.some((l) => l.startsWith('network create'))).toBe(false);
  });
  it('Docker apagado: error claro, sin intentar crear la red', () => {
    const { docker, llamadas } = dockerFalso({
      'network inspect': { status: 1, stderr: 'Cannot connect to the Docker daemon' },
    });
    expect(() => asegurarRed({ docker })).toThrow(/Docker no responde/);
    expect(llamadas).toHaveLength(1);
  });
});

describe('verificarSoloLocal', () => {
  it('todo en 127.0.0.1 y en cora_local: no para Supabase y lista las publicaciones', () => {
    const parar = vi.fn();
    const { docker } = dockerFalso({ 'ps --filter': { stdout: DESPUES } });
    expect(verificarSoloLocal({ docker, parar })).toEqual([
      'supabase_inbucket_cora-mvp: 127.0.0.1:54324->8025/tcp',
      'supabase_kong_cora-mvp: 127.0.0.1:54321->8000/tcp',
      'supabase_db_cora-mvp: 127.0.0.1:54322->5432/tcp',
    ]);
    expect(parar).not.toHaveBeenCalled();
  });
  it('arranque inseguro: para Supabase y falla indicando cada puerto', () => {
    const parar = vi.fn();
    const { docker } = dockerFalso({ 'ps --filter': { stdout: ANTES } });
    expect(() => verificarSoloLocal({ docker, parar })).toThrow(/0\.0\.0\.0:54322->5432/);
    expect(parar).toHaveBeenCalledTimes(1);
  });
  it('contenedor fuera de cora_local aunque sus puertos sean locales: también es inseguro', () => {
    const parar = vi.fn();
    const { docker } = dockerFalso({
      'ps --filter': { stdout: 'supabase_db_cora-mvp\tbridge\t127.0.0.1:54322->5432/tcp' },
    });
    expect(() => verificarSoloLocal({ docker, parar })).toThrow(
      /Fuera de la red cora_local: supabase_db_cora-mvp/,
    );
    expect(parar).toHaveBeenCalledTimes(1);
  });
  it('Supabase parado (salida vacía): error sin intentar parar nada', () => {
    const parar = vi.fn();
    const { docker } = dockerFalso({ 'ps --filter': { stdout: '' } });
    expect(() => verificarSoloLocal({ docker, parar })).toThrow(/no está en marcha/);
    expect(parar).not.toHaveBeenCalled();
  });
});

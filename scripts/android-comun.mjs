/* eslint-disable no-console -- script de terminal */
/* global process, console, Buffer */
// CORA — Utilidades compartidas por los scripts de Android.

import { leerEstado } from './supabase-local.mjs';

/**
 * ¿Es la clave anon de serie de Supabase local? Es un JWT de demostración (emisor
 * «supabase-demo», rol anon), idéntico en toda instalación local: la que llevan los APK
 * entregados. Se comprueba leyendo su contenido, sin guardar ninguna clave en el repositorio.
 */
export function isDefaultLocalAnonKey(key) {
  try {
    const payload = JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString('utf8'));
    return payload.iss === 'supabase-demo' && payload.role === 'anon';
  } catch {
    return false;
  }
}

/** `supabase status -o env` en la red cora_local (R2). */
export function supabaseEnv() {
  return leerEstado();
}

export function localAnonKey() {
  if (process.env.CORA_SUPABASE_ANON_KEY) return process.env.CORA_SUPABASE_ANON_KEY;
  const env = supabaseEnv();
  if (env.ANON_KEY) return env.ANON_KEY;
  console.error(
    '[CORA] Arranca antes Supabase local (pnpm android:prueba) para leer su clave anon.',
  );
  process.exit(1);
}

/** Números de serie de `adb devices` que están listos (estado «device»). */
export function parseAdbDevices(stdout) {
  return (stdout ?? '')
    .split(/\r?\n/)
    .slice(1)
    .map((l) => l.trim().split(/\s+/))
    .filter(([serial, estado]) => serial && estado === 'device')
    .map(([serial]) => serial);
}

/**
 * Teléfonos en los que se crea el túnel: solo los elegidos (por su número de serie) que estén
 * conectados ahora. Cualquier otro dispositivo enchufado se deja sin túnel.
 */
export function devicesToTunnel(selected, connected) {
  const elegidos = new Set(selected);
  return connected.filter((s) => elegidos.has(s));
}

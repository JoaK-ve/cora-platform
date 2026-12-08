/**
 * Almacenamiento de la sesión en la demo web: localStorage del navegador del portátil.
 * En el teléfono el refresh token irá cifrado con Keystore (I5, bloqueado por A-08).
 */
const memory = new Map<string, string>();

function backing(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const ls = (globalThis as { localStorage?: Storage }).localStorage;
  if (ls) return ls;
  return {
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => void memory.set(k, v),
    removeItem: (k) => void memory.delete(k),
  };
}

export function readJson<T>(key: string): T | null {
  const raw = backing().getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  backing().setItem(key, JSON.stringify(value));
}

export function removeKey(key: string): void {
  backing().removeItem(key);
}

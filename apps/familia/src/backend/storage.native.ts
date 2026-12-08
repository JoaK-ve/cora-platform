/**
 * Almacenamiento en el teléfono (Android): expo-secure-store, cifrado con una clave del Android
 * Keystore. Guarda la sesión (refresh token), la vinculación y la cola de SOS pendiente, de modo
 * que sobreviven al cierre de la app. Se borra al desinstalarla (allowBackup=false).
 */
import * as SecureStore from 'expo-secure-store';

export function readJson<T>(key: string): T | null {
  const raw = SecureStore.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  SecureStore.setItem(key, JSON.stringify(value));
}

export function removeKey(key: string): void {
  // Vaciado síncrono (se lee como «sin valor» al instante) y borrado definitivo después.
  SecureStore.setItem(key, '');
  void SecureStore.deleteItemAsync(key);
}

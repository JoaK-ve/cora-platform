import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

/**
 * Foto de perfil (0.5.0): la persona elige una imagen de la galería, la recorta en cuadrado y se
 * reduce a 256 × 256 en JPEG (unos 15-40 KB). Devuelve el JPEG en base64, o null si cancela.
 * La galería de Android 13+ no pide permisos (selector de fotos del sistema).
 */
export async function pickPhoto(): Promise<string | null> {
  const picked = await launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  const asset = picked.canceled ? null : picked.assets[0];
  if (!asset) return null;
  const small = await manipulateAsync(asset.uri, [{ resize: { width: 256, height: 256 } }], {
    compress: 0.6,
    format: SaveFormat.JPEG,
    base64: true,
  });
  return small.base64 ?? null;
}

export const avatarUri = (b64: string): string => `data:image/jpeg;base64,${b64}`;

/** Data URI de una foto guardada, o undefined si no hay (el círculo muestra las iniciales). */
export const photoUri = (b64: string | undefined): string | undefined =>
  b64 ? avatarUri(b64) : undefined;

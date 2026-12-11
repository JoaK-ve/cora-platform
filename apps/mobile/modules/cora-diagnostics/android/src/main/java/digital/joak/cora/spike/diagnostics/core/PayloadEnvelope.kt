package digital.joak.cora.spike.diagnostics.core

import javax.crypto.Cipher
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Sobre de cifrado AES-256-GCM para el contenido sensible de los SOS (A-07).
 *
 * Formato: `[versión=1][IV de 12 bytes][texto cifrado + etiqueta de 16 bytes]`.
 * El identificador del evento se usa como datos asociados (AAD): un contenido copiado a otra fila
 * no se puede descifrar. En Android la clave vive en Android Keystore y no es exportable; el IV lo
 * genera el propio Keystore (cifrado aleatorizado obligatorio).
 */
class PayloadEnvelope(private val keyProvider: () -> SecretKey) {
  fun seal(plain: ByteArray, associatedData: ByteArray): ByteArray {
    val cipher = Cipher.getInstance(TRANSFORMATION)
    cipher.init(Cipher.ENCRYPT_MODE, keyProvider())
    cipher.updateAAD(associatedData)
    val iv = cipher.iv
    check(iv != null && iv.size == IV_BYTES) { "IV inesperado" }
    val body = cipher.doFinal(plain)
    return byteArrayOf(VERSION) + iv + body
  }

  fun open(sealed: ByteArray, associatedData: ByteArray): ByteArray {
    require(sealed.size > 1 + IV_BYTES + TAG_BYTES && sealed[0] == VERSION) { "Sobre no válido" }
    val iv = sealed.copyOfRange(1, 1 + IV_BYTES)
    val body = sealed.copyOfRange(1 + IV_BYTES, sealed.size)
    val cipher = Cipher.getInstance(TRANSFORMATION)
    cipher.init(Cipher.DECRYPT_MODE, keyProvider(), GCMParameterSpec(TAG_BYTES * 8, iv))
    cipher.updateAAD(associatedData)
    return cipher.doFinal(body)
  }

  companion object {
    const val TRANSFORMATION = "AES/GCM/NoPadding"
    const val VERSION: Byte = 1
    const val IV_BYTES = 12
    const val TAG_BYTES = 16
  }
}

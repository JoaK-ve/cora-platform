package digital.joak.cora.spike.diagnostics.sos

import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyInfo
import android.security.keystore.KeyProperties
import java.security.KeyStore
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory

/**
 * Clave AES-256 de Android Keystore para el contenido de los SOS (A-07).
 * No exportable, uso solo cifrar/descifrar en GCM, IV aleatorio obligatorio. No exige
 * autenticación del usuario: la cola debe poder funcionar con la pantalla bloqueada.
 */
object KeystoreKeys {
  private const val PROVIDER = "AndroidKeyStore"
  const val PAYLOAD_KEY_ALIAS = "cora_spike_sos_payload_v1"

  @Synchronized
  fun payloadKey(): SecretKey {
    val keyStore = KeyStore.getInstance(PROVIDER).apply { load(null) }
    (keyStore.getKey(PAYLOAD_KEY_ALIAS, null) as? SecretKey)?.let { return it }
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER)
    generator.init(
      KeyGenParameterSpec.Builder(PAYLOAD_KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .setKeySize(256)
        .setRandomizedEncryptionRequired(true)
        .build(),
    )
    return generator.generateKey()
  }

  /** Nivel de protección de la clave, para el informe de la prueba. */
  fun protectionLevel(): String = try {
    val key = payloadKey()
    val info = SecretKeyFactory.getInstance(key.algorithm, PROVIDER).getKeySpec(key, KeyInfo::class.java) as KeyInfo
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      when (info.securityLevel) {
        KeyProperties.SECURITY_LEVEL_STRONGBOX -> "STRONGBOX"
        KeyProperties.SECURITY_LEVEL_TRUSTED_ENVIRONMENT -> "TEE"
        KeyProperties.SECURITY_LEVEL_SOFTWARE -> "SOFTWARE"
        else -> "DESCONOCIDO"
      }
    } else {
      @Suppress("DEPRECATION")
      if (info.isInsideSecureHardware) "HARDWARE" else "SOFTWARE"
    }
  } catch (e: Exception) {
    "ERROR:${e.javaClass.simpleName}"
  }
}

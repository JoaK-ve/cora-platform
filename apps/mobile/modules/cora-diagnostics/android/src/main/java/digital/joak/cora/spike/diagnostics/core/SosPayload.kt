package digital.joak.cora.spike.diagnostics.core

/**
 * Contenido sensible de un SOS de prueba. Se guarda cifrado con una clave de Android Keystore.
 *
 * Sin flujo simulado solo lleva «había posición: sí/no, precisión, antigüedad» (plan §6), nunca
 * coordenadas reales. Con flujo simulado lleva además un punto del conjunto ficticio
 * [SimulatedLocations]; ninguna otra coordenada es aceptada.
 */
data class SosPayload(
  val test: Boolean,
  val hadPosition: Boolean,
  val accuracyBucketM: Int?,
  val positionAgeMs: Long?,
  val simulated: SimulatedPoint?,
) {
  init {
    require(test) { "Solo se admiten SOS de prueba" }
    require(simulated == null || SimulatedLocations.isFictitious(simulated)) {
      "Solo se admiten coordenadas del conjunto ficticio"
    }
  }
}

/** Serialización simple y versionada (sin dependencias). */
object SosPayloadCodec {
  private const val VERSION = "v1"
  private const val SEP = "|"

  fun encode(p: SosPayload): ByteArray = listOf(
    VERSION,
    if (p.test) "1" else "0",
    if (p.hadPosition) "1" else "0",
    p.accuracyBucketM?.toString() ?: "",
    p.positionAgeMs?.toString() ?: "",
    p.simulated?.id ?: "",
  ).joinToString(SEP).toByteArray(Charsets.UTF_8)

  fun decode(bytes: ByteArray): SosPayload {
    val parts = String(bytes, Charsets.UTF_8).split(SEP)
    require(parts.size == 6 && parts[0] == VERSION) { "Formato de contenido desconocido" }
    val simulated = parts[5].takeIf { it.isNotEmpty() }?.let {
      SimulatedLocations.byId(it) ?: throw IllegalArgumentException("Punto simulado desconocido")
    }
    return SosPayload(
      test = parts[1] == "1",
      hadPosition = parts[2] == "1",
      accuracyBucketM = parts[3].takeIf { it.isNotEmpty() }?.toInt(),
      positionAgeMs = parts[4].takeIf { it.isNotEmpty() }?.toLong(),
      simulated = simulated,
    )
  }
}

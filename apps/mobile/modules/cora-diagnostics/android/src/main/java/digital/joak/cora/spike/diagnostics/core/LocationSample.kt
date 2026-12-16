package digital.joak.cora.spike.diagnostics.core

import kotlin.math.ceil

/**
 * Medición técnica de ubicación permitida por A-04 (plan §6).
 *
 * Es el ÚNICO dato que sobrevive a una lectura del GPS real. No contiene latitud, longitud,
 * altitud, velocidad, rumbo ni hora absoluta: solo
 * - [offsetMs]: tiempo relativo y monotónico desde el inicio de la sesión de captura;
 * - [accuracyBucketM]: precisión estimada redondeada hacia arriba a múltiplos de
 *   [ACCURACY_BUCKET_M] metros (`null` si Android no la proporciona);
 * - [provider]: categoría del proveedor de ubicación;
 * - [source]: GPS real o ubicación simulada (proveedor de prueba de Android).
 */
data class LocationSample(
  val offsetMs: Long,
  val accuracyBucketM: Int?,
  val provider: ProviderCategory,
  val source: SampleSource,
)

enum class ProviderCategory { FUSED, GPS, NETWORK, OTHER }

enum class SampleSource { REAL, SIMULADA }

/** Redondeo de la precisión (A-04 pide precisión «redondeada»). Pendiente de confirmación del CTO. */
const val ACCURACY_BUCKET_M = 5

/** Precisión máxima representada; por encima se agrupa en este valor. */
const val ACCURACY_CAP_M = 5_000

object LocationSampleSanitizer {
  /**
   * Construye la medición permitida a partir de valores primitivos. Recibe solo los campos que
   * se pueden conservar; las coordenadas nunca llegan a esta función.
   */
  fun sanitize(
    locationElapsedRealtimeNanos: Long,
    sessionStartElapsedRealtimeNanos: Long,
    hasAccuracy: Boolean,
    accuracyMeters: Float,
    providerName: String?,
    isMock: Boolean,
  ): LocationSample {
    val offsetNanos = (locationElapsedRealtimeNanos - sessionStartElapsedRealtimeNanos).coerceAtLeast(0)
    return LocationSample(
      offsetMs = offsetNanos / 1_000_000,
      accuracyBucketM = if (hasAccuracy) bucketAccuracy(accuracyMeters) else null,
      provider = categorize(providerName),
      source = if (isMock) SampleSource.SIMULADA else SampleSource.REAL,
    )
  }

  fun bucketAccuracy(meters: Float): Int? {
    if (meters.isNaN() || meters < 0f) return null
    val bucket = (ceil(meters / ACCURACY_BUCKET_M).toInt() * ACCURACY_BUCKET_M).coerceAtLeast(ACCURACY_BUCKET_M)
    return bucket.coerceAtMost(ACCURACY_CAP_M)
  }

  fun categorize(providerName: String?): ProviderCategory = when (providerName?.lowercase()) {
    "fused" -> ProviderCategory.FUSED
    "gps" -> ProviderCategory.GPS
    "network" -> ProviderCategory.NETWORK
    else -> ProviderCategory.OTHER
  }
}

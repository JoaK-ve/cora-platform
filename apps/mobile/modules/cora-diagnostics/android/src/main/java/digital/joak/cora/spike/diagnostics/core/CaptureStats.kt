package digital.joak.cora.spike.diagnostics.core

/**
 * Métricas de cadencia de una sesión de captura (PT-04, PT-05, PT-06; umbral A-15 ≥ 90 %).
 *
 * - Muestras esperadas: `floor(duración / intervalo)`.
 * - Hueco: separación mayor que [GAP_FACTOR] × intervalo entre dos muestras consecutivas
 *   (contando el inicio de la sesión como punto de partida y el instante actual como final).
 */
data class CaptureStats(
  val expectedSamples: Long,
  val receivedSamples: Long,
  /** Porcentaje recibidas/esperadas (0–100, acotado), o `null` si aún no se espera ninguna. */
  val receivedPercent: Double?,
  val gapCount: Int,
  val maxGapMs: Long,
  /** `true` si ahora mismo se está dentro de un hueco (sin muestras recientes). */
  val inGapNow: Boolean,
)

const val GAP_FACTOR = 2

object CaptureStatsCalculator {
  fun compute(intervalMs: Long, elapsedMs: Long, sampleOffsetsMs: List<Long>): CaptureStats {
    require(intervalMs > 0) { "intervalMs debe ser positivo" }
    val elapsed = elapsedMs.coerceAtLeast(0)
    val expected = elapsed / intervalMs
    val sorted = sampleOffsetsMs.filter { it in 0..elapsed }.sorted()
    val threshold = intervalMs * GAP_FACTOR

    var gapCount = 0
    var maxGap = 0L
    var previous = 0L
    for (offset in sorted) {
      val delta = offset - previous
      if (delta > threshold) gapCount++
      if (delta > maxGap) maxGap = delta
      previous = offset
    }
    val trailing = elapsed - previous
    val inGapNow = trailing > threshold
    if (inGapNow) gapCount++
    if (trailing > maxGap) maxGap = trailing

    val received = sorted.size.toLong()
    val percent = if (expected == 0L) null else (received.toDouble() * 100.0 / expected).coerceAtMost(100.0)
    return CaptureStats(expected, received, percent, gapCount, maxGap, inGapNow)
  }
}

package digital.joak.cora.spike.diagnostics.core

/**
 * Referencia temporal con la que se calculan las muestras esperadas de una sesión (P-3,
 * investigación HF-03/HF-04).
 *
 * Una misma sesión puede medirse hasta tres instantes distintos. La interfaz debe saber cuál se
 * usó para no mezclar cifras:
 * - [HASTA_AHORA]: sesión en marcha; las esperadas crecen con el tiempo aunque no lleguen muestras.
 * - [HASTA_FIN_REGISTRADO]: sesión detenida con parada registrada; la cifra queda congelada.
 * - [HASTA_ULTIMA_MUESTRA]: sesión sin parada registrada que ya no está en marcha (proceso
 *   terminado). El fin real es desconocido: solo se puede contar hasta la última muestra.
 */
enum class SessionTimeBasis { HASTA_AHORA, HASTA_FIN_REGISTRADO, HASTA_ULTIMA_MUESTRA }

data class SessionTimeReference(val elapsedMs: Long, val basis: SessionTimeBasis)

object SessionTimeReferences {
  /**
   * Sesión en memoria (panel de captura). Si la sesión terminó ([endElapsedMs] no nulo), la
   * referencia queda congelada en ese instante (P-1); si no, avanza con [nowElapsedMs].
   */
  fun live(nowElapsedMs: Long, endElapsedMs: Long?): SessionTimeReference =
    if (endElapsedMs != null) {
      SessionTimeReference(endElapsedMs.coerceAtLeast(0), SessionTimeBasis.HASTA_FIN_REGISTRADO)
    } else {
      SessionTimeReference(nowElapsedMs.coerceAtLeast(0), SessionTimeBasis.HASTA_AHORA)
    }

  /**
   * Sesión guardada (lista de sesiones, P-2).
   *
   * @param ended la sesión tiene parada registrada en la base de datos.
   * @param endOffsetMs instante de la parada registrada, relativo al inicio.
   * @param runningElapsedMs tiempo transcurrido si esta sesión es la que está en marcha ahora.
   * @param lastSampleOffsetMs instante de la última muestra guardada, si hay alguna.
   */
  fun stored(
    ended: Boolean,
    endOffsetMs: Long?,
    runningElapsedMs: Long?,
    lastSampleOffsetMs: Long?,
  ): SessionTimeReference = when {
    ended && endOffsetMs != null ->
      SessionTimeReference(endOffsetMs.coerceAtLeast(0), SessionTimeBasis.HASTA_FIN_REGISTRADO)
    !ended && runningElapsedMs != null ->
      SessionTimeReference(runningElapsedMs.coerceAtLeast(0), SessionTimeBasis.HASTA_AHORA)
    else ->
      SessionTimeReference((lastSampleOffsetMs ?: 0L).coerceAtLeast(0), SessionTimeBasis.HASTA_ULTIMA_MUESTRA)
  }
}

package digital.joak.cora.spike.diagnostics.capture

import android.content.Context
import digital.joak.cora.spike.diagnostics.core.CaptureStatsCalculator
import digital.joak.cora.spike.diagnostics.core.LocationSample
import digital.joak.cora.spike.diagnostics.core.SessionTimeReferences
import digital.joak.cora.spike.diagnostics.data.CaptureSampleEntity
import digital.joak.cora.spike.diagnostics.data.CaptureSessionEntity
import digital.joak.cora.spike.diagnostics.data.SpikeDatabase
import java.util.concurrent.Executors

/**
 * Persistencia de las sesiones de captura (solo metadatos A-04), para poder ver tras un cierre
 * del proceso o un reinicio cuánto duró la captura y si terminó sin parada registrada.
 * Escribe en un hilo propio: nunca en el hilo principal ni bloqueando el callback de ubicación.
 */
object CaptureStore {
  private val executor = Executors.newSingleThreadExecutor { r -> Thread(r, "cora-capture-store") }

  @Volatile
  private var db: SpikeDatabase? = null

  @Volatile
  var lastPersistenceError: String? = null
    private set

  fun init(context: Context) {
    if (db == null) db = SpikeDatabase.get(context)
  }

  private fun write(block: (SpikeDatabase) -> Unit) {
    val database = db ?: return
    executor.execute {
      try {
        block(database)
      } catch (e: Exception) {
        lastPersistenceError = e.javaClass.simpleName
      }
    }
  }

  fun sessionStarted(id: String, intervalMs: Long, permissionLevel: String) = write {
    it.captureDao().insertSession(CaptureSessionEntity(id, intervalMs, permissionLevel, false, null, null))
  }

  fun sampleRecorded(sessionId: String, sample: LocationSample) = write {
    it.captureDao().insertSample(
      CaptureSampleEntity(
        sessionId = sessionId,
        offsetMs = sample.offsetMs,
        accuracyBucketM = sample.accuracyBucketM,
        provider = sample.provider.name,
        source = sample.source.name,
      ),
    )
  }

  fun sessionEnded(id: String, reason: String, endOffsetMs: Long) = write {
    it.captureDao().markEnded(id, reason, endOffsetMs)
  }

  /**
   * Sesiones recientes (bloqueante; llamar fuera del hilo principal). Una sesión sin cierre
   * registrado que no es la actual se marca `INTERRUMPIDA`: el proceso terminó sin parada.
   *
   * P-2: las esperadas se cuentan hasta ahora (sesión en marcha), hasta la parada registrada o, si
   * el fin real es desconocido, hasta la última muestra; `timeBasis` indica cuál.
   * P-5: `stoppedAgoMs` dice hace cuánto se detuvo la sesión, solo si se detuvo en este proceso.
   */
  fun recentSessions(limit: Int, live: CaptureRegistry.LiveTiming): List<Map<String, Any?>> {
    val database = db ?: return emptyList()
    val dao = database.captureDao()
    return dao.recentSessions(limit).map { s ->
      val offsets = dao.sampleOffsets(s.id)
      val isRunning = s.id == live.runningSessionId && !s.ended
      // Parada ya registrada en memoria cuya escritura en la base de datos aún está en cola.
      val endedInMemoryOnly = !s.ended && s.id == live.lastEndedSessionId
      val ended = s.ended || endedInMemoryOnly
      val reference = SessionTimeReferences.stored(
        ended = ended,
        endOffsetMs = s.endOffsetMs ?: if (endedInMemoryOnly) live.lastEndedOffsetMs else null,
        runningElapsedMs = if (isRunning) live.runningElapsedMs else null,
        lastSampleOffsetMs = offsets.lastOrNull(),
      )
      val stats = CaptureStatsCalculator.compute(s.intervalMs, reference.elapsedMs, offsets)
      val outcome = when {
        isRunning -> "EN_CURSO"
        s.ended -> s.endReason ?: "DESCONOCIDO"
        endedInMemoryOnly -> live.lastEndedReason ?: "DESCONOCIDO"
        else -> "INTERRUMPIDA"
      }
      val stoppedAgoMs = if (ended && s.id == live.lastEndedSessionId) live.lastEndedAgoMs else null
      mapOf(
        "id" to s.id,
        "intervalMs" to s.intervalMs.toDouble(),
        "permissionLevel" to s.permissionLevel,
        "outcome" to outcome,
        // Para sesiones interrumpidas, la duración conocida llega hasta la última muestra.
        "knownDurationMs" to reference.elapsedMs.toDouble(),
        "timeBasis" to reference.basis.name,
        "stoppedAgoMs" to stoppedAgoMs?.toDouble(),
        "receivedSamples" to stats.receivedSamples.toDouble(),
        "expectedSamples" to stats.expectedSamples.toDouble(),
        "receivedPercent" to stats.receivedPercent,
        "gapCount" to stats.gapCount,
        "maxGapMs" to stats.maxGapMs.toDouble(),
      )
    }
  }
}

package digital.joak.cora.spike.diagnostics.capture

import android.os.SystemClock
import digital.joak.cora.spike.diagnostics.core.CaptureStatsCalculator
import digital.joak.cora.spike.diagnostics.core.LocationSample
import digital.joak.cora.spike.diagnostics.core.PermissionLevel
import digital.joak.cora.spike.diagnostics.core.ServiceState
import digital.joak.cora.spike.diagnostics.core.StopReason
import java.util.UUID

/**
 * Estado en memoria de la captura, compartido entre el servicio y el módulo de Expo.
 *
 * Vive en el proceso de la app: si Android mata el proceso, este estado desaparece y la app
 * vuelve a arrancar con [ServiceState.DETENIDO]. Así nunca se muestra como activa una captura
 * que Android ha detenido (plan §3.2). Solo contiene metadatos permitidos por A-04.
 */
object CaptureRegistry {
  private const val MAX_SAMPLES = 50_000

  data class Session(
    val id: String,
    val intervalMs: Long,
    /** Inicio en `elapsedRealtimeNanos` (monotónico). Solo en memoria. */
    val startElapsedNanos: Long,
    val permissionLevelAtStart: PermissionLevel,
  )

  private val lock = Any()
  private var state: ServiceState = ServiceState.DETENIDO
  private var session: Session? = null
  private val samples = ArrayList<LocationSample>()
  private var permissionLevel: PermissionLevel = PermissionLevel.NINGUNO
  private var locationAvailable: Boolean? = null
  private var lastStopReason: StopReason? = null
  private var lastError: String? = null
  private var stopRequestedByUser = false

  @Volatile
  private var listener: ((String) -> Unit)? = null

  fun setListener(l: ((String) -> Unit)?) {
    listener = l
  }

  private fun notifyChange(kind: String) {
    try {
      listener?.invoke(kind)
    } catch (_: Throwable) {
      // El listener pertenece a la capa JS; un fallo allí no debe afectar a la captura.
    }
  }

  fun beginSession(intervalMs: Long, level: PermissionLevel): Session = synchronized(lock) {
    val s = Session(UUID.randomUUID().toString(), intervalMs, SystemClock.elapsedRealtimeNanos(), level)
    session = s
    samples.clear()
    permissionLevel = level
    locationAvailable = null
    lastStopReason = null
    lastError = null
    stopRequestedByUser = false
    state = ServiceState.INICIANDO
    s
  }.also {
    CaptureStore.sessionStarted(it.id, it.intervalMs, it.permissionLevelAtStart.name)
    notifyChange("state")
  }

  fun markActive() {
    synchronized(lock) { if (state == ServiceState.INICIANDO) state = ServiceState.ACTIVO }
    notifyChange("state")
  }

  fun markStopRequestedByUser() = synchronized(lock) {
    stopRequestedByUser = true
    if (state == ServiceState.ACTIVO || state == ServiceState.INICIANDO) state = ServiceState.DETENIENDO
  }.also { notifyChange("state") }

  fun addSample(sample: LocationSample) {
    val sessionId = synchronized(lock) {
      if (state != ServiceState.ACTIVO) return
      if (samples.size >= MAX_SAMPLES) samples.removeAt(0)
      samples.add(sample)
      session?.id
    } ?: return
    CaptureStore.sampleRecorded(sessionId, sample)
    notifyChange("sample")
  }

  fun setLocationAvailable(available: Boolean) {
    synchronized(lock) { locationAvailable = available }
    notifyChange("state")
  }

  fun setPermissionLevel(level: PermissionLevel) {
    synchronized(lock) { permissionLevel = level }
    notifyChange("state")
  }

  /** Registra la parada. Si nadie la pidió ni se indicó motivo, se atribuye al sistema. */
  fun endSession(reason: StopReason?, error: String? = null) {
    val ended = synchronized(lock) {
      val wasRunning = state != ServiceState.DETENIDO
      state = ServiceState.DETENIDO
      if (wasRunning || lastStopReason == null) {
        lastStopReason = reason ?: if (stopRequestedByUser) StopReason.USUARIO else StopReason.SISTEMA
      }
      if (error != null) lastError = error
      locationAvailable = null
      val s = session
      if (wasRunning && s != null) {
        Triple(s.id, lastStopReason!!.name, (SystemClock.elapsedRealtimeNanos() - s.startElapsedNanos) / 1_000_000)
      } else {
        null
      }
    }
    if (ended != null) CaptureStore.sessionEnded(ended.first, ended.second, ended.third)
    notifyChange("state")
  }

  fun currentSession(): Session? = synchronized(lock) { session }

  /** Id de la sesión solo si sigue en marcha. */
  fun runningSessionId(): String? = synchronized(lock) { if (state == ServiceState.DETENIDO) null else session?.id }

  /** Precisión redondeada y antigüedad de la última muestra (para el SOS de prueba), sin coordenadas. */
  fun lastSampleInfo(): Pair<Int?, Long>? = synchronized(lock) {
    val s = session ?: return@synchronized null
    val last = samples.lastOrNull() ?: return@synchronized null
    val elapsedMs = (SystemClock.elapsedRealtimeNanos() - s.startElapsedNanos) / 1_000_000
    last.accuracyBucketM to (elapsedMs - last.offsetMs).coerceAtLeast(0)
  }

  fun isStopRequestedByUser(): Boolean = synchronized(lock) { stopRequestedByUser }

  fun state(): ServiceState = synchronized(lock) { state }

  /** Instantánea serializable para la capa JS. Sin coordenadas. */
  fun snapshot(): Map<String, Any?> = synchronized(lock) {
    val s = session
    val nowNanos = SystemClock.elapsedRealtimeNanos()
    val base = mutableMapOf<String, Any?>(
      "state" to state.name,
      "lastStopReason" to lastStopReason?.name,
      "lastError" to lastError,
      "permissionLevel" to permissionLevel.name,
      "locationAvailable" to locationAvailable,
    )
    if (s == null) {
      base["session"] = null
      return@synchronized base
    }
    val elapsedMs = (nowNanos - s.startElapsedNanos) / 1_000_000
    val stats = CaptureStatsCalculator.compute(s.intervalMs, elapsedMs, samples.map { it.offsetMs })
    val last = samples.lastOrNull()
    base["session"] = mapOf(
      "id" to s.id,
      "intervalMs" to s.intervalMs.toDouble(),
      "elapsedMs" to elapsedMs.toDouble(),
      "permissionLevelAtStart" to s.permissionLevelAtStart.name,
      "expectedSamples" to stats.expectedSamples.toDouble(),
      "receivedSamples" to stats.receivedSamples.toDouble(),
      "receivedPercent" to stats.receivedPercent,
      "gapCount" to stats.gapCount,
      "maxGapMs" to stats.maxGapMs.toDouble(),
      "inGapNow" to stats.inGapNow,
      "simulatedSamples" to samples.count { it.source.name == "SIMULADA" },
      "lastSample" to last?.let {
        mapOf(
          "agoMs" to (elapsedMs - it.offsetMs).coerceAtLeast(0).toDouble(),
          "accuracyBucketM" to it.accuracyBucketM,
          "provider" to it.provider.name,
          "source" to it.source.name,
        )
      },
    )
    base
  }
}

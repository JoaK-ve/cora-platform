package digital.joak.cora.spike.diagnostics.sos

import android.content.Context
import android.os.SystemClock
import android.provider.Settings
import digital.joak.cora.spike.diagnostics.core.PayloadEnvelope
import digital.joak.cora.spike.diagnostics.core.QueueRecovery
import digital.joak.cora.spike.diagnostics.core.SimulatedLocations
import digital.joak.cora.spike.diagnostics.core.SosAge
import digital.joak.cora.spike.diagnostics.core.SosPayload
import digital.joak.cora.spike.diagnostics.core.SosPayloadCodec
import digital.joak.cora.spike.diagnostics.core.SosState
import digital.joak.cora.spike.diagnostics.core.SosStateMachine
import digital.joak.cora.spike.diagnostics.core.toDisplayMap
import digital.joak.cora.spike.diagnostics.data.SosEventEntity
import digital.joak.cora.spike.diagnostics.data.SosStateChangeEntity
import digital.joak.cora.spike.diagnostics.data.SpikeDatabase
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Cola local persistente de SOS de prueba (F-004, A-07, A-17).
 *
 * - Persiste antes de cualquier intento de envío: `LOCAL` (transacción confirmada) y después
 *   `PENDIENTE`.
 * - Nunca borra eventos. Los cambios de estado son compare-and-set y quedan en un historial.
 * - Mientras [TransmissionGate.ENABLED] sea `false` (A-08) no se transmite nada.
 * Debe usarse fuera del hilo principal.
 */
class SosRepository private constructor(private val context: Context) {
  private val db = SpikeDatabase.get(context)
  private val dao = db.sosDao()
  private val envelope = PayloadEnvelope { KeystoreKeys.payloadKey() }
  private val recovered = AtomicBoolean(false)

  data class LastCaptureInfo(val accuracyBucketM: Int?, val ageMs: Long)

  /** Crea un SOS de prueba. Con [simulated] lleva un punto ficticio; sin él, solo metadatos. */
  fun createTestSos(simulated: Boolean, lastCapture: LastCaptureInfo?): Map<String, Any?> {
    ensureRecovered()
    val id = UUID.randomUUID().toString()
    val now = System.currentTimeMillis()
    val elapsed = SystemClock.elapsedRealtime()
    val boot = bootCount()
    val payload = SosPayload(
      test = true,
      hadPosition = lastCapture != null,
      accuracyBucketM = lastCapture?.accuracyBucketM,
      positionAgeMs = lastCapture?.ageMs,
      simulated = if (simulated) SimulatedLocations.pick(dao.count()) else null,
    )
    val sealed = envelope.seal(SosPayloadCodec.encode(payload), id.toByteArray(Charsets.UTF_8))
    val entity = SosEventEntity(
      id = id,
      idempotencyKey = UUID.randomUUID().toString(),
      state = SosState.LOCAL.name,
      isTest = true,
      createdAtDeviceMs = now,
      createdElapsedMs = elapsed,
      createdBootCount = boot,
      attempts = 0,
      lastErrorCode = null,
      serverReceivedAt = null,
      updatedAtDeviceMs = now,
      payload = sealed,
    )
    db.runInTransaction(Runnable {
      dao.insertEvent(entity)
      dao.insertChange(change(id, null, SosState.LOCAL, "creado en el teléfono"))
    })
    // Encolado: esperando envío. El envío está bloqueado por A-08, así que permanece aquí.
    transition(id, SosState.LOCAL, SosState.PENDIENTE, "encolado; envío bloqueado (A-08)")
    return list().first { it["id"] == id }
  }

  /** Lista todos los eventos (nunca filtra ni borra), con la etiqueta ANTIGUO calculada ahora. */
  fun list(): List<Map<String, Any?>> {
    ensureRecovered()
    val nowWall = System.currentTimeMillis()
    val nowElapsed = SystemClock.elapsedRealtime()
    val nowBoot = bootCount()
    return dao.all().map { e -> toView(e, nowWall, nowElapsed, nowBoot) }
  }

  fun summary(): Map<String, Any?> {
    val events = list()
    val counts = SosState.values().associate { s -> s.name to events.count { it["state"] == s.name } }
    return mapOf(
      "total" to events.size,
      "byState" to counts,
      "antiguos" to events.count { it["antiguo"] == true },
      "transmissionEnabled" to TransmissionGate.ENABLED,
      "transmissionBlockedReason" to if (TransmissionGate.ENABLED) null else TransmissionGate.REASON,
      "keyProtection" to KeystoreKeys.protectionLevel(),
    )
  }

  /** PT-13/PT-14: al reabrir, LOCAL y ENVIANDO vuelven a PENDIENTE. Una vez por proceso. */
  fun ensureRecovered() {
    if (!recovered.compareAndSet(false, true)) return
    val candidates = dao.inStates(listOf(SosState.LOCAL.name, SosState.ENVIANDO.name))
    for (e in candidates) {
      val from = SosState.valueOf(e.state)
      val to = QueueRecovery.recoveryTarget(from) ?: continue
      casWithHistory(e.id, from, to, "recuperado al reabrir la app")
    }
  }

  private fun transition(id: String, from: SosState, to: SosState, reason: String) {
    SosStateMachine.requireTransition(from, to)
    casWithHistory(id, from, to, reason)
  }

  private fun casWithHistory(id: String, from: SosState, to: SosState, reason: String) {
    db.runInTransaction(Runnable {
      val changed = dao.compareAndSetState(id, from.name, to.name, System.currentTimeMillis(), 0, null)
      if (changed == 1) dao.insertChange(change(id, from, to, reason))
    })
  }

  private fun change(id: String, from: SosState?, to: SosState, reason: String) = SosStateChangeEntity(
    eventId = id,
    fromState = from?.name,
    toState = to.name,
    atDeviceMs = System.currentTimeMillis(),
    atElapsedMs = SystemClock.elapsedRealtime(),
    bootCount = bootCount(),
    reason = reason,
  )

  private fun toView(e: SosEventEntity, nowWall: Long, nowElapsed: Long, nowBoot: Int?): Map<String, Any?> {
    val state = SosState.valueOf(e.state)
    val age = SosAge.ageMs(e.createdAtDeviceMs, e.createdElapsedMs, e.createdBootCount, nowWall, nowElapsed, nowBoot)
    val payload = try {
      SosPayloadCodec.decode(envelope.open(e.payload, e.id.toByteArray(Charsets.UTF_8)))
    } catch (_: Exception) {
      null
    }
    return mapOf(
      "id" to e.id,
      "idempotencyKey" to e.idempotencyKey,
      "state" to state.name,
      "antiguo" to SosAge.isAntiguo(state, age),
      "test" to e.isTest,
      "createdAtDeviceMs" to e.createdAtDeviceMs.toDouble(),
      "ageMs" to age?.toDouble(),
      "createdBootCount" to e.createdBootCount,
      "attempts" to e.attempts,
      "lastErrorCode" to e.lastErrorCode,
      "serverReceivedAt" to e.serverReceivedAt,
      "stateChanges" to dao.changeCount(e.id),
      "payloadReadable" to (payload != null),
      "payload" to payload?.let {
        mapOf(
          "hadPosition" to it.hadPosition,
          "accuracyBucketM" to it.accuracyBucketM,
          "positionAgeMs" to it.positionAgeMs?.toDouble(),
          "simulated" to it.simulated?.toDisplayMap(),
        )
      },
    )
  }

  private fun bootCount(): Int? = try {
    Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT)
  } catch (_: Settings.SettingNotFoundException) {
    null
  }

  companion object {
    @Volatile
    private var instance: SosRepository? = null

    fun get(context: Context): SosRepository = instance ?: synchronized(this) {
      instance ?: SosRepository(context.applicationContext).also { instance = it }
    }
  }
}

package digital.joak.cora.spike.diagnostics.data

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

/**
 * Evento SOS de prueba. Los metadatos de cola van en claro para poder consultarlos; el contenido
 * sensible ([payload]) va cifrado con AES-GCM y clave de Android Keystore (A-07).
 */
@Entity(tableName = "sos_events", indices = [Index(value = ["idempotency_key"], unique = true)])
data class SosEventEntity(
  @PrimaryKey val id: String,
  @ColumnInfo(name = "idempotency_key") val idempotencyKey: String,
  val state: String,
  @ColumnInfo(name = "is_test") val isTest: Boolean,
  /** Hora del dispositivo al crear (A-17 la pide para investigar). */
  @ColumnInfo(name = "created_at_device_ms") val createdAtDeviceMs: Long,
  /** Tiempo monotónico al crear (`elapsedRealtime`). */
  @ColumnInfo(name = "created_elapsed_ms") val createdElapsedMs: Long,
  @ColumnInfo(name = "created_boot_count") val createdBootCount: Int?,
  val attempts: Int,
  @ColumnInfo(name = "last_error_code") val lastErrorCode: String?,
  @ColumnInfo(name = "server_received_at") val serverReceivedAt: String?,
  @ColumnInfo(name = "updated_at_device_ms") val updatedAtDeviceMs: Long,
  @ColumnInfo(name = "payload", typeAffinity = ColumnInfo.BLOB) val payload: ByteArray,
) {
  override fun equals(other: Any?): Boolean = other is SosEventEntity && other.id == id
  override fun hashCode(): Int = id.hashCode()
}

/** Historial inmutable de cambios de estado (solo inserciones). */
@Entity(tableName = "sos_state_changes", indices = [Index(value = ["event_id"])])
data class SosStateChangeEntity(
  @PrimaryKey(autoGenerate = true) val id: Long = 0,
  @ColumnInfo(name = "event_id") val eventId: String,
  @ColumnInfo(name = "from_state") val fromState: String?,
  @ColumnInfo(name = "to_state") val toState: String,
  @ColumnInfo(name = "at_device_ms") val atDeviceMs: Long,
  @ColumnInfo(name = "at_elapsed_ms") val atElapsedMs: Long,
  @ColumnInfo(name = "boot_count") val bootCount: Int?,
  val reason: String,
)

/** Sesión de captura. Sin hora absoluta de inicio (A-04; pendiente de confirmación del CTO). */
@Entity(tableName = "capture_sessions")
data class CaptureSessionEntity(
  @PrimaryKey val id: String,
  @ColumnInfo(name = "interval_ms") val intervalMs: Long,
  @ColumnInfo(name = "permission_level") val permissionLevel: String,
  val ended: Boolean,
  @ColumnInfo(name = "end_reason") val endReason: String?,
  @ColumnInfo(name = "end_offset_ms") val endOffsetMs: Long?,
)

/** Medición técnica permitida por A-04. Sin coordenadas ni hora absoluta. */
@Entity(tableName = "capture_samples", indices = [Index(value = ["session_id"])])
data class CaptureSampleEntity(
  @PrimaryKey(autoGenerate = true) val id: Long = 0,
  @ColumnInfo(name = "session_id") val sessionId: String,
  @ColumnInfo(name = "offset_ms") val offsetMs: Long,
  @ColumnInfo(name = "accuracy_bucket_m") val accuracyBucketM: Int?,
  val provider: String,
  val source: String,
)

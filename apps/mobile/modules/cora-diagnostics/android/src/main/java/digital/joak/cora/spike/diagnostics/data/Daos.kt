package digital.joak.cora.spike.diagnostics.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query

/**
 * Acceso a la cola SOS. A propósito NO hay operaciones de borrado: la cola nunca elimina un
 * evento (plan §3.2). Un test estático falla si aparece `@Delete` o `DELETE FROM`.
 */
@Dao
interface SosDao {
  @Insert(onConflict = OnConflictStrategy.ABORT)
  fun insertEvent(event: SosEventEntity)

  @Insert(onConflict = OnConflictStrategy.ABORT)
  fun insertChange(change: SosStateChangeEntity)

  /** Cambio de estado condicionado al estado esperado (compare-and-set). Devuelve filas afectadas. */
  @Query(
    "UPDATE sos_events SET state = :to, updated_at_device_ms = :nowMs, " +
      "attempts = attempts + :attemptIncrement, last_error_code = :errorCode " +
      "WHERE id = :id AND state = :from",
  )
  fun compareAndSetState(id: String, from: String, to: String, nowMs: Long, attemptIncrement: Int, errorCode: String?): Int

  @Query("SELECT * FROM sos_events ORDER BY created_at_device_ms DESC")
  fun all(): List<SosEventEntity>

  @Query("SELECT * FROM sos_events WHERE state IN (:states)")
  fun inStates(states: List<String>): List<SosEventEntity>

  @Query("SELECT COUNT(*) FROM sos_events")
  fun count(): Long

  @Query("SELECT COUNT(*) FROM sos_state_changes WHERE event_id = :eventId")
  fun changeCount(eventId: String): Int
}

@Dao
interface CaptureDao {
  @Insert(onConflict = OnConflictStrategy.ABORT)
  fun insertSession(session: CaptureSessionEntity)

  @Insert
  fun insertSample(sample: CaptureSampleEntity)

  @Query("UPDATE capture_sessions SET ended = 1, end_reason = :reason, end_offset_ms = :endOffsetMs WHERE id = :id AND ended = 0")
  fun markEnded(id: String, reason: String, endOffsetMs: Long): Int

  @Query("SELECT * FROM capture_sessions ORDER BY rowid DESC LIMIT :limit")
  fun recentSessions(limit: Int): List<CaptureSessionEntity>

  @Query("SELECT offset_ms FROM capture_samples WHERE session_id = :sessionId ORDER BY offset_ms")
  fun sampleOffsets(sessionId: String): List<Long>
}

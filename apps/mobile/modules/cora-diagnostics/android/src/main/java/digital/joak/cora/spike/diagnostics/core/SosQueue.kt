package digital.joak.cora.spike.diagnostics.core

/**
 * Estados de transmisión de un SOS de prueba (plan §4, C-011).
 *
 * `RECIBIDO_SERVIDOR` solo significa que el servidor de pruebas confirmó el mismo identificador;
 * nunca que una persona lo haya recibido, leído o atendido. No existen estados de entrega humana.
 */
enum class SosState { LOCAL, PENDIENTE, ENVIANDO, RECIBIDO_SERVIDOR, FALLIDO }

/** Máquina de estados de la cola. Ninguna transición borra un evento. */
object SosStateMachine {
  private val allowed: Map<SosState, Set<SosState>> = mapOf(
    SosState.LOCAL to setOf(SosState.PENDIENTE),
    SosState.PENDIENTE to setOf(SosState.ENVIANDO),
    // Tiempo agotado o error reintentable: vuelve a PENDIENTE. 4xx de validación: FALLIDO.
    // RECIBIDO_SERVIDOR exige un acuse válido (ver [ReceiptValidator]).
    SosState.ENVIANDO to setOf(SosState.PENDIENTE, SosState.RECIBIDO_SERVIDOR, SosState.FALLIDO),
    SosState.RECIBIDO_SERVIDOR to emptySet(),
    SosState.FALLIDO to emptySet(),
  )

  fun canTransition(from: SosState, to: SosState): Boolean = allowed[from]?.contains(to) == true

  fun requireTransition(from: SosState, to: SosState) {
    require(canTransition(from, to)) { "Transición no permitida: $from → $to" }
  }

  /** Estados terminales: el evento ya no se reintenta, pero se conserva y se muestra. */
  fun isTerminal(state: SosState): Boolean = allowed[state].isNullOrEmpty()
}

/** Acuse de recibo del servidor de pruebas (cuando A-08 lo permita). */
data class ServerReceipt(val eventId: String, val idempotencyKey: String, val receivedAtServer: String?)

object ReceiptValidator {
  /**
   * PT-15: solo se acepta `RECIBIDO_SERVIDOR` si el acuse corresponde exactamente al mismo
   * identificador y clave de idempotencia del evento.
   */
  fun isValidFor(eventId: String, idempotencyKey: String, receipt: ServerReceipt?): Boolean =
    receipt != null && receipt.eventId == eventId && receipt.idempotencyKey == idempotencyKey
}

/** Recuperación al reabrir la app tras un cierre del proceso o un reinicio (PT-13, PT-14). */
object QueueRecovery {
  /**
   * - `LOCAL`: el evento se guardó pero el proceso murió antes de encolarlo → `PENDIENTE`.
   * - `ENVIANDO`: el resultado del intento es desconocido → `PENDIENTE` (la idempotencia del
   *   servidor evita duplicados al reintentar).
   * - El resto no cambia. Nada se borra.
   */
  fun recoveryTarget(state: SosState): SosState? = when (state) {
    SosState.LOCAL, SosState.ENVIANDO -> SosState.PENDIENTE
    else -> null
  }
}

/** Etiqueta `ANTIGUO` (A-17): solo en pruebas, solo `PENDIENTE`, > 24 h, nunca borra. */
object SosAge {
  const val ANTIGUO_AFTER_MS = 24L * 60 * 60 * 1000

  /**
   * Antigüedad del evento. Con el mismo contador de arranques se usa el reloj monotónico
   * (inmune a cambios de hora); tras un reinicio se usa la hora del dispositivo.
   * Devuelve `null` si no se puede calcular de forma fiable (reloj hacia atrás).
   */
  fun ageMs(
    createdWallMs: Long,
    createdElapsedMs: Long,
    createdBootCount: Int?,
    nowWallMs: Long,
    nowElapsedMs: Long,
    nowBootCount: Int?,
  ): Long? {
    val sameBoot = createdBootCount != null && createdBootCount == nowBootCount && nowElapsedMs >= createdElapsedMs
    val age = if (sameBoot) nowElapsedMs - createdElapsedMs else nowWallMs - createdWallMs
    return if (age >= 0) age else null
  }

  fun isAntiguo(state: SosState, ageMs: Long?): Boolean =
    state == SosState.PENDIENTE && ageMs != null && ageMs > ANTIGUO_AFTER_MS
}

/** Resultado de un intento de envío (para cuando A-08 lo permita; hoy no hay transporte). */
sealed interface SendOutcome {
  data class Acknowledged(val receipt: ServerReceipt) : SendOutcome
  object Timeout : SendOutcome
  object NetworkUnavailable : SendOutcome
  data class ServerError(val httpStatus: Int) : SendOutcome
  data class ValidationRejected(val httpStatus: Int) : SendOutcome
}

/**
 * Regla de decisión tras un intento: un error de red, un tiempo agotado, un 5xx o un acuse que no
 * corresponde al evento NUNCA borran el evento ni lo marcan recibido: vuelve a `PENDIENTE`.
 * Solo un rechazo de validación (4xx) lo deja en `FALLIDO`, visible y conservado.
 */
object SendResultPolicy {
  data class Decision(val next: SosState, val errorCode: String?)

  fun decide(eventId: String, idempotencyKey: String, outcome: SendOutcome): Decision = when (outcome) {
    is SendOutcome.Acknowledged ->
      if (ReceiptValidator.isValidFor(eventId, idempotencyKey, outcome.receipt)) {
        Decision(SosState.RECIBIDO_SERVIDOR, null)
      } else {
        Decision(SosState.PENDIENTE, "ACUSE_NO_COINCIDE")
      }
    SendOutcome.Timeout -> Decision(SosState.PENDIENTE, "TIEMPO_AGOTADO")
    SendOutcome.NetworkUnavailable -> Decision(SosState.PENDIENTE, "SIN_RED")
    is SendOutcome.ServerError -> Decision(SosState.PENDIENTE, "HTTP_${outcome.httpStatus}")
    is SendOutcome.ValidationRejected ->
      if (outcome.httpStatus in 400..499) {
        Decision(SosState.FALLIDO, "HTTP_${outcome.httpStatus}")
      } else {
        Decision(SosState.PENDIENTE, "HTTP_${outcome.httpStatus}")
      }
  }
}

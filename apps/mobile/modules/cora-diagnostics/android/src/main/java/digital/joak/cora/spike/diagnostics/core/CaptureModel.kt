package digital.joak.cora.spike.diagnostics.core

/** Estado real del servicio de captura según el propio servicio (no según la notificación). */
enum class ServiceState { DETENIDO, INICIANDO, ACTIVO, DETENIENDO }

/** Motivo de la última parada. Se muestra en pantalla; nunca se oculta. */
enum class StopReason {
  /** El usuario pulsó «Detener» en la app o en la notificación. */
  USUARIO,
  /** Android retiró el permiso de ubicación con la captura activa. */
  PERMISO_RETIRADO,
  /** No se pudo iniciar (permiso, restricción de Android 12+/14+ u otra excepción). */
  FALLO_AL_INICIAR,
  /** El sistema destruyó el servicio sin petición del usuario. */
  SISTEMA,
}

/** Nivel de permiso con el que se está capturando. */
enum class PermissionLevel { PRECISA, APROXIMADA, NINGUNO }

object PermissionPolicy {
  fun level(fine: Boolean, coarse: Boolean): PermissionLevel = when {
    fine -> PermissionLevel.PRECISA
    coarse -> PermissionLevel.APROXIMADA
    else -> PermissionLevel.NINGUNO
  }

  /** Plan §2.2: para la prueba se exigen las notificaciones concedidas. */
  fun canStart(level: PermissionLevel, notificationsGranted: Boolean): Boolean =
    level != PermissionLevel.NINGUNO && notificationsGranted
}

/** Intervalos de captura que la app permite elegir. */
object CaptureIntervals {
  val ALLOWED_SECONDS = listOf(10, 30, 60)
  const val DEFAULT_SECONDS = 30

  fun validate(seconds: Int): Int {
    require(seconds in ALLOWED_SECONDS) { "Intervalo no permitido: $seconds s" }
    return seconds
  }
}

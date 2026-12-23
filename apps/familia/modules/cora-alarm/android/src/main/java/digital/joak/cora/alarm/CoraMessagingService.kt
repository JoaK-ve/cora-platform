package digital.joak.cora.alarm

import android.content.Intent
import android.util.Log
import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.service.ExpoFirebaseMessagingService

/**
 * Recibe los avisos de Firebase en lugar del servicio de expo-notifications (lo sustituye en el
 * manifiesto de las dos apps, ver plugins/withCoraAndroid.cjs) y, si el mensaje es la alarma de un
 * SOS (`cora_receipt` = "1"), abre la alarma a pantalla completa aquí mismo, en código nativo,
 * sin esperar a que arranque el JavaScript de la app. Después pasa el mensaje a expo-notifications
 * como siempre (confirmación de entrega, avisos normales y token).
 */
class CoraMessagingService : ExpoFirebaseMessagingService() {
  /**
   * Familia, 0.10.0: tras «Cerrar sesión» este móvil no enseña nada, aunque el servidor todavía no lo
   * sepa (se cerró sin conexión). Se corta aquí porque los avisos visibles los pinta la librería de
   * Google sin pasar por `onMessageReceived` cuando la app no está abierta.
   */
  override fun handleIntent(intent: Intent) {
    if (intent.action == "com.google.android.c2dm.intent.RECEIVE" && SosAlarm.isSignedOut(this)) {
      SosAlarm.log(this, "aviso descartado: sesión cerrada en este móvil")
      Log.i("CoraAlarm", "aviso descartado: sesión cerrada")
      return
    }
    super.handleIntent(intent)
  }

  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    val d = remoteMessage.data
    // Otro familiar atiende o se resolvió/canceló: fuera la pantalla roja de esa alerta.
    d["cora_dismiss"]?.let { id ->
      if (UUID.matches(id)) {
        SosAlarm.dismiss(this, id)
        SosAlarm.log(this, "alarma quitada: la atiende otro familiar o ya terminó ($id)")
      }
    }
    if (d["cora_receipt"] == "1") {
      val alertId = d["alert_id"].orEmpty()
      if (UUID.matches(alertId)) {
        try {
          SosAlarm.show(
            this,
            alertId,
            clip(d["title"], "🆘 SOS en CORA"),
            clip(d["body"], "Abre CORA para ver dónde está."),
            via = "aviso nativo, prioridad ${priorityName(remoteMessage)}",
            personId = d["person_id"]?.takeIf { UUID.matches(it) },
          )
        } catch (e: Exception) {
          SosAlarm.log(this, "aviso nativo recibido · error ${e.javaClass.simpleName}")
        }
      }
    }
    // Medicación (0.9.0, solo Protegido): pauta cambiada en Familia o aviso de respaldo a la hora.
    d["cora_med"]?.let { json ->
      try {
        MedAlarm.log(this, "aviso del servidor recibido (${d["kind"]}, prioridad ${priorityName(remoteMessage)})")
        when (d["kind"]) {
          "med_sync" -> MedAlarm.upsert(this, json)
          "med_ask" -> MedAlarm.fireFromServer(this, json)
        }
      } catch (e: Exception) {
        MedAlarm.log(this, "aviso del servidor · error ${e.javaClass.simpleName}")
      }
    }
    super.onMessageReceived(remoteMessage)
  }

  private fun clip(v: String?, fallback: String) =
    v?.trim()?.takeIf { it.isNotEmpty() }?.take(120) ?: fallback

  private fun priorityName(m: RemoteMessage) =
    when (m.priority) {
      RemoteMessage.PRIORITY_HIGH -> "alta"
      RemoteMessage.PRIORITY_NORMAL -> "NORMAL (Android la rebajó)"
      else -> "desconocida"
    }

  private companion object {
    val UUID = Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
  }
}

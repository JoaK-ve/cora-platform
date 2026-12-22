package digital.joak.cora.alarm

import android.content.Context
import android.content.Intent
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

/**
 * Tras «Ya la tomé» con la app cerrada: arranca el JavaScript de la app sin pantalla para enviar la
 * confirmación (src/meds/medSync.native.ts). Si no puede, se envía con la próxima posición o al
 * abrir la app: la confirmación ya está guardada en el teléfono.
 */
class MedAnswerService : HeadlessJsTaskService() {
  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig =
    HeadlessJsTaskConfig("CoraMedAnswer", Arguments.createMap(), 45_000, true)

  companion object {
    fun start(context: Context) {
      try {
        context.startService(Intent(context, MedAnswerService::class.java))
        acquireWakeLockNow(context)
      } catch (e: Exception) {
        MedAlarm.log(context, "envío aplazado (${e.javaClass.simpleName})")
      }
    }
  }
}

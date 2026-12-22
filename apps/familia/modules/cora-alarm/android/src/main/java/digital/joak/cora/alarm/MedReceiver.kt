package digital.joak.cora.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Alarmas de medicación, botones del aviso y lo que obliga a volver a poner las alarmas. */
class MedReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val slot = intent.getStringExtra(MedAlarm.EXTRA_SLOT).orEmpty()
    try {
      when (intent.action) {
        MedAlarm.ACTION_FIRE -> {
          MedAlarm.fire(context, slot, MedAlarm.itemsFor(context, slot), "alarma del móvil")
          MedAlarm.scheduleNext(context)
        }
        MedAlarm.ACTION_AGAIN -> MedAlarm.onAgain(context, slot)
        MedAlarm.ACTION_SNOOZE -> MedAlarm.snooze(context, slot)
        MedAlarm.ACTION_TAKEN -> {
          MedAlarm.answer(context, slot)
          MedAnswerService.start(context)
        }
        Intent.ACTION_BOOT_COMPLETED -> MedAlarm.restore(context, catchUp = true)
        Intent.ACTION_MY_PACKAGE_REPLACED,
        Intent.ACTION_TIME_CHANGED,
        Intent.ACTION_TIMEZONE_CHANGED -> MedAlarm.restore(context, catchUp = false)
      }
    } catch (e: Exception) {
      MedAlarm.log(context, "error ${e.javaClass.simpleName} en ${intent.action?.substringAfterLast('.')}")
    }
  }
}

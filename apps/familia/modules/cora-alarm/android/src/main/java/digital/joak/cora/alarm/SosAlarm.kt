package digital.joak.cora.alarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build

/**
 * Aviso SOS a pantalla completa en CORA Familia.
 *
 * Sustituye a la notificación normal de FCM (misma etiqueta = id de la alerta, id 0) por una con
 * `fullScreenIntent`: con el teléfono bloqueado o la pantalla apagada abre [SosAlarmActivity];
 * con el teléfono en uso aparece como aviso flotante. Si Android no permite la pantalla completa,
 * queda como aviso flotante con sonido de alarma.
 */
object SosAlarm {
  const val CHANNEL = "sos-alarm"
  const val EXTRA_ALERT = "cora.alert_id"
  const val EXTRA_TITLE = "cora.title"
  const val EXTRA_BODY = "cora.body"

  fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = context.getSystemService(NotificationManager::class.java)
    if (nm.getNotificationChannel(CHANNEL) != null) return
    val channel = NotificationChannel(CHANNEL, "SOS a pantalla completa", NotificationManager.IMPORTANCE_HIGH)
    channel.description = "Alerta SOS como una llamada entrante"
    channel.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    channel.enableVibration(true)
    channel.vibrationPattern = longArrayOf(0, 600, 300, 600, 300, 1200)
    channel.setBypassDnd(true)
    channel.setSound(
      RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
      AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build(),
    )
    nm.createNotificationChannel(channel)
  }

  fun canFullScreen(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < 34) return true
    return context.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()
  }

  private fun flags() = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

  fun openAppIntent(context: Context): Intent? =
    context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }

  fun show(context: Context, alertId: String, title: String, body: String) {
    ensureChannel(context)
    val code = alertId.hashCode()
    val full = Intent(context, SosAlarmActivity::class.java).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)
      putExtra(EXTRA_ALERT, alertId)
      putExtra(EXTRA_TITLE, title)
      putExtra(EXTRA_BODY, body)
    }
    val fullPi = PendingIntent.getActivity(context, code, full, flags())
    val open = openAppIntent(context)
    val openPi = open?.let { PendingIntent.getActivity(context, code + 1, it, flags()) }
    val builder =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(context, CHANNEL)
      else @Suppress("DEPRECATION") Notification.Builder(context).setPriority(Notification.PRIORITY_MAX)
    val icon = context.applicationInfo.icon.takeIf { it != 0 } ?: android.R.drawable.ic_dialog_alert
    val n = builder
      .setSmallIcon(icon)
      .setContentTitle(title)
      .setContentText(body)
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setAutoCancel(true)
      .setFullScreenIntent(fullPi, true)
      .apply { if (openPi != null) setContentIntent(openPi) }
      .build()
    context.getSystemService(NotificationManager::class.java).notify(alertId, 0, n)
  }

  fun dismiss(context: Context, alertId: String) {
    context.getSystemService(NotificationManager::class.java).cancel(alertId, 0)
  }
}

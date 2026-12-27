package digital.joak.cora.spike.diagnostics.capture

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build

/**
 * Notificación del servicio en primer plano. Android la exige para iniciar el servicio, pero su
 * visibilidad no está garantizada (C-013): la app nunca la usa como prueba de que el servicio
 * siga capturando. No muestra coordenadas.
 */
object CaptureNotification {
  const val CHANNEL_ID = "cora_spike_capture"
  const val NOTIFICATION_ID = 4101

  fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(NotificationManager::class.java) ?: return
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return
    val channel = NotificationChannel(CHANNEL_ID, "Captura de prueba", NotificationManager.IMPORTANCE_LOW).apply {
      description = "Indica que la prueba técnica de CORA está midiendo la captura de ubicación."
      setShowBadge(false)
    }
    manager.createNotificationChannel(channel)
  }

  fun build(context: Context, intervalSeconds: Long): Notification {
    ensureChannel(context)
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
    val openApp = launch?.let {
      PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    val stopIntent = Intent(context, LocationCaptureService::class.java).setAction(LocationCaptureService.ACTION_STOP)
    val stop = PendingIntent.getService(
      context, 1, stopIntent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(context, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(context)
    }
    return builder
      .setSmallIcon(android.R.drawable.ic_menu_mylocation)
      .setContentTitle("CORA · prueba técnica")
      .setContentText("Midiendo la captura cada $intervalSeconds s. No se guardan coordenadas.")
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setCategory(Notification.CATEGORY_SERVICE)
      .apply { if (openApp != null) setContentIntent(openApp) }
      .addAction(Notification.Action.Builder(null, "Detener", stop).build())
      .build()
  }
}

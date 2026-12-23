package digital.joak.cora.alarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.os.Build
import android.provider.Settings
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Aviso SOS a pantalla completa en CORA Familia.
 *
 * Sustituye a la notificación normal de FCM (misma etiqueta = id de la alerta, id 0) por una con
 * `fullScreenIntent`: con el teléfono bloqueado o la pantalla apagada abre [SosAlarmActivity];
 * con el teléfono en uso aparece como aviso flotante. Si Android no permite la pantalla completa,
 * queda como aviso flotante con sonido de alarma.
 */
object SosAlarm {
  // 0.8.2: canal nuevo con el sonido propio de CORA (Android no deja cambiar el sonido de un canal
  // ya creado). El antiguo «sos-alarm» se borra al crear este.
  const val CHANNEL = "sos-alarm-2"
  private const val OLD_CHANNEL = "sos-alarm"

  /** Sonido propio de la alarma (res/raw/cora_sos.ogg: tres pitidos agudos y una pausa). */
  fun soundUri(context: Context): android.net.Uri =
    android.net.Uri.parse("android.resource://${context.packageName}/${R.raw.cora_sos}")
  const val EXTRA_ALERT = "cora.alert_id"
  const val EXTRA_TITLE = "cora.title"
  const val EXTRA_BODY = "cora.body"
  const val EXTRA_PERSON = "cora.person_id"

  private val SAFE_ID = Regex("^[0-9a-fA-F-]{36}$")

  /** Foto de la persona protegida guardada por la app (Familia la guarda al cargar la familia). */
  fun avatarFile(context: Context, personId: String?): java.io.File? {
    if (personId == null || !SAFE_ID.matches(personId)) return null
    return java.io.File(java.io.File(context.filesDir, "cora_avatars"), "$personId.jpg")
  }

  fun saveAvatar(context: Context, personId: String, base64: String?) {
    val f = avatarFile(context, personId) ?: return
    if (base64.isNullOrEmpty()) {
      f.delete()
      return
    }
    f.parentFile?.mkdirs()
    f.writeBytes(android.util.Base64.decode(base64, android.util.Base64.DEFAULT))
  }

  fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = context.getSystemService(NotificationManager::class.java)
    if (nm.getNotificationChannel(OLD_CHANNEL) != null) nm.deleteNotificationChannel(OLD_CHANNEL)
    if (nm.getNotificationChannel(CHANNEL) != null) return
    val channel = NotificationChannel(CHANNEL, "SOS a pantalla completa", NotificationManager.IMPORTANCE_HIGH)
    channel.description = "Alerta SOS como una llamada entrante"
    channel.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    channel.enableVibration(true)
    channel.vibrationPattern = longArrayOf(0, 600, 300, 600, 300, 1200)
    channel.setBypassDnd(true)
    channel.setSound(
      soundUri(context),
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

  /** Familia: la persona cerró sesión aquí. Se guarda al momento (commit) y se quita al entrar. */
  fun setSignedOut(context: Context, value: Boolean) {
    context.getSharedPreferences("cora_alarm", Context.MODE_PRIVATE).edit().putBoolean("signed_out", value).commit()
  }

  fun isSignedOut(context: Context): Boolean =
    context.getSharedPreferences("cora_alarm", Context.MODE_PRIVATE).getBoolean("signed_out", false)

  /** Registro del último intento (se ve en Familia → Círculo → Diagnóstico). */
  fun log(context: Context, msg: String) {
    val at = SimpleDateFormat("HH:mm:ss", Locale.ROOT).format(Date())
    context.getSharedPreferences("cora_alarm", Context.MODE_PRIVATE).edit().putString("log", "$at $msg").apply()
  }

  fun lastLog(context: Context): String =
    context.getSharedPreferences("cora_alarm", Context.MODE_PRIVATE).getString("log", null) ?: "sin intentos"

  fun canOverlay(context: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(context)

  private fun tag(alertId: String) = "alarm:$alertId"

  fun show(
    context: Context,
    alertId: String,
    title: String,
    body: String,
    via: String = "JavaScript de la app",
    personId: String? = null,
  ) {
    // El aviso nativo y el JavaScript de la app pueden pedir la misma alarma: se abre una vez.
    val prefs = context.getSharedPreferences("cora_alarm", Context.MODE_PRIVATE)
    val now = System.currentTimeMillis()
    if (via != "prueba" && prefs.getString("last_alert", null) == alertId && now - prefs.getLong("last_alert_at", 0) < 60_000) return
    prefs.edit().putString("last_alert", alertId).putLong("last_alert_at", now).apply()
    ensureChannel(context)
    val code = alertId.hashCode()
    val full = Intent(context, SosAlarmActivity::class.java).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)
      putExtra(EXTRA_ALERT, alertId)
      putExtra(EXTRA_TITLE, title)
      putExtra(EXTRA_BODY, body)
      if (personId != null) putExtra(EXTRA_PERSON, personId)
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
    val nm = context.getSystemService(NotificationManager::class.java)
    // Aviso NUEVO (etiqueta propia): actualizar el push ya visible no abre la pantalla completa.
    nm.notify(tag(alertId), 0, n)
    nm.cancel(alertId, 0)
    // Con «Mostrar sobre otras apps» Android permite abrir la pantalla roja directamente
    // (es lo que usan las apps de alarma; algunos fabricantes ignoran el fullScreenIntent).
    var direct = "no"
    if (canOverlay(context)) {
      direct = try {
        context.startActivity(full)
        "sí"
      } catch (e: Exception) {
        "error ${e.javaClass.simpleName}"
      }
    }
    log(
      context,
      "alarma mostrada ($via) · pantalla completa ${if (canFullScreen(context)) "permitida" else "NO permitida"}" +
        " · sobre otras apps ${if (canOverlay(context)) "sí" else "no"} · apertura directa $direct" +
        " · foto ${if (avatarFile(context, personId)?.exists() == true) "sí" else "no"}",
    )
  }

  fun dismiss(context: Context, alertId: String) {
    val nm = context.getSystemService(NotificationManager::class.java)
    nm.cancel(tag(alertId), 0)
    nm.cancel(alertId, 0)
    SosAlarmActivity.closeIfShowing(alertId)
  }
}

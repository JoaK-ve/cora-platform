package digital.joak.cora.alarm

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Acción que entiende el widget de Protegido para redibujarse (ver plugins/withSosWidget.cjs). */
const val WIDGET_REFRESH = "digital.joak.cora.WIDGET_REFRESH"

/** Puente JS → [SosAlarm] para CORA Familia. */
class CoraAlarmModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext) { "Sin contexto Android" }

  private fun widgetComponent() =
    ComponentName(context.packageName, "${context.packageName}.widget.SosWidgetProvider")

  override fun definition() = ModuleDefinition {
    Name("CoraAlarm")

    Function("show") { alertId: String, title: String, body: String, personId: String? ->
      SosAlarm.show(context, alertId, title, body, personId = personId)
    }

    Function("saveAvatar") { personId: String, base64: String? -> SosAlarm.saveAvatar(context, personId, base64) }

    // Xiaomi (MIUI/HyperOS): «Mostrar en pantalla de bloqueo» y «ventanas emergentes en segundo
    // plano» son permisos propios de Xiaomi; sin ellos la pantalla roja no sale o sale tarde.
    Function("openMiuiPermissions") {
      val tries = listOf(
        Intent("miui.intent.action.APP_PERM_EDITOR")
          .setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity")
          .putExtra("extra_pkgname", context.packageName),
        Intent("miui.intent.action.APP_PERM_EDITOR")
          .setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.AppPermissionsEditorActivity")
          .putExtra("extra_pkgname", context.packageName),
      )
      for (i in tries) {
        try {
          context.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
          return@Function true
        } catch (_: Exception) {
        }
      }
      context.startActivity(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
      false
    }

    Function("openAppSettings") {
      context.startActivity(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
    }

    Function("dismiss") { alertId: String -> SosAlarm.dismiss(context, alertId) }

    Function("canFullScreen") { SosAlarm.canFullScreen(context) }

    Function("canOverlay") { SosAlarm.canOverlay(context) }

    Function("openOverlaySettings") {
      context.startActivity(
        Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${context.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
    }

    Function("alarmLog") { SosAlarm.lastLog(context) }

    Function("setSignedOut") { value: Boolean -> SosAlarm.setSignedOut(context, value) }

    Function("note") { msg: String -> SosAlarm.log(context, msg) }

    // Prueba sin servidor: la alarma salta a los N segundos (da tiempo a bloquear el teléfono).
    Function("testAlarm") { seconds: Int, personId: String? ->
      val app = context.applicationContext
      SosAlarm.log(app, "prueba programada en $seconds s")
      Handler(Looper.getMainLooper()).postDelayed(
        { SosAlarm.show(app, "00000000-0000-4000-8000-000000000000", "🆘 Prueba de alarma", "Esto es una prueba de CORA", via = "prueba", personId = personId) },
        seconds * 1000L,
      )
    }

    Function("ignoresBatteryOptimizations") {
      context.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(context.packageName)
    }

    Function("requestIgnoreBatteryOptimizations") {
      val intent = Intent(
        Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
        Uri.parse("package:${context.packageName}"),
      ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        context.startActivity(intent)
      } catch (_: Exception) {
        context.startActivity(
          Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
        )
      }
    }

    // Widget SOS nativo (solo existe en CORA Protegido: ver plugins/withSosWidget.cjs).
    Function("widgetCount") {
      // Algunos lanzadores (Honor) no devuelven los ids; el propio widget deja una marca al dibujarse.
      val ids = AppWidgetManager.getInstance(context).getAppWidgetIds(widgetComponent()).size
      val placed = context.getSharedPreferences("cora_widget", Context.MODE_PRIVATE)
        .getBoolean("placed", false)
      if (ids > 0) ids else if (placed) 1 else 0
    }

    Function("widgetPin") {
      val manager = AppWidgetManager.getInstance(context)
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || !manager.isRequestPinAppWidgetSupported) {
        return@Function false
      }
      manager.requestPinAppWidget(widgetComponent(), null, null)
    }

    Function("widgetSetStatus") { status: String ->
      context.getSharedPreferences("cora_widget", Context.MODE_PRIVATE).edit().putString("status", status).apply()
      // Aviso directo al widget (sin depender de que el lanzador devuelva sus ids).
      context.sendBroadcast(Intent(WIDGET_REFRESH).setComponent(widgetComponent()))
    }

    Function("widgetDiag") {
      val ids = AppWidgetManager.getInstance(context).getAppWidgetIds(widgetComponent()).size
      val prefs = context.getSharedPreferences("cora_widget", Context.MODE_PRIVATE)
      val drawn = prefs.getString("drawn_at", null) ?: "nunca"
      "ids $ids · marca ${if (prefs.getBoolean("placed", false)) "sí" else "no"} · dibujado $drawn"
    }

    // Alertas de medicación (0.9.0, solo CORA Protegido).
    Function("medSetAll") { json: String -> MedAlarm.setAll(context.applicationContext, json) }
    Function("medAnswer") { slot: String ->
      MedAlarm.answer(context.applicationContext, slot)
      MedAlarmActivity.closeIfShowing(slot)
    }
    Function("medAnswers") { MedAlarm.answers(context) }
    Function("medAnswerDone") { slot: String, recorded: Boolean ->
      MedAlarm.answerDone(context.applicationContext, slot, recorded)
    }
    Function("medClear") { MedAlarm.clear(context.applicationContext) }
    Function("medDiag") { MedAlarm.diag(context) }

    Function("manufacturer") { Build.MANUFACTURER.lowercase() }

    // Pantalla de inicio automático de cada marca (Honor, Huawei, Xiaomi, OPPO, OnePlus, vivo; no se puede activar desde la app; solo abrirla).
    Function("openAutostartSettings") {
      val candidates = listOf(
        "com.hihonor.systemmanager" to "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity",
        "com.huawei.systemmanager" to "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity",
        "com.huawei.systemmanager" to "com.huawei.systemmanager.appcontrol.activity.StartupAppControlActivity",
        "com.miui.securitycenter" to "com.miui.permcenter.autostart.AutoStartManagementActivity",
        // OPPO, realme y OnePlus (ColorOS / OxygenOS).
        "com.coloros.safecenter" to "com.coloros.safecenter.permission.startup.StartupAppListActivity",
        "com.coloros.safecenter" to "com.coloros.safecenter.startupapp.StartupAppListActivity",
        "com.oplus.safecenter" to "com.oplus.safecenter.permission.startup.StartupAppListActivity",
        "com.oneplus.security" to "com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity",
        // vivo e iQOO.
        "com.vivo.permissionmanager" to "com.vivo.permissionmanager.activity.BgStartUpManagerActivity",
        "com.iqoo.secure" to "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager",
      )
      for ((pkg, cls) in candidates) {
        try {
          context.startActivity(Intent().setClassName(pkg, cls).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
          return@Function true
        } catch (_: Exception) {
        }
      }
      context.startActivity(
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
      false
    }

    Function("openFullScreenSettings") {
      val intent =
        if (Build.VERSION.SDK_INT >= 34) {
          Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:${context.packageName}"))
        } else {
          Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
        }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }
  }
}

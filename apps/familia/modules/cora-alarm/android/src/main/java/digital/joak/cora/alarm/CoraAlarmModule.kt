package digital.joak.cora.alarm

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Puente JS → [SosAlarm] para CORA Familia. */
class CoraAlarmModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext) { "Sin contexto Android" }

  private fun widgetComponent() =
    ComponentName(context.packageName, "${context.packageName}.widget.SosWidgetProvider")

  override fun definition() = ModuleDefinition {
    Name("CoraAlarm")

    Function("show") { alertId: String, title: String, body: String ->
      SosAlarm.show(context, alertId, title, body)
    }

    Function("dismiss") { alertId: String -> SosAlarm.dismiss(context, alertId) }

    Function("canFullScreen") { SosAlarm.canFullScreen(context) }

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
      val ids = AppWidgetManager.getInstance(context).getAppWidgetIds(widgetComponent())
      if (ids.isNotEmpty()) {
        context.sendBroadcast(
          Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
            .setComponent(widgetComponent())
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids),
        )
      }
    }

    Function("manufacturer") { Build.MANUFACTURER.lowercase() }

    // Pantalla «Inicio de aplicaciones» de Honor/Huawei (no se puede activar desde la app; solo abrirla).
    Function("openAutostartSettings") {
      val candidates = listOf(
        "com.hihonor.systemmanager" to "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity",
        "com.huawei.systemmanager" to "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity",
        "com.huawei.systemmanager" to "com.huawei.systemmanager.appcontrol.activity.StartupAppControlActivity",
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

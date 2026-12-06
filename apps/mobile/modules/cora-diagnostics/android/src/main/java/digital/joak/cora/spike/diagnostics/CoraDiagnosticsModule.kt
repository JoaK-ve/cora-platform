package digital.joak.cora.spike.diagnostics

import android.app.ActivityManager
import android.app.NotificationManager
import android.content.Context
import android.location.LocationManager
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import digital.joak.cora.spike.diagnostics.capture.CaptureRegistry
import digital.joak.cora.spike.diagnostics.capture.CaptureStore
import digital.joak.cora.spike.diagnostics.capture.LocationCaptureService
import digital.joak.cora.spike.diagnostics.core.CaptureIntervals
import digital.joak.cora.spike.diagnostics.core.PermissionPolicy
import digital.joak.cora.spike.diagnostics.core.ServiceState
import digital.joak.cora.spike.diagnostics.sos.SosRepository
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class CaptureStartException(code: String, message: String) : CodedException(code, message, null)

/**
 * Puente Kotlin ↔ TypeScript de la app de diagnóstico (Expo Modules API estable, A-03).
 * Ninguna función devuelve coordenadas reales (A-04).
 */
class CoraDiagnosticsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("CoraDiagnostics")

    Events(EVENT_CAPTURE_CHANGE)

    OnStartObserving(EVENT_CAPTURE_CHANGE) {
      CaptureRegistry.setListener { kind -> sendEvent(EVENT_CAPTURE_CHANGE, mapOf("kind" to kind)) }
    }

    OnStopObserving(EVENT_CAPTURE_CHANGE) {
      CaptureRegistry.setListener(null)
    }

    Function("getEnvironment") {
      environment(context)
    }

    Function("getCaptureStatus") {
      captureStatus(context)
    }

    AsyncFunction("startCapture") { intervalSeconds: Int ->
      val ctx = context
      val seconds = try {
        CaptureIntervals.validate(intervalSeconds)
      } catch (e: IllegalArgumentException) {
        throw CaptureStartException("ERR_INTERVAL", e.message ?: "Intervalo no permitido")
      }
      val level = LocationCaptureService.currentPermissionLevel(ctx)
      if (!PermissionPolicy.canStart(level, LocationCaptureService.notificationsGranted(ctx))) {
        throw CaptureStartException(
          "ERR_PERMISSIONS",
          "Faltan permisos: ubicación «mientras se usa» y notificaciones.",
        )
      }
      if (CaptureRegistry.state() != ServiceState.DETENIDO) {
        throw CaptureStartException("ERR_ALREADY_RUNNING", "La captura ya está en marcha.")
      }
      LocationCaptureService.start(ctx, seconds * 1000L)
      captureStatus(ctx)
    }

    AsyncFunction("stopCapture") {
      val ctx = context
      LocationCaptureService.stop(ctx)
      captureStatus(ctx)
    }

    AsyncFunction("getRecentSessions") { limit: Int ->
      val ctx = context
      CaptureStore.init(ctx)
      CaptureStore.recentSessions(limit.coerceIn(1, 20), CaptureRegistry.runningSessionId())
    }

    // --- Cola SOS de prueba (Entrega 3). Sin transmisión: bloqueada por A-08. ---

    AsyncFunction("createTestSos") { simulated: Boolean ->
      val last = CaptureRegistry.lastSampleInfo()?.let { SosRepository.LastCaptureInfo(it.first, it.second) }
      SosRepository.get(context).createTestSos(simulated, last)
    }

    AsyncFunction("listSosEvents") {
      SosRepository.get(context).list()
    }

    AsyncFunction("getSosSummary") {
      SosRepository.get(context).summary()
    }
  }

  private fun captureStatus(ctx: Context): Map<String, Any?> {
    val status = CaptureRegistry.snapshot().toMutableMap()
    status["serviceRegisteredWithSystem"] = isServiceRegisteredWithSystem(ctx)
    status["locationServicesEnabled"] = locationServicesEnabled(ctx)
    status["notificationsEnabled"] = notificationsEnabled(ctx)
    status["persistenceError"] = CaptureStore.lastPersistenceError
    return status
  }

  private fun environment(ctx: Context): Map<String, Any?> {
    val packageInfo = ctx.packageManager.getPackageInfo(ctx.packageName, 0)
    val power = ctx.getSystemService(Context.POWER_SERVICE) as? PowerManager
    return mapOf(
      "manufacturer" to Build.MANUFACTURER,
      "brand" to Build.BRAND,
      "model" to Build.MODEL,
      "androidRelease" to Build.VERSION.RELEASE,
      "sdkInt" to Build.VERSION.SDK_INT,
      "buildDisplay" to Build.DISPLAY,
      "appVersion" to (packageInfo.versionName ?: "?"),
      "bootCount" to bootCount(ctx),
      "locationServicesEnabled" to locationServicesEnabled(ctx),
      "notificationsEnabled" to notificationsEnabled(ctx),
      // A-06: solo se LEE si el tester ha eximido la app de la optimización de batería.
      // La app no la solicita (REQUEST_IGNORE_BATTERY_OPTIMIZATIONS está bloqueado).
      "ignoringBatteryOptimizations" to (power?.isIgnoringBatteryOptimizations(ctx.packageName) ?: false),
      "permissionLevel" to LocationCaptureService.currentPermissionLevel(ctx).name,
    )
  }

  private fun bootCount(ctx: Context): Int? = try {
    Settings.Global.getInt(ctx.contentResolver, Settings.Global.BOOT_COUNT)
  } catch (_: Settings.SettingNotFoundException) {
    null
  }

  private fun locationServicesEnabled(ctx: Context): Boolean {
    val lm = ctx.getSystemService(Context.LOCATION_SERVICE) as? LocationManager ?: return false
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      lm.isLocationEnabled
    } else {
      lm.isProviderEnabled(LocationManager.GPS_PROVIDER) || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
    }
  }

  private fun notificationsEnabled(ctx: Context): Boolean =
    (ctx.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager)?.areNotificationsEnabled() ?: false

  /** Comprobación cruzada con Android: ¿el sistema tiene registrado nuestro servicio? */
  @Suppress("DEPRECATION")
  private fun isServiceRegisteredWithSystem(ctx: Context): Boolean {
    val am = ctx.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager ?: return false
    val name = LocationCaptureService::class.java.name
    return am.getRunningServices(Int.MAX_VALUE).any { it.service.className == name && it.foreground }
  }

  companion object {
    const val EVENT_CAPTURE_CHANGE = "onCaptureChange"
  }
}

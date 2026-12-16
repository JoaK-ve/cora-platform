package digital.joak.cora.spike.diagnostics.capture

import android.Manifest
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.os.IBinder
import com.google.android.gms.location.FusedLocationProviderClient
import com.google.android.gms.location.LocationAvailability
import com.google.android.gms.location.LocationCallback
import com.google.android.gms.location.LocationRequest
import com.google.android.gms.location.LocationResult
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import digital.joak.cora.spike.diagnostics.core.PermissionLevel
import digital.joak.cora.spike.diagnostics.core.PermissionPolicy
import digital.joak.cora.spike.diagnostics.core.StopReason

/**
 * Servicio en primer plano de tipo `location` (F-003, modo A de A-05).
 *
 * - Solo se inicia con la app visible, por acción explícita del usuario ([start]).
 * - Usa el permiso «mientras se usa»; nunca ACCESS_BACKGROUND_LOCATION.
 * - `START_NOT_STICKY`: si Android mata el proceso, la captura no se reanuda sola y la app la
 *   mostrará detenida (limitación conocida del modo A, plan §2.1).
 * - Cada [android.location.Location] se reduce de inmediato a [digital.joak.cora.spike.diagnostics.core.LocationSample]
 *   con [LocationSampleAdapter]; las coordenadas no se guardan, transmiten ni registran.
 */
class LocationCaptureService : Service() {
  private var fused: FusedLocationProviderClient? = null
  private var callbackThread: HandlerThread? = null
  private var endReason: StopReason? = null
  private var endError: String? = null
  private val mainHandler = Handler(Looper.getMainLooper())

  private val callback = object : LocationCallback() {
    override fun onLocationResult(result: LocationResult) {
      val session = CaptureRegistry.currentSession() ?: return
      // PT-03: ninguna muestra después de una revocación.
      val level = currentPermissionLevel(this@LocationCaptureService)
      if (level == PermissionLevel.NINGUNO) {
        mainHandler.post { stopWith(StopReason.PERMISO_RETIRADO, null) }
        return
      }
      CaptureRegistry.setPermissionLevel(level)
      for (location in result.locations) {
        CaptureRegistry.addSample(LocationSampleAdapter.from(location, session.startElapsedNanos))
      }
    }

    override fun onLocationAvailability(availability: LocationAvailability) {
      CaptureRegistry.setLocationAvailable(availability.isLocationAvailable)
    }
  }

  override fun onCreate() {
    super.onCreate()
    CaptureStore.init(applicationContext)
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    when (intent?.action) {
      ACTION_STOP -> {
        CaptureRegistry.markStopRequestedByUser()
        stopWith(StopReason.USUARIO, null)
        return START_NOT_STICKY
      }
      ACTION_START -> startCapture(intent.getLongExtra(EXTRA_INTERVAL_MS, DEFAULT_INTERVAL_MS))
      else -> {
        // Reinicio por el sistema sin intent (no debería ocurrir con START_NOT_STICKY):
        // no se reanuda la captura sin acción del usuario.
        stopWith(StopReason.SISTEMA, "reinicio sin acción del usuario")
      }
    }
    return START_NOT_STICKY
  }

  private fun startCapture(intervalMs: Long) {
    val level = currentPermissionLevel(this)
    if (!PermissionPolicy.canStart(level, notificationsGranted(this))) {
      // El módulo comprueba los permisos antes de iniciar; esto cubre una revocación entre medias.
      // Android exige llamar a startForeground() tras startForegroundService(); si falla por falta
      // de permiso, se ignora y se detiene igualmente.
      try {
        startForeground(CaptureNotification.NOTIFICATION_ID, CaptureNotification.build(this, intervalMs / 1000))
      } catch (_: RuntimeException) {
      }
      stopWith(StopReason.FALLO_AL_INICIAR, "permisos insuficientes")
      return
    }
    // Una segunda pulsación de «Iniciar» no crea otra sesión.
    if (fused != null) return

    CaptureRegistry.beginSession(intervalMs, level)
    try {
      val notification = CaptureNotification.build(this, intervalMs / 1000)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        startForeground(CaptureNotification.NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
      } else {
        startForeground(CaptureNotification.NOTIFICATION_ID, notification)
      }
      val thread = HandlerThread("cora-capture").also { it.start() }
      callbackThread = thread
      val priority = if (level == PermissionLevel.PRECISA) Priority.PRIORITY_HIGH_ACCURACY else Priority.PRIORITY_BALANCED_POWER_ACCURACY
      val request = LocationRequest.Builder(priority, intervalMs)
        .setMinUpdateIntervalMillis(intervalMs)
        .setWaitForAccurateLocation(false)
        .build()
      val client = LocationServices.getFusedLocationProviderClient(this)
      fused = client
      client.requestLocationUpdates(request, callback, thread.looper)
        .addOnFailureListener { e -> stopWith(StopReason.FALLO_AL_INICIAR, e.javaClass.simpleName) }
      CaptureRegistry.markActive()
    } catch (e: SecurityException) {
      stopWith(StopReason.FALLO_AL_INICIAR, "SecurityException")
    } catch (e: RuntimeException) {
      // Incluye ForegroundServiceStartNotAllowedException (Android 12+) y
      // MissingForegroundServiceTypeException (Android 14+).
      stopWith(StopReason.FALLO_AL_INICIAR, e.javaClass.simpleName)
    }
  }

  private fun stopWith(reason: StopReason, error: String?) {
    if (endReason == null) {
      endReason = reason
      endError = error
    }
    releaseLocation()
    stopForegroundCompat()
    stopSelf()
    CaptureRegistry.endSession(endReason, endError)
  }

  private fun releaseLocation() {
    try {
      fused?.removeLocationUpdates(callback)
    } catch (_: RuntimeException) {
    }
    fused = null
    callbackThread?.quitSafely()
    callbackThread = null
  }

  private fun stopForegroundCompat() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      stopForeground(STOP_FOREGROUND_REMOVE)
    } else {
      @Suppress("DEPRECATION")
      stopForeground(true)
    }
  }

  override fun onDestroy() {
    releaseLocation()
    // Si nadie registró un motivo, CaptureRegistry lo atribuye al usuario (si lo pidió) o al sistema.
    CaptureRegistry.endSession(endReason, endError)
    super.onDestroy()
  }

  companion object {
    const val ACTION_START = "digital.joak.cora.spike.diagnostics.START"
    const val ACTION_STOP = "digital.joak.cora.spike.diagnostics.STOP"
    const val EXTRA_INTERVAL_MS = "intervalMs"
    private const val DEFAULT_INTERVAL_MS = 30_000L

    fun currentPermissionLevel(context: Context): PermissionLevel = PermissionPolicy.level(
      fine = granted(context, Manifest.permission.ACCESS_FINE_LOCATION),
      coarse = granted(context, Manifest.permission.ACCESS_COARSE_LOCATION),
    )

    fun notificationsGranted(context: Context): Boolean =
      Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
        granted(context, Manifest.permission.POST_NOTIFICATIONS)

    private fun granted(context: Context, permission: String): Boolean =
      context.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED

    /** Debe llamarse con la app en primer plano (pulsación del usuario). */
    fun start(context: Context, intervalMs: Long) {
      val intent = Intent(context, LocationCaptureService::class.java)
        .setAction(ACTION_START)
        .putExtra(EXTRA_INTERVAL_MS, intervalMs)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(intent)
      } else {
        context.startService(intent)
      }
    }

    fun stop(context: Context) {
      CaptureRegistry.markStopRequestedByUser()
      context.startService(Intent(context, LocationCaptureService::class.java).setAction(ACTION_STOP))
    }
  }
}

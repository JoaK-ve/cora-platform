package digital.joak.cora.spike.diagnostics.capture

import android.location.Location
import android.os.Build
import digital.joak.cora.spike.diagnostics.core.LocationSample
import digital.joak.cora.spike.diagnostics.core.LocationSampleSanitizer

/**
 * Frontera de privacidad (A-04): convierte un [Location] de Android en la medición permitida.
 *
 * Solo lee hora monotónica, precisión, proveedor e indicador de simulación. No lee latitud,
 * longitud, altitud, velocidad ni rumbo, y no conserva referencia al [Location]. Un test estático
 * (`apps/mobile/src/privacy/nativeSources.test.ts`) falla si el código nativo accede a esos campos.
 */
object LocationSampleAdapter {
  fun from(location: Location, sessionStartElapsedNanos: Long): LocationSample =
    LocationSampleSanitizer.sanitize(
      locationElapsedRealtimeNanos = location.elapsedRealtimeNanos,
      sessionStartElapsedRealtimeNanos = sessionStartElapsedNanos,
      hasAccuracy = location.hasAccuracy(),
      accuracyMeters = location.accuracy,
      providerName = location.provider,
      isMock = isMock(location),
    )

  private fun isMock(location: Location): Boolean =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      location.isMock
    } else {
      @Suppress("DEPRECATION")
      location.isFromMockProvider
    }
}

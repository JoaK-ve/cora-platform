package digital.joak.cora.spike.diagnostics.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Test

class LocationSampleSanitizerTest {
  private val start = 1_000_000_000_000L

  @Test
  fun `conserva solo tiempo relativo, precisión redondeada, proveedor y origen`() {
    val s = LocationSampleSanitizer.sanitize(start + 12_345_000_000L, start, true, 7.2f, "fused", false)
    assertEquals(LocationSample(12_345L, 10, ProviderCategory.FUSED, SampleSource.REAL), s)
  }

  @Test
  fun `LocationSample no tiene campos de coordenadas ni hora absoluta`() {
    val fields = LocationSample::class.java.declaredFields.map { it.name.lowercase() }.filterNot { it.startsWith("$") }
    for (forbidden in listOf("lat", "lon", "lng", "alt", "speed", "bearing", "time", "address", "wifi", "cell")) {
      assertFalse("campo prohibido: $forbidden en $fields", fields.any { it.contains(forbidden) })
    }
    assertEquals(setOf("offsetms", "accuracybucketm", "provider", "source"), fields.toSet())
  }

  @Test
  fun `redondea la precisión hacia arriba a múltiplos de 5 m`() {
    assertEquals(5, LocationSampleSanitizer.bucketAccuracy(0f))
    assertEquals(5, LocationSampleSanitizer.bucketAccuracy(5f))
    assertEquals(10, LocationSampleSanitizer.bucketAccuracy(5.01f))
    assertEquals(25, LocationSampleSanitizer.bucketAccuracy(21.5f))
    assertEquals(ACCURACY_CAP_M, LocationSampleSanitizer.bucketAccuracy(99_999f))
    assertNull(LocationSampleSanitizer.bucketAccuracy(Float.NaN))
    assertNull(LocationSampleSanitizer.bucketAccuracy(-1f))
  }

  @Test
  fun `sin precisión disponible queda null`() {
    assertNull(LocationSampleSanitizer.sanitize(start, start, false, 3f, "gps", false).accuracyBucketM)
  }

  @Test
  fun `marca las ubicaciones simuladas`() {
    assertEquals(SampleSource.SIMULADA, LocationSampleSanitizer.sanitize(start, start, true, 3f, "gps", true).source)
  }

  @Test
  fun `una hora anterior al inicio de sesión no produce desplazamientos negativos`() {
    assertEquals(0L, LocationSampleSanitizer.sanitize(start - 5_000_000_000L, start, true, 3f, "gps", false).offsetMs)
  }

  @Test
  fun `categoriza proveedores`() {
    assertEquals(ProviderCategory.FUSED, LocationSampleSanitizer.categorize("fused"))
    assertEquals(ProviderCategory.GPS, LocationSampleSanitizer.categorize("GPS"))
    assertEquals(ProviderCategory.NETWORK, LocationSampleSanitizer.categorize("network"))
    assertEquals(ProviderCategory.OTHER, LocationSampleSanitizer.categorize("passive"))
    assertEquals(ProviderCategory.OTHER, LocationSampleSanitizer.categorize(null))
  }
}

package digital.joak.cora.spike.diagnostics.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CaptureStatsCalculatorTest {
  @Test
  fun `cadencia perfecta da 100 por cien y sin huecos`() {
    val offsets = (1..60).map { it * 10_000L }
    val s = CaptureStatsCalculator.compute(10_000, 600_000, offsets)
    assertEquals(60L, s.expectedSamples)
    assertEquals(60L, s.receivedSamples)
    assertEquals(100.0, s.receivedPercent!!, 0.001)
    assertEquals(0, s.gapCount)
    assertFalse(s.inGapNow)
  }

  @Test
  fun `detecta un hueco mayor que dos intervalos`() {
    val offsets = listOf(10_000L, 20_000L, 75_000L, 85_000L)
    val s = CaptureStatsCalculator.compute(10_000, 90_000, offsets)
    assertEquals(1, s.gapCount)
    assertEquals(55_000L, s.maxGapMs)
  }

  @Test
  fun `un retraso igual a dos intervalos no es hueco`() {
    val s = CaptureStatsCalculator.compute(10_000, 40_000, listOf(10_000L, 30_000L, 40_000L))
    assertEquals(0, s.gapCount)
  }

  @Test
  fun `sin muestras recientes cuenta como hueco en curso`() {
    val s = CaptureStatsCalculator.compute(10_000, 100_000, listOf(10_000L, 20_000L))
    assertTrue(s.inGapNow)
    assertEquals(1, s.gapCount)
    assertEquals(80_000L, s.maxGapMs)
  }

  @Test
  fun `sin tiempo suficiente no hay porcentaje`() {
    val s = CaptureStatsCalculator.compute(30_000, 5_000, emptyList())
    assertEquals(0L, s.expectedSamples)
    assertNull(s.receivedPercent)
  }

  @Test
  fun `el porcentaje se acota a 100 si Android entrega de más`() {
    val s = CaptureStatsCalculator.compute(10_000, 30_000, listOf(1_000L, 5_000L, 10_000L, 15_000L, 20_000L, 29_000L))
    assertEquals(100.0, s.receivedPercent!!, 0.001)
  }

  @Test
  fun `ignora desplazamientos fuera de la sesión`() {
    val s = CaptureStatsCalculator.compute(10_000, 30_000, listOf(-5L, 10_000L, 999_999L))
    assertEquals(1L, s.receivedSamples)
  }

  @Test(expected = IllegalArgumentException::class)
  fun `intervalo no positivo es un error`() {
    CaptureStatsCalculator.compute(0, 10, emptyList())
  }
}

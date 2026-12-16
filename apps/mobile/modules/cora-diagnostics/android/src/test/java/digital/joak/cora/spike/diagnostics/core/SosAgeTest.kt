package digital.joak.cora.spike.diagnostics.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SosAgeTest {
  private val h = 60L * 60 * 1000

  @Test
  fun `mismo arranque usa el reloj monotónico aunque cambie la hora`() {
    // El usuario adelanta la hora 48 h, pero solo han pasado 2 h reales.
    val age = SosAge.ageMs(1_000L, 10_000L, 5, 1_000L + 48 * h, 10_000L + 2 * h, 5)
    assertEquals(2 * h, age)
  }

  @Test
  fun `tras un reinicio usa la hora del dispositivo`() {
    val age = SosAge.ageMs(1_000L, 10_000_000L, 5, 1_000L + 30 * h, 60_000L, 6)
    assertEquals(30 * h, age)
  }

  @Test
  fun `reloj hacia atrás tras reinicio da antigüedad desconocida`() {
    assertNull(SosAge.ageMs(10 * h, 0L, 5, 1 * h, 0L, 6))
  }

  @Test
  fun `ANTIGUO solo para PENDIENTE con más de 24 h (A-17)`() {
    assertTrue(SosAge.isAntiguo(SosState.PENDIENTE, 24 * h + 1))
    assertFalse(SosAge.isAntiguo(SosState.PENDIENTE, 24 * h))
    assertFalse(SosAge.isAntiguo(SosState.ENVIANDO, 48 * h))
    assertFalse(SosAge.isAntiguo(SosState.LOCAL, 48 * h))
    assertFalse(SosAge.isAntiguo(SosState.FALLIDO, 48 * h))
    assertFalse(SosAge.isAntiguo(SosState.RECIBIDO_SERVIDOR, 48 * h))
    assertFalse(SosAge.isAntiguo(SosState.PENDIENTE, null))
  }
}

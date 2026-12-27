package digital.joak.cora.spike.diagnostics.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PermissionPolicyTest {
  @Test
  fun `nivel de permiso`() {
    assertEquals(PermissionLevel.PRECISA, PermissionPolicy.level(fine = true, coarse = true))
    assertEquals(PermissionLevel.APROXIMADA, PermissionPolicy.level(fine = false, coarse = true))
    assertEquals(PermissionLevel.NINGUNO, PermissionPolicy.level(fine = false, coarse = false))
  }

  @Test
  fun `sin ubicación o sin notificaciones no se inicia`() {
    assertFalse(PermissionPolicy.canStart(PermissionLevel.NINGUNO, true))
    assertFalse(PermissionPolicy.canStart(PermissionLevel.PRECISA, false))
    assertTrue(PermissionPolicy.canStart(PermissionLevel.APROXIMADA, true))
  }

  @Test
  fun `solo intervalos permitidos`() {
    assertEquals(30, CaptureIntervals.validate(30))
    for (bad in listOf(0, 1, 5, 15, 120)) {
      try {
        CaptureIntervals.validate(bad)
        throw AssertionError("debería rechazar $bad")
      } catch (_: IllegalArgumentException) {
      }
    }
  }
}

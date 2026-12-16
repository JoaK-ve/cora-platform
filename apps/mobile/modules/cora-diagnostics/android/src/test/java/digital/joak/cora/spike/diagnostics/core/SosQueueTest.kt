package digital.joak.cora.spike.diagnostics.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SosQueueTest {
  @Test
  fun `transiciones permitidas`() {
    assertTrue(SosStateMachine.canTransition(SosState.LOCAL, SosState.PENDIENTE))
    assertTrue(SosStateMachine.canTransition(SosState.PENDIENTE, SosState.ENVIANDO))
    assertTrue(SosStateMachine.canTransition(SosState.ENVIANDO, SosState.PENDIENTE))
    assertTrue(SosStateMachine.canTransition(SosState.ENVIANDO, SosState.RECIBIDO_SERVIDOR))
    assertTrue(SosStateMachine.canTransition(SosState.ENVIANDO, SosState.FALLIDO))
  }

  @Test
  fun `no se puede marcar recibido sin pasar por un intento de envío`() {
    for (from in listOf(SosState.LOCAL, SosState.PENDIENTE, SosState.FALLIDO)) {
      assertFalse(SosStateMachine.canTransition(from, SosState.RECIBIDO_SERVIDOR))
    }
  }

  @Test
  fun `los estados terminales no cambian`() {
    for (to in SosState.values()) {
      assertFalse(SosStateMachine.canTransition(SosState.RECIBIDO_SERVIDOR, to))
      assertFalse(SosStateMachine.canTransition(SosState.FALLIDO, to))
    }
    assertTrue(SosStateMachine.isTerminal(SosState.RECIBIDO_SERVIDOR))
    assertTrue(SosStateMachine.isTerminal(SosState.FALLIDO))
    assertFalse(SosStateMachine.isTerminal(SosState.PENDIENTE))
  }

  @Test(expected = IllegalArgumentException::class)
  fun `requireTransition rechaza saltos`() {
    SosStateMachine.requireTransition(SosState.LOCAL, SosState.RECIBIDO_SERVIDOR)
  }

  @Test
  fun `recuperación tras cierre del proceso`() {
    assertEquals(SosState.PENDIENTE, QueueRecovery.recoveryTarget(SosState.LOCAL))
    assertEquals(SosState.PENDIENTE, QueueRecovery.recoveryTarget(SosState.ENVIANDO))
    assertNull(QueueRecovery.recoveryTarget(SosState.PENDIENTE))
    assertNull(QueueRecovery.recoveryTarget(SosState.RECIBIDO_SERVIDOR))
    assertNull(QueueRecovery.recoveryTarget(SosState.FALLIDO))
  }

  @Test
  fun `acuse válido solo con el mismo id y la misma clave de idempotencia (PT-15)`() {
    assertTrue(ReceiptValidator.isValidFor("e1", "k1", ServerReceipt("e1", "k1", null)))
    assertFalse(ReceiptValidator.isValidFor("e1", "k1", ServerReceipt("e2", "k1", null)))
    assertFalse(ReceiptValidator.isValidFor("e1", "k1", ServerReceipt("e1", "k2", null)))
    assertFalse(ReceiptValidator.isValidFor("e1", "k1", null))
  }

  @Test
  fun `errores de red, tiempo agotado y 5xx devuelven a PENDIENTE (PT-09)`() {
    for (o in listOf(SendOutcome.Timeout, SendOutcome.NetworkUnavailable, SendOutcome.ServerError(503))) {
      assertEquals(SosState.PENDIENTE, SendResultPolicy.decide("e1", "k1", o).next)
    }
  }

  @Test
  fun `un acuse de otro evento no marca recibido`() {
    val d = SendResultPolicy.decide("e1", "k1", SendOutcome.Acknowledged(ServerReceipt("otro", "k1", null)))
    assertEquals(SosState.PENDIENTE, d.next)
    assertEquals("ACUSE_NO_COINCIDE", d.errorCode)
  }

  @Test
  fun `rechazo de validación 4xx deja FALLIDO y el resto reintenta`() {
    assertEquals(SosState.FALLIDO, SendResultPolicy.decide("e1", "k1", SendOutcome.ValidationRejected(422)).next)
    assertEquals(SosState.PENDIENTE, SendResultPolicy.decide("e1", "k1", SendOutcome.ValidationRejected(500)).next)
    assertEquals(
      SosState.RECIBIDO_SERVIDOR,
      SendResultPolicy.decide("e1", "k1", SendOutcome.Acknowledged(ServerReceipt("e1", "k1", "t"))).next,
    )
  }
}

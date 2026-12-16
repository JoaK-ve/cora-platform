package digital.joak.cora.spike.diagnostics.core

import javax.crypto.AEADBadTagException
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PayloadTest {
  // En los tests JVM la clave es de software; en el teléfono vive en Android Keystore.
  private val key: SecretKey = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
  private val envelope = PayloadEnvelope { key }

  @Test
  fun `cifra y descifra con el id del evento como AAD`() {
    val plain = "contenido".toByteArray()
    val sealed = envelope.seal(plain, "evento-1".toByteArray())
    assertEquals(PayloadEnvelope.VERSION, sealed[0])
    assertFalse(String(sealed, Charsets.ISO_8859_1).contains("contenido"))
    assertArrayEquals(plain, envelope.open(sealed, "evento-1".toByteArray()))
  }

  @Test
  fun `el IV cambia en cada cifrado`() {
    val a = envelope.seal("x".toByteArray(), "e".toByteArray())
    val b = envelope.seal("x".toByteArray(), "e".toByteArray())
    assertNotEquals(a.copyOfRange(1, 13).toList(), b.copyOfRange(1, 13).toList())
  }

  @Test(expected = AEADBadTagException::class)
  fun `un contenido copiado a otro evento no se descifra`() {
    val sealed = envelope.seal("x".toByteArray(), "evento-1".toByteArray())
    envelope.open(sealed, "evento-2".toByteArray())
  }

  @Test(expected = AEADBadTagException::class)
  fun `un contenido alterado no se descifra`() {
    val sealed = envelope.seal("x".toByteArray(), "e".toByteArray())
    sealed[sealed.size - 1] = (sealed[sealed.size - 1].toInt() xor 1).toByte()
    envelope.open(sealed, "e".toByteArray())
  }

  @Test
  fun `codec ida y vuelta sin posición simulada`() {
    val p = SosPayload(test = true, hadPosition = true, accuracyBucketM = 15, positionAgeMs = 4_000, simulated = null)
    assertEquals(p, SosPayloadCodec.decode(SosPayloadCodec.encode(p)))
    val q = SosPayload(test = true, hadPosition = false, accuracyBucketM = null, positionAgeMs = null, simulated = null)
    assertEquals(q, SosPayloadCodec.decode(SosPayloadCodec.encode(q)))
  }

  @Test
  fun `codec ida y vuelta con punto ficticio`() {
    val p = SosPayload(true, false, null, null, SimulatedLocations.pick(2))
    val decoded = SosPayloadCodec.decode(SosPayloadCodec.encode(p))
    assertEquals(p, decoded)
    // Se serializa el identificador del punto ficticio, nunca coordenadas.
    assertFalse(String(SosPayloadCodec.encode(p)).contains("."))
  }

  @Test(expected = IllegalArgumentException::class)
  fun `rechaza coordenadas que no son del conjunto ficticio`() {
    SosPayload(true, false, null, null, SimulatedPoint("X", "otro", 40.0, -3.0))
  }

  @Test(expected = IllegalArgumentException::class)
  fun `rechaza SOS que no sean de prueba`() {
    SosPayload(false, false, null, null, null)
  }

  @Test
  fun `los puntos ficticios están en mar abierto y rotan`() {
    assertEquals(SimulatedLocations.POINTS[0], SimulatedLocations.pick(0))
    assertEquals(SimulatedLocations.POINTS[0], SimulatedLocations.pick(SimulatedLocations.POINTS.size.toLong()))
    assertTrue(SimulatedLocations.POINTS.all { it.label.contains("ficticio") })
  }
}

package digital.joak.cora.spike.diagnostics.core

import org.junit.Assert.assertEquals
import org.junit.Test

class SessionTimeReferenceTest {
  @Test
  fun liveSessionUsesNow() {
    val ref = SessionTimeReferences.live(nowElapsedMs = 90_000, endElapsedMs = null)
    assertEquals(SessionTimeReference(90_000, SessionTimeBasis.HASTA_AHORA), ref)
  }

  @Test
  fun stoppedSessionIsFrozenAtItsEnd() {
    val atStop = SessionTimeReferences.live(nowElapsedMs = 60_000, endElapsedMs = 60_000)
    val later = SessionTimeReferences.live(nowElapsedMs = 3_600_000, endElapsedMs = 60_000)
    assertEquals(SessionTimeReference(60_000, SessionTimeBasis.HASTA_FIN_REGISTRADO), later)
    assertEquals(atStop, later)
  }

  @Test
  fun stoppedSessionKeepsSameDenominatorAsTimePasses() {
    // HF-03: una sesión detenida en 4/68 no debe pasar a 4/122 con el tiempo.
    val interval = 30_000L
    val offsets = listOf(40_000L, 900_000L, 1_500_000L, 2_000_000L)
    val end = 68 * interval + 5_000L
    val atStop = CaptureStatsCalculator.compute(interval, SessionTimeReferences.live(end, end).elapsedMs, offsets)
    val muchLater = CaptureStatsCalculator.compute(interval, SessionTimeReferences.live(122 * interval, end).elapsedMs, offsets)
    assertEquals(68L, atStop.expectedSamples)
    assertEquals(atStop.expectedSamples, muchLater.expectedSamples)
    assertEquals(atStop.receivedSamples, muchLater.receivedSamples)
  }

  @Test
  fun storedEndedSessionUsesRegisteredEnd() {
    val ref = SessionTimeReferences.stored(ended = true, endOffsetMs = 120_000, runningElapsedMs = null, lastSampleOffsetMs = 100_000)
    assertEquals(SessionTimeReference(120_000, SessionTimeBasis.HASTA_FIN_REGISTRADO), ref)
  }

  @Test
  fun storedRunningSessionUsesNow() {
    val ref = SessionTimeReferences.stored(ended = false, endOffsetMs = null, runningElapsedMs = 330_000, lastSampleOffsetMs = 12_000)
    assertEquals(SessionTimeReference(330_000, SessionTimeBasis.HASTA_AHORA), ref)
  }

  @Test
  fun storedInterruptedSessionIsMarkedAsUntilLastSample() {
    val ref = SessionTimeReferences.stored(ended = false, endOffsetMs = null, runningElapsedMs = null, lastSampleOffsetMs = 12_000)
    assertEquals(SessionTimeReference(12_000, SessionTimeBasis.HASTA_ULTIMA_MUESTRA), ref)
  }

  @Test
  fun storedInterruptedSessionWithoutSamplesStartsAtZero() {
    val ref = SessionTimeReferences.stored(ended = false, endOffsetMs = null, runningElapsedMs = null, lastSampleOffsetMs = null)
    assertEquals(SessionTimeReference(0, SessionTimeBasis.HASTA_ULTIMA_MUESTRA), ref)
  }

  @Test
  fun registeredEndWinsEvenIfRunningElapsedIsGiven() {
    // Una parada registrada nunca vuelve a mostrarse como «hasta ahora».
    val ref = SessionTimeReferences.stored(ended = true, endOffsetMs = 50_000, runningElapsedMs = 70_000, lastSampleOffsetMs = 45_000)
    assertEquals(SessionTimeBasis.HASTA_FIN_REGISTRADO, ref.basis)
  }

  @Test
  fun negativeValuesAreClampedToZero() {
    assertEquals(0L, SessionTimeReferences.live(-5, null).elapsedMs)
    assertEquals(0L, SessionTimeReferences.live(10, -5).elapsedMs)
  }
}

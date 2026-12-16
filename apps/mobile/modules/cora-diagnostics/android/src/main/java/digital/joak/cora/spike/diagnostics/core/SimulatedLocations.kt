package digital.joak.cora.spike.diagnostics.core

/**
 * Conjunto fijo de ubicaciones FICTICIAS para el flujo funcional (A-04, plan §6).
 *
 * Todos los puntos están en mar abierto, a cientos de kilómetros de cualquier costa, para que no
 * correspondan a domicilios ni a lugares frecuentados por los participantes. Es el único lugar
 * del código con coordenadas; el test estático de privacidad excluye solo los archivos
 * `Simulated*.kt`.
 */
data class SimulatedPoint(val id: String, val label: String, val latitude: Double, val longitude: Double)

object SimulatedLocations {
  val POINTS: List<SimulatedPoint> = listOf(
    SimulatedPoint("SIM-01", "Atlántico central (ficticio)", 0.0, -30.0),
    SimulatedPoint("SIM-02", "Atlántico sur (ficticio)", -30.0, -20.0),
    SimulatedPoint("SIM-03", "Pacífico central (ficticio)", 0.0, -140.0),
    SimulatedPoint("SIM-04", "Índico central (ficticio)", -20.0, 80.0),
  )

  fun byId(id: String): SimulatedPoint? = POINTS.firstOrNull { it.id == id }

  fun isFictitious(point: SimulatedPoint): Boolean = POINTS.contains(point)

  /** Rotación determinista por número de SOS creados. */
  fun pick(index: Long): SimulatedPoint = POINTS[(index.mod(POINTS.size.toLong())).toInt()]
}

/** Representación para la interfaz. Solo puntos ficticios. */
fun SimulatedPoint.toDisplayMap(): Map<String, Any> = mapOf(
  "id" to id,
  "label" to label,
  "latitude" to latitude,
  "longitude" to longitude,
)

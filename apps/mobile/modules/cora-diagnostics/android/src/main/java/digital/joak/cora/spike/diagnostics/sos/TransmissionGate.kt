package digital.joak.cora.spike.diagnostics.sos

/**
 * Bloqueo de transmisión por A-08.
 *
 * La revisión de seguridad del endpoint de recepción SOS está pendiente de aprobación expresa del
 * CTO. Hasta entonces la app no transmite ningún evento al backend: no existe cliente HTTP ni
 * endpoint, y los eventos permanecen en `PENDIENTE`. Cambiar esto requiere la aprobación del CTO y
 * un cambio de código revisado en un PR.
 */
object TransmissionGate {
  const val ENABLED = false
  const val REASON = "A-08: revisión de seguridad del endpoint pendiente de aprobación del CTO"
}

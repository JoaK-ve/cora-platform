# Ajustes visuales pendientes — prueba del widget (2026-12-10, 18:11)

Fuente: vídeo de JoaK (CORA Protegido d898da6 en Honor). Revisado a 1 fotograma por segundo.

## Funciona (PASS)
- Widget en la pantalla de inicio → toque → cuenta atrás 5-4-3-2-1 → SOS enviado.
- Estados en Protegido en ~1 min: «Aviso enviado» → «Tu familia ha recibido el aviso» → «… está en ello» → «Alerta resuelta».
- Ubicación compartida y versión visible («Versión 0.1.0 · d898da6 · …»).

## A acomodar (sin cambiar todavía)
1. **El botón SOS grande tapa la tarjeta de estado.** Oculta el botón «Cancelar: estoy bien» (solo se ven la «C» y la «n») y las etiquetas «Recibida» / «Aceptada» de los pasos.
2. **El texto del pie queda debajo del botón SOS.** «CORA avisa a tu familia. En una emergencia grave, llama al 112.» se lee a medias detrás del círculo.
3. **«+ SOS en inicio» sigue visible con el widget ya colocado.** Debería desaparecer; la detección del widget no lo ve.
4. **El widget no muestra la línea de estado.** Siempre pone «Toca para avisar a tu familia»; falta «Ubicación activa · último SOS hh:mm».
5. **El widget se ve estrecho y alto.** Ocupa una columna; conviene que por defecto ocupe 2×2 y que el texto no se corte.
6. **Nombre completo del familiar en Protegido.** «Familiar Apellido Apellido está en ello» ocupa dos líneas; mejor solo el nombre («Joaquín está en ello»).
7. **Cuenta atrás:** el «112.» queda solo en la última línea; ajustar el ancho del texto.

## Propuesta de arreglo (para aprobar)
- Pantalla de Protegido con desplazamiento o un SOS algo más pequeño cuando hay alerta abierta, para que nada quede tapado (1, 2).
- Comprobar la detección del widget y refrescar su estado al abrir la app (3, 4).
- Tamaño por defecto 2×2 del widget (5) y nombre corto (6, 7).

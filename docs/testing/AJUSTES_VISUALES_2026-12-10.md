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
6. **Nombre completo del familiar en Protegido.** «Nombre Apellido Apellido está en ello» ocupa dos líneas; mejor solo el nombre («Familiar está en ello»).
7. **Cuenta atrás:** el «112.» queda solo en la última línea; ajustar el ancho del texto.

## Plan concreto (pendiente del sí de JoaK)
Solo afecta a **CORA Protegido**. Familia no se toca ni se recompila.

**A. Pantalla de Protegido (1, 2)**
- La pantalla pasa a ser desplazable (ScrollView): nada queda tapado aunque el teléfono sea pequeño.
- Con una alerta abierta, el botón SOS baja de tamaño (de ~220 a ~150 px) y se coloca debajo de la tarjeta de estado; así «Cancelar: estoy bien» y los pasos «Recibida / Aceptada» se ven enteros.
- El texto del 112 queda siempre al final, debajo del botón, nunca detrás.

**B. Widget (3, 4, 5)**
- Causa probable de 4 encontrada en el código: la app solo envía el estado al widget cuando *cambia*; si ya lo había calculado antes de colocar el widget, no lo vuelve a enviar y el widget se queda con el texto por defecto. Arreglo: enviar el estado siempre al abrir la app y cuando se coloca el widget (el widget también lo lee él mismo al dibujarse).
- 3: la comprobación «¿hay widget?» solo se hace al volver a la app. Se repetirá también al abrir desde el widget y tras pulsar «+ SOS en inicio». Si en Honor sigue sin verlo, el widget guardará una marca propia al colocarse y la app leerá esa marca.
- 5: diseño que se adapta al ancho: estrecho = círculo SOS con el texto debajo; ancho (2 columnas) = círculo a la izquierda y texto a la derecha, sin cortes. Se mantiene el tamaño mínimo pequeño para que MagicOS no vuelva a decir «no hay espacio»; el usuario lo puede estirar.

**C. Textos (6, 7)**
- «Familiar está en ello»: solo el primer nombre del familiar.
- Cuenta atrás: frase reequilibrada para que «112.» no quede sola («Avisaremos a tu familia y verán dónde estás. CORA no llama al 112.» con ancho ajustado).

**Cómo se comprueba antes de compilar**
- Tests y lint en local, E2E en el emulador (CI) con capturas de: pantalla con alerta abierta, cuenta atrás y widget.
- Luego, con tu sí, se compila **solo Protegido** (con versión visible nueva) y lo pruebas en el Honor.

Tiempo estimado: una tanda de cambios + una pasada de CI (~25 min).

## Añadido 2026-12-10 (noche): pantalla de Alertas de Familia
Problema: hoy se muestran desplegadas las últimas 10 alertas con todos sus pasos y los intentos de aviso, también las ya resueltas o canceladas.

**Plan propuesto (D)**
- **Arriba, «Activas»:** solo las alertas abiertas (recibida / aceptada), desplegadas como ahora, con sus botones. Si no hay ninguna: «Todo tranquilo».
- **Debajo, «Historial»:** las resueltas y canceladas en **una línea cada una** (persona · fecha y hora · «Resuelta por Familiar» / «Cancelada: estaba bien»), agrupadas por día (Hoy, Ayer, fecha).
- Tocar una línea la despliega con su detalle; tocar de nuevo la pliega.
- Los intentos de aviso («enviado / recibido en N s») pasan a «Detalles» dentro de cada alerta, plegados por defecto.
- Se cargan las 10 más recientes y un botón «Ver más» trae las siguientes.

Esto cambia **CORA Familia**, así que al compilar entrarían las dos apps (Protegido por los puntos A–C y Familia por D). Se comprueba igual: tests, E2E en emulador con capturas, y compilación solo con tu sí.

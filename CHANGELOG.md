# Registro de cambios

Todos los cambios relevantes de CORA se anotan aquí. Formato basado en
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones según
[SemVer](https://semver.org/lang/es/) — ver [docs/release/VERSIONING.md](docs/release/VERSIONING.md).

## [Sin publicar]

## [0.10.0] - 2026-12-23

Medicación más fácil e Inicio nuevo (dos mockups aprobados por JoaK el 23/12).

- Familia, medicación: formulario a pantalla completa. Varias medicinas a la misma hora en un solo
  guardado («+ Otra a la misma hora»), horas elegidas en un reloj y «De por vida» o «Tratamiento» (5,
  7, 10, 14 días u otra fecha), que se apaga solo después de la última toma. Al editar una medicina
  se conserva si estaba encendida o apagada.
- Familia, lista: tarjetas «De por vida», «Tratamientos» («Día 3 de 7», cuándo termina) y
  «Terminados», con «Repetir».
- Familia, Inicio: por persona, las tomas de hoy con su estado; si falta una (también la de anoche,
  12 h como mucho), tarjeta en ámbar y «Falta una toma». Ubicación y batería en una línea, con «En
  casa» si está en una zona segura. El historial de alertas queda plegado en una línea. Mientras no
  hay datos pone «Cargando…», no «Está bien».
- Familia, «Cerrar sesión»: pide confirmación y ese móvil deja de recibir los SOS y los demás avisos
  (antes el servidor seguía enviándolos). Sin conexión, el móvil los descarta desde ese momento y el
  servidor lo da de baja la próxima vez que se abra la app con internet. Si la sesión caduca sola, los
  SOS siguen llegando.
- Protegido: la alarma del móvil respeta el primer y el último día del tratamiento, sin conexión.
- Servidor: migración `20261223100000_tratamientos.sql` (solo añade; compatible con 0.9.0) y 26
  pruebas pgTAP (`15_tratamientos_test.sql`).
- Límite: un Protegido 0.9.0 no conoce las fechas y puede sonar fuera del tratamiento hasta la
  siguiente vez que se sincronice. Hay que actualizar las dos apps.

## [0.9.0] - 2026-12-22

Alertas de medicación (plan y mockup aprobados por JoaK el 22/12).

- Familia, en Cuidado: «Medicación» por persona. Nombre, cuánta, horas (hasta seis) y días; se
  puede apagar, pausar hasta mañana o borrar. Enseña las tomas de hoy (Tomada 9:04 / Esperando /
  Sin confirmar / Pendiente) y los últimos 7 días. La cambia el administrador; el resto la ve.
- Protegido: a la hora, pantalla grande con campanilla y vibración, también con el móvil bloqueado:
  «Ya la tomé» o «Recuérdamelo en 10 minutos». Varias medicinas a la misma hora = un solo aviso.
  Sin respuesta, vuelve a sonar a los 10 y a los 20 minutos. Si el volumen de alarma está por
  debajo del 60 %, se sube mientras suena y luego se devuelve.
- La alarma está en el propio móvil (AlarmManager, como un despertador): funciona con la app cerrada
  y sin conexión, y se vuelve a poner al reiniciar. El servidor manda un aviso de respaldo.
- Sin confirmar en 30 minutos: aviso a la familia, sin el nombre de la medicina; si confirma después,
  «ya ha confirmado». Se puede apagar en Mis notificaciones. Inicio enseña la toma sin confirmar.
- Las horas son las del móvil de la persona protegida, aunque el administrador esté en otro país.
- Servidor: migración `20261222200000_medicacion.sql` (solo añade; compatible con 0.8.x) y 40 pruebas
  pgTAP (`14_medicacion_test.sql`). El historial de tomas se borra a los 90 días.
- Límites: «Ya la tomé» significa que pulsó el botón, no que se la haya tomado. Con PIN, tras
  reiniciar el móvil no suena hasta desbloquearlo una vez. Si se fuerza el cierre de la app desde
  los ajustes de Android, la alarma vuelve al abrirla.

## [0.8.2] - 2026-12-22

Pedido por JoaK el 22/12 tras probar la 0.8.0 (sin 0.8.1 publicada).

- Protegido: ubicación fresca en el SOS. El SOS sale al instante; detrás va la última posición
  del móvil (si es de hace menos de 2 min) y la del GPS (20 s como mucho, reintento si > 50 m).
  «Modo SOS»: con una alerta abierta, una posición cada 30 s (también con la app cerrada; caduca
  sola a los 30 min si la app no vuelve a abrirse); al cerrarse, cada 5 min.
- Familia: la tarjeta del SOS dice «Ubicación de las HH:MM · hace X» y «Buscando posición
  nueva…» si la última es anterior al SOS.
- Mapa: satélite en alta definición en pantallas de alta densidad (las calles, igual).
- Familia: la pantalla roja suena con un sonido propio de CORA («Pitido urgente», elegido por JoaK
  el 22/12) en bucle, con el volumen de alarma al máximo mientras suena; al parar se devuelve como
  estaba. Canal nuevo `sos-alarm-2` (el antiguo se borra). El E2E comprueba canal, sonido y volumen.
- Familia: el interruptor de avisos en Cuidado solo está activo para administradores con «gestionar
  miembros» (igual que el servidor); su estado va en la etiqueta accesible.

## [0.8.0] - 2026-12-21

Rediseño de CORA Familia (pedido por JoaK el 21/12; mockup:
https://claude.ai/artifact/ExzEYigBFJ7gsVhch1bQrN).

### Cambiado
- Familia tiene 4 pestañas: **Inicio**, **Mapa**, **Cuidado** y **Familia** (antes Alertas, Mapa
  y Círculo).
- **Inicio**: una tarjeta por persona protegida con su estado (Está bien, SOS activo, Esperando,
  No contestó, Sin señal, Batería baja, Sin móvil), dónde está, la respuesta de hoy al «¿Estás
  bien?» y la batería, con «Llamar» y «Ver en el mapa». Las alertas activas siguen arriba del todo.
- **Familia** (antes Círculo): perfil, personas protegidas, familiares, «Mis notificaciones», este
  teléfono y cerrar sesión.

### Añadido
- **Cuidado**, por persona: el «¿Estás bien?» con interruptor, hora, espera, **días de la semana**,
  **pausa hasta mañana**, **«Preguntar ahora»** (cualquier familiar), próxima pregunta y los
  últimos 7 días; zonas seguras; avisos automáticos (batería baja, sin señal) con interruptor
  (administrador). El SOS no se puede apagar.
- **Mis notificaciones**: cada familiar apaga para sí los avisos de «¿Estás bien?», zonas y su
  móvil. El SOS y «Necesito ayuda» llegan siempre.
- Protegido: **«Estoy bien» siempre a mano** en la pantalla de inicio, aunque no haya pregunta
  (cuenta como respuesta del día; la familia lo ve en Inicio).
- Servidor: migración `20261221300000_cuidado.sql` (solo añade; compatible con 0.7.x) y 26 pruebas
  pgTAP nuevas (`13_cuidado_test.sql`).

### Pendiente
- Botón «Estoy bien» dentro de la propia notificación (necesita cambio nativo; por confirmar en
  Honor). «Otro aviso (medicación)» y «Resumen diario» del mockup quedan para después.

## [0.7.1] - 2026-12-21

«¿Estás bien?» fiable (aprobado por JoaK el 21/12: «dale play a todo»).

### Corregido
- La pregunta llega al teléfono de Protegido con un aviso real de Google a su hora (antes solo un
  recordatorio local que dependía de que el móvil enviara su posición; llegaba tarde o no llegaba).
  El recordatorio local queda de respaldo a los 10 minutos.
- Protegido comprueba la pregunta al volver a la app y al llegar o tocar el aviso (antes, cada 30 s:
  al abrir desde el aviso a veces no había botones).
- Si falla el envío de la respuesta, los botones se quedan con «No se pudo enviar» (antes decía «Gracias»).
- Al contestar se quita el aviso de la barra.
- Se puede contestar aunque haya pasado el plazo: la familia recibe «ya ha contestado: está bien».
- Familia: interruptor «Activado / Desactivado» a la vista en Círculo (antes «Desactivar» estaba
  escondido dentro de «Cambiar hora»). Al desactivarlo, la pregunta pendiente desaparece del teléfono.

## [0.7.0] - 2026-12-16

Aprobado por JoaK el 16/12/2026 («dale plomo»): una sola compilación con 3 puntos.

### Añadido
- Zonas seguras (casa, iglesia, mercado…): Familia las crea desde el mapa («Aquí, donde está X» o «Donde estoy yo», radio 100/250/500 m) y avisa al entrar o salir. Solo las ven y gestionan quienes tienen permiso de ver la ubicación.
- «¿Estás bien?» diario: el administrador elige hora y plazo (15/30/60 min) en Círculo; Protegido muestra la pregunta con «Sí, estoy bien» / «Necesito ayuda» y un recordatorio; sin respuesta, la familia recibe un aviso.
- Protegido: tarjeta «Mi ubicación» con mapa pequeño y precisión (se puede ocultar).
- E2E: crear zona, aviso al salir, pregunta y respuesta del bienestar.

### Compatibilidad
- Cambios de base de datos solo aditivos: la 0.6.0 sigue funcionando igual (ubicación y SOS sin cambios).

## [0.6.0] - 2026-12-16

Aprobado por JoaK el 16/12/2026 («go go go»): una sola compilación grande con 9 puntos.

### Añadido
- **Avisos a la familia (no SOS)** por push, en su propia cola (`family_notices`) para no
  retrasar nunca un SOS: batería baja del móvil de la persona protegida (≤ 20 %, una vez por
  bajada), móvil sin señales durante 60 min y cuando vuelve, y cuando alguien atiende o resuelve
  una alerta o la persona la cancela (a los demás familiares). Canal Android propio «Avisos de la
  familia».
- **La pantalla roja se quita sola** en los demás teléfonos cuando otro familiar atiende la alerta
  o se resuelve o cancela.
- **Foto de la persona protegida en la pantalla roja** (la app la guarda en el teléfono al
  cargarla; también en «Probar alarma»).
- **Tiempos de cada SOS** en «Detalles de los avisos»: pulsado (widget o botón), llegada al
  servidor, envío a Google y llegada a CADA teléfono (`push_receipts`, `sos_timing`).
- **Guía de ajustes del móvil por marca** en las dos apps: detecta Honor, Huawei, Xiaomi, Samsung,
  OPPO/realme/OnePlus, vivo o Pixel; enseña cada ajuste con ✓/✗ y un botón que abre la pantalla
  exacta. En Xiaomi incluye sus permisos propios («Mostrar en pantalla de bloqueo», «Ventanas
  emergentes en segundo plano»), principal sospechoso del retraso de la pantalla roja.
- **Vigilancia dentro de Supabase cada 5 min** (`private.health_check`): avisos atascados, tareas
  con error, fallos del envío y que el borrado de ubicaciones a los 7 días se hace. Si algo falla,
  push al administrador de la plataforma; tarjeta «Estado del servidor» en Círculo.

### Cambiado
- Protegido envía su posición y batería cada 5 min aunque no se mueva (antes solo al moverse
  50 m), para poder saber si el móvil sigue vivo.

### Corregido
- Familia: la tarjeta de una alerta aceptada se descuadraba con nombres largos («SOS · Mamá» en
  vertical). Estado en su propia línea y solo el nombre de pila.

## [0.5.0] - 2026-12-12

Aprobado por JoaK el 12/12/2026 («go con foto»).

### Añadido
- **Registro solo con invitación o código de alta (DP-02).** Supabase pregunta a la base de datos
  antes de crear cada cuenta (`hook_before_user_created`) y la rechaza si el correo no se autorizó
  antes con una invitación vigente o un código de alta (`reserve_signup`). Las cuentas que ya
  existen y los teléfonos de Protegido no cambian. Crear una familia exige un código de alta o ser
  el propietario de la plataforma, que los genera desde Círculo (`create_signup_code`).
- **Perfil.** «Mi perfil» con nombre, parentesco, teléfono y foto; el administrador cambia el
  nombre, el teléfono y la foto de la persona protegida. Botón «Llamar» en las alertas y en
  Círculo. Fotos (JPEG 256 px) en la base de datos, visibles solo para la familia. Todo cambio
  queda en la auditoría.
- **Firma propia de los APK (DP-01)** con rotación de clave (APK Signature Scheme v3) desde la clave
  debug: los teléfonos actualizan sin desinstalar y la clave debug ya no puede publicar encima.

### Cambiado
- **Botón SOS de Protegido: un toque** abre la cuenta atrás de 5 s con «Cancelar», igual que el
  widget (antes había que mantenerlo pulsado 3 s y confirmar). Pedido por JoaK.
- Los nombres al crear la familia, unirse o añadir una persona protegida vienen en blanco y son
  obligatorios (antes «Familiar A» / «Persona protegida» se guardaban tal cual).

## [0.4.0] - 2026-12-12

Decisiones DP-05 y DP-06, aprobadas por JoaK el 11/12/2026. Compatible con las apps 0.3.x
mientras se actualizan: nadie pierde la vista de la ubicación ni deja de enviarla al actualizar el
servidor.

### Añadido

- Consentimiento de la persona protegida (DP-05): al abrir CORA Protegido 0.4.0 aparece «Antes de
  empezar» con qué se comparte, quién lo ve, cuánto se guarda y que CORA no llama al 112.
  «Acepto» o «Solo el SOS, sin compartir mi ubicación». Se guarda en el servidor con fecha y
  versión del texto (v1). «Dejar de compartir mi ubicación» lo retira: el teléfono deja de enviar
  posiciones y el servidor no guarda ninguna más; el SOS sigue funcionando. Familia → Círculo
  muestra el estado de cada persona protegida.
- Permiso de ubicación por familiar (DP-06): el administrador la ve siempre; cada familiar solo
  con permiso. Círculo → Miembros: «Dar ubicación» / «Quitar ubicación» (queda en la auditoría).
  Los familiares que ya estaban lo conservan y los invitados nuevos lo reciben al unirse. Sin
  permiso, el mapa lo explica.
- Retención (DP-07), vigilancia cada 15 min (DP-04) y respaldo nocturno cifrado (DP-09): ver
  docs/release/RESPALDO.md.

## [0.3.1] - 2026-12-11

Solo CORA Familia. En la prueba de 0.2.1, «Probar alarma» abría la pantalla roja en Honor y Xiaomi,
pero el SOS real llegaba como aviso normal: la alarma dependía del JavaScript de la app al recibir
el aviso y ese camino nunca se había probado con un aviso real de Google.

### Cambiado

- La alarma del SOS la abre el código nativo (CoraMessagingService) en cuanto Google entrega el
  aviso, sin esperar a la app. «Último intento» dice quién la abrió y con qué prioridad llegó el
  aviso (si Android la rebajó, sale «NORMAL»).
- Inicio automático: también OPPO, realme, OnePlus, vivo e iQOO.

### Pruebas

- E2E con un aviso REAL de Google (FCM) a la Familia del emulador, con la app cerrada y la pantalla
  apagada: debe abrirse la pantalla roja y debe abrirla el servicio nativo. Los mensajes salen del
  mismo código que usa el servidor (functions/_shared/fcm-mensajes.ts).

## [0.3.0] - 2026-12-11

### Añadido

- Círculo familiar: el administrador genera un código «Invitar a un familiar» (un solo uso, 24 h);
  la otra persona entra con su propio correo, toca «Tengo un código de invitación» y queda como
  familiar que recibe los SOS. Límite de intentos fallidos y de miembros por familia.
- E2E: segunda persona protegida en la misma familia e invitación con otra cuenta.

## [0.2.1] - 2026-12-11

Arreglos tras la prueba de 0.2.0 en Honor. Lo marcado «por confirmar» solo se puede ver en un
teléfono real (ver docs/testing/ANALISIS_WIDGET_ALARMA_2026-12-11.md).

### Cambiado

- Alarma de Familia: es un aviso nuevo (antes sustituía al push y Android no abría la pantalla
  completa); con «Mostrar sobre otras apps» se abre directamente. Por confirmar en Honor y Xiaomi.
- Familia: botón «Probar alarma (10 s)» y diagnóstico (permisos y último intento) en Círculo;
  tarjeta para «Mostrar sobre otras apps»; inicio automático también en Xiaomi.
- Widget: se redibuja al actualizar la app y recibe el estado directamente; «Ya lo he puesto»
  esconde «+ SOS en inicio»; diagnóstico del widget junto a la versión. Por confirmar en Honor y
  Xiaomi.
- E2E: alarma con la pantalla apagada y actualización encima de la versión instalada.

## [0.2.0] - 2026-12-10

Primer MVP en la nube: ubicación real, push real, widget SOS y aviso a pantalla completa.

### Cambiado (ajustes visuales tras la prueba del widget)

- CORA Protegido: la pantalla se desplaza y, con una alerta abierta, el botón SOS es más pequeño y va debajo de la tarjeta de estado; ya no tapa «Cancelar: estoy bien» ni el texto del 112.
- CORA Protegido: «Familiar está en ello» (solo el nombre); la cuenta atrás reparte el texto en tres líneas.
- Widget SOS: recibe siempre su línea de estado; en 2 columnas se dibuja en horizontal; «+ SOS en inicio» se oculta cuando ya está puesto.
- CORA Familia, Alertas: arriba solo las activas («Todo tranquilo» si no hay), debajo el historial en una línea por alerta agrupado por día (se despliega al tocar), los avisos push en «Detalles» y «Ver más» de 10 en 10.

### Añadido

- Producción en Supabase Cloud con el workflow `Nube`: migraciones, Edge Functions, Auth (OTP por SMTP propio) y FCM.
- Ubicación real de la persona protegida en segundo plano, con cola sin conexión y un historial de 7 días.
- CORA Familia: pestaña Mapa con la posición actual o la última conocida, el recorrido de 24 h, la batería y el botón «Cómo llegar».
- Avisos push reales (FCM) para el SOS nuevo, el reaviso a los 2 min y el aviso al administrador a los 5 min.
- APK optimizados (release, arm64) descargables desde un enlace.
- El aviso push sale en cuanto se crea el SOS, sin esperar al ciclo de 10 s.
- Confirmación de entrega: la alerta muestra si el aviso llegó al móvil del familiar y cuánto tardó.
- Mapa: botón Mapa/Satélite (imágenes de Esri World Imagery).
- CORA Protegido: widget SOS en la pantalla de inicio con cuenta atrás de 5 s y «Cancelar».
- CORA Familia: el SOS aparece a pantalla completa, como una llamada, aunque el móvil esté bloqueado.
- El aviso push pide visibilidad pública y prioridad máxima en la pantalla de bloqueo.
- Widget SOS nativo (Kotlin, sin librería): el anterior desaparecía al colocarlo en Honor y Xiaomi.
- Widget SOS: mínimo de 1×1 casilla e imagen de muestra (MagicOS decía «no hay espacio»); botón en CORA Protegido para colocarlo desde la app.
- CORA Familia en Honor/Huawei: acceso directo a «Inicio de aplicaciones».
- Versión visible en las dos apps (Protegido: abajo; Familia: pestaña Círculo) con el commit y la fecha de compilación.
- El workflow Nube compila solo las apps listadas en `.github/nube-apks.txt`.

### Cambiado

- CORA Protegido ya no muestra «SOS de prueba» ni «ubicación simulada». Avisa de que CORA no llama al 112.

## [0.1.0] - 2026-12-08

Versión inicial: primer hito físico. Los APK debug de CORA Protegido y CORA Familia
funcionaron en dos teléfonos reales contra Supabase local.

Pendiente de aprobación del CTO; sin etiqueta Git todavía.

### Añadido

- Fundación técnica: monorepo pnpm, TypeScript, ESLint, Prettier, Vitest y CI con gitleaks.
- Documentación oficial de fundación, identidad visual y decisiones (DECISIONS.md).
- App `@cora/familia` con las dos experiencias, CORA Protegido y CORA Familia, y vista previa web con datos simulados.
- Backend Supabase local: núcleo del circuito SOS con RLS y pgTAP (I1), OTP de familiares y emparejamiento de CORA Protegido (I2), outbox transaccional y escalado SOS a 120/300 s con notificaciones simuladas (I3).
- Demo web conectada a Supabase local (`pnpm demo`).
- APK debug de CORA Protegido y CORA Familia conectados a Supabase local por USB (`pnpm android:apk`), con recorrido E2E en Android.

### Limitaciones conocidas

- Sin ubicación real: decisiones A-04/A-05 vigentes. A-08, R1 y R2 no superadas.
- Notificaciones simuladas; solo entorno local.

# CORA — Estado del catálogo de funcionalidades

Actualizado: 23 de diciembre de 2026 (noche). Revisado sobre el código real de la rama claude/project-thread-1asv32 (0.10.0 publicada, commit ad253b8).

VALIDADA = comprobada en móviles reales (pruebas de JoaK) o, si es una función del servidor, comprobada en producción. IMPLEMENTADA = existe en el código pero falta esa comprobación.

Leyenda: ⚪ PLANIFICADA (gris) · 🔵 EN DESARROLLO (azul) · 🟡 IMPLEMENTADA (amarillo) · 🟢 VALIDADA (verde)

## Recuento

| Estado | Total |
| --- | ---: |
| 🟢 VALIDADA | 85 |
| 🟡 IMPLEMENTADA | 1 |
| 🔵 EN DESARROLLO | 0 |
| ⚪ PLANIFICADA | 6 |
| **Total** | **92** |

Además hay 20 funcionalidades añadidas durante el desarrollo, en el apartado 6, fuera del recuento.

| Área | Validada | Implementada | En desarrollo | Planificada |
| --- | ---: | ---: | ---: | ---: |
| CORA Protegido | 27 | 0 | 0 | 0 |
| CORA Familia | 28 | 0 | 0 | 1 |
| Funcionalidades compartidas | 13 | 1 | 0 | 0 |
| Funcionalidades para futuras versiones | 17 | 0 | 0 | 5 |

## 1. CORA Protegido

### A. Emergencias y SOS

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 1 | Botón SOS de emergencia. | 🟢 **VALIDADA** | Probado en tus móviles (9-dic). |
| 2 | Activación de alerta mediante pulsación. | 🟢 **VALIDADA** | Desde 0.5.0: un toque y cuenta atrás de 5 s, como el widget. Validado en Honor y Xiaomi. |
| 3 | Confirmación visual de que el SOS se ha enviado. | 🟢 **VALIDADA** |  |
| 4 | Confirmación de que la familia ha recibido la alerta. | 🟢 **VALIDADA** | «Tu familia ha recibido el aviso», visto en tus móviles (16-dic). |
| 5 | Información sobre quién ha aceptado hacerse cargo. | 🟢 **VALIDADA** | «Fulano está en ello». Ciclo completo probado el 9-dic. |
| 6 | Aviso cuando la alerta ha sido atendida. | 🟢 **VALIDADA** | «Alerta resuelta». Ciclo completo probado el 9-dic. |
| 7 | Posibilidad de cancelar una alerta antes de que sea aceptada. | 🟢 **VALIDADA** | «Cancelar: estoy bien» antes de que nadie la acepte. Validado (16-dic). |
| 8 | Protección frente a pulsaciones accidentales o repetidas. | 🟢 **VALIDADA** | Cuenta atrás de 5 s con «Cancelar» (validado en 0.5.0). Dos pulsaciones sin conexión llegan como una sola alerta (16-dic). |
| 9 | Registro de eventos relacionados con cada alerta. | 🟢 **VALIDADA** | Registro que no se puede borrar ni modificar. Comprobado en el servidor (pruebas automáticas, 16-dic). |

### B. Localización

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 10 | Obtener ubicación GPS del dispositivo. | 🟢 **VALIDADA** |  |
| 11 | Compartir ubicación con familiares autorizados. | 🟢 **VALIDADA** |  |
| 12 | Mostrar la ubicación actual. | 🟢 **VALIDADA** | 0.7.0: tarjeta «Mi ubicación» con mapa pequeño (se puede ocultar). Validado (22-dic). |
| 13 | Indicar cuándo se actualizó la última ubicación. | 🟢 **VALIDADA** | «Enviada a las HH:MM», visto (16-dic). |
| 14 | Mostrar información sobre la precisión de la ubicación. | 🟢 **VALIDADA** | La tarjeta «Mi ubicación» muestra la precisión. Validado (22-dic). |
| 15 | Compartir ubicación durante una alerta SOS. | 🟢 **VALIDADA** | Desde 0.8.2: posición nueva al pulsar SOS y otra cada 30 s mientras la alerta está abierta (también con la app cerrada). Validado (22-dic). |

### C. Comunicación y conexión

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 16 | Comunicación con CORA Familia a través de Internet. | 🟢 **VALIDADA** |  |
| 17 | Funcionamiento mediante Wi-Fi o datos móviles. | 🟢 **VALIDADA** | Familia y Protegido validados con datos móviles (22-dic). |
| 18 | Guardar alertas cuando no existe conexión. | 🟢 **VALIDADA** | Se guarda en el teléfono. Validado en modo avión (16-dic). |
| 19 | Reintentar el envío cuando se recupera Internet. | 🟢 **VALIDADA** | Validado: al quitar el modo avión sonaron las alarmas (16-dic). Llega una sola alerta aunque se pulse dos veces. |
| 20 | Mantener la vinculación familiar aunque se cierre la aplicación. | 🟢 **VALIDADA** | Tras apagar y encender el móvil, el SOS del widget llegó sin volver a vincular (16-dic). |
| 21 | Mantener la sesión del dispositivo. | 🟢 **VALIDADA** | Se mantiene tras reiniciar el móvil (16-dic). |
| 22 | Mostrar el estado de conexión y comunicación. | 🟢 **VALIDADA** | «Conectado / Sin conexión», visto (16-dic). |

### D. Experiencia de usuario

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 23 | Interfaz sencilla y accesible. | 🟢 **VALIDADA** | Usada a diario por la familia (16-dic). |
| 24 | Botón SOS grande y fácilmente identificable. | 🟢 **VALIDADA** |  |
| 25 | Mensajes claros y fáciles de entender. | 🟢 **VALIDADA** | Vistos en tus móviles (16-dic). |
| 26 | Indicadores visuales del estado de las alertas. | 🟢 **VALIDADA** | Enviada → Recibida → Aceptada → Resuelta, visto (16-dic). |
| 27 | Widget de acceso rápido a las funciones de protección. | 🟢 **VALIDADA** | Widget nativo validado en Honor (10-dic). El estado dentro del widget (0.2.1) está por confirmar en tu móvil. |

## 2. CORA Familia

### A. Registro y configuración

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 1 | Registro e inicio de sesión. | 🟢 **VALIDADA** | Desde 0.5.0 solo con invitación o código de alta. Validado en Honor y Xiaomi. |
| 2 | Autenticación mediante código OTP por correo electrónico. | 🟢 **VALIDADA** |  |
| 3 | Creación de un grupo familiar. | 🟢 **VALIDADA** |  |
| 4 | Vinculación de personas protegidas mediante código. | 🟢 **VALIDADA** |  |
| 5 | Incorporación de familiares y cuidadores. | 🟢 **VALIDADA** | «Invitar a un familiar» con código de un solo uso (0.3.0). Validado con las cuentas de tu esposa y tu hijo (16-dic). |
| 6 | Gestión de dispositivos vinculados. | 🟢 **VALIDADA** | Lista y «Revocar»: revocado y vuelto a añadir (16-dic). |
| 7 | Administración de permisos individuales. | 🟢 **VALIDADA** | «Dar / Quitar ubicación» por familiar, validado (22-dic). Recibir SOS no se puede quitar. |

### B. Gestión de alertas

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 8 | Recepción de alertas SOS. | 🟢 **VALIDADA** |  |
| 9 | Notificación de nuevas alertas. | 🟢 **VALIDADA** | Llega en ~1 s. Con el móvil bloqueado tardó 27–82 s (Honor). |
| 10 | Visualización de la persona que solicita ayuda. | 🟢 **VALIDADA** |  |
| 11 | Consulta de la ubicación asociada a la alerta. | 🟢 **VALIDADA** | Última posición en la tarjeta + «Cómo llegar», visto (16-dic). |
| 12 | Aceptación de una alerta. | 🟢 **VALIDADA** |  |
| 13 | Acción «Yo me encargo». | 🟢 **VALIDADA** | Botón «Aceptar: yo me encargo». |
| 14 | Identificación del familiar que ha aceptado. | 🟢 **VALIDADA** | «Fulano se está encargando». |
| 15 | Resolución de la alerta. | 🟢 **VALIDADA** | «Atendida» o «Falsa alarma». |
| 16 | Cancelación de alertas cuando corresponda. | 🟢 **VALIDADA** | La cancela la persona protegida; Familia ve «Cancelada». Validado (16-dic). |
| 17 | Consulta del estado actualizado de cada alerta. | 🟢 **VALIDADA** | Se actualiza cada 2 s. |
| 18 | Historial de alertas e incidencias. | 🟢 **VALIDADA** | Historial compacto con «Ver más», visto (16-dic). |

### C. Gestión de cuidadores

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 19 | Varios familiares pueden estar vinculados a una persona protegida. | 🟢 **VALIDADA** | Validado con tu esposa y tu hijo (16-dic). |
| 20 | Todos los cuidadores autorizados pueden recibir alertas. | 🟢 **VALIDADA** | Validado con cuentas distintas; a tu esposa le sonó la alarma en la calle, con datos móviles (16-dic). |
| 21 | El primer cuidador que acepta se hace responsable. | 🟢 **VALIDADA** | El servidor bloquea una segunda aceptación. Validado con tu esposa y tu hijo (16-dic). |
| 22 | Los demás familiares pueden conocer quién está atendiendo la alerta. | 🟢 **VALIDADA** | «Aceptada por…» visto con varias cuentas (16-dic). |
| 23 | Escalado de alertas cuando nadie responde. | 🟢 **VALIDADA** | Reaviso a los 2 min llegó a tu móvil (9-dic). Aviso al administrador a los 5 min. |
| 24 | Configuración de tiempos de escalado. | ⚪ **PLANIFICADA** | Fijos en el servidor (2 y 5 min); sin pantalla. |
| 25 | Gestión de permisos y accesos. | 🟢 **VALIDADA** | Permiso de ubicación por familiar, revocar dispositivos, invitaciones y avisos por persona (solo el administrador). Validado (22-dic). |

### D. Localización

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 26 | Visualización de la ubicación de la persona protegida. | 🟢 **VALIDADA** | Mapa y Satélite. |
| 27 | Consulta de la última ubicación conocida. | 🟢 **VALIDADA** | «Última posición conocida» si pasan más de 15 min, visto (16-dic). |
| 28 | Información sobre antigüedad y precisión de la ubicación. | 🟢 **VALIDADA** | «Hace X min · ±Y m», visto (16-dic). |
| 29 | Acceso condicionado al consentimiento y permisos correspondientes. | 🟢 **VALIDADA** | Sin consentimiento el servidor descarta la ubicación (validado en 0.4.0); permiso de ubicación por familiar validado (22-dic). |

## 3. Funcionalidades compartidas

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 1 | Comunicación entre CORA Protegido y CORA Familia. | 🟢 **VALIDADA** |  |
| 2 | Sincronización de información mediante backend en la nube. | 🟢 **VALIDADA** | Supabase en la nube. |
| 3 | Vinculación segura entre dispositivos. | 🟢 **VALIDADA** | Código de un solo uso que caduca; se puede revocar. |
| 4 | Gestión de familias. | 🟡 **IMPLEMENTADA** | Crear familia con código de alta (0.5.0); sin editar ni borrar. |
| 5 | Gestión de personas protegidas. | 🟢 **VALIDADA** | Añadir una o varias; editar su perfil, teléfono y foto (validado en 0.5.0). |
| 6 | Gestión de cuidadores. | 🟢 **VALIDADA** | Invitar, perfil propio con foto y permiso de ubicación, validados (22-dic). |
| 7 | Control individualizado de permisos. | 🟢 **VALIDADA** | Permiso de ubicación por familiar y «Mis notificaciones», validados (22-dic). |
| 8 | Consentimiento de la persona protegida. | 🟢 **VALIDADA** | Pantalla «Antes de empezar», guardado con fecha y versión, retirable (0.4.0). Validado en Honor y Xiaomi. |
| 9 | Historial de eventos y alertas. | 🟢 **VALIDADA** | Historial y auditoría inmutables; comprobado en el servidor (16-dic). |
| 10 | Sincronización de estados. | 🟢 **VALIDADA** |  |
| 11 | Persistencia de información. | 🟢 **VALIDADA** | Los datos se conservan a través de 4 versiones; las copias nocturnas crecen de 36 a 86 KB desde el 11-dic. |
| 12 | Protección de datos personales. | 🟢 **VALIDADA** | Aislamiento por familia, copia cifrada y registro por invitación, comprobados. Borrado de ubicaciones a los 7 días visto en «Estado del servidor» (último 22-dic 4:17; la más antigua tiene 7 días). |
| 13 | Control de acceso. | 🟢 **VALIDADA** | Reglas en las 18 tablas; comprobado que una familia no ve nada de otra (16-dic). |
| 14 | Recuperación ante problemas de conexión. | 🟢 **VALIDADA** | Cola de SOS validada en modo avión (16-dic). La cola de ubicación, sin prueba expresa. |

## 4. Funcionamiento del sistema SOS

| Estado | Control | Nota |
| --- | --- | --- |
| SOS enviado | 🟢 **VALIDADA** | Probado el 9-dic. |
| Recibida | 🟢 **VALIDADA** | Aviso en ~1 s. |
| Aceptada | 🟢 **VALIDADA** | «Aceptar: yo me encargo». |
| Atendida | 🟢 **VALIDADA** | «Atendida» o «Falsa alarma». |
| Cancelada | 🟢 **VALIDADA** | Desde Protegido, solo antes de aceptar. Validado (16-dic). |
| Escalado | 🟢 **VALIDADA** | Reaviso a los 2 min (validado) y al administrador a los 5 min. |

## 5. Funcionalidades para futuras versiones

### A. Localización avanzada

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 1 | Seguimiento de ubicación en segundo plano. | 🟢 **VALIDADA** | Cada 3 min o 50 m. Recorrido visto tras varias horas (22-dic). |
| 2 | Historial de ubicaciones. | 🟢 **VALIDADA** | Se guardan 7 días; recorrido de varias horas visto (22-dic). |
| 3 | Consulta de recorridos anteriores. | 🟢 **VALIDADA** | Recorrido de las últimas 24 h en el mapa, validado (22-dic). |
| 4 | Geovallas o zonas seguras. | 🟢 **VALIDADA** | Zonas creadas desde el mapa (100/250/500 m), en la pestaña Cuidado. Validado con la zona «Casa» (22-dic). |
| 5 | Avisos de entrada y salida de zonas. | 🟢 **VALIDADA** | Push al entrar o salir. Validado con la zona «Casa» (22-dic). |
| 6 | Alertas por salida de zonas habituales. | 🟢 **VALIDADA** | Aviso al salir de una zona segura. Validado con la zona «Casa» (22-dic). |

### B. Protección y acompañamiento

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 7 | Aviso de batería baja del dispositivo protegido. | 🟢 **VALIDADA** | 0.6.0: push a la familia al bajar del 20 %. Validado en móvil real (21-dic). |
| 8 | Aviso de pérdida de conexión. | 🟢 **VALIDADA** | Push si el móvil protegido pasa 60 min sin señales, y otro cuando vuelve. Validado (22-dic). |
| 9 | Aviso de dispositivo sin actividad o desconectado. | 🟢 **VALIDADA** | El mismo aviso de «sin señales» (60 min). Validado (22-dic). |
| 10 | Comprobaciones periódicas de estado. | 🟢 **VALIDADA** | El servidor revisa cada 5 min cada móvil protegido y el «¿Estás bien?» diario. Validado (22-dic). |
| 11 | Recordatorios de comprobación de bienestar. | 🟢 **VALIDADA** | «¿Estás bien?» diario con días, pausa y «Preguntar ahora» (0.8.0). Validado (22-dic). |
| 12 | Avisos preventivos a familiares. | 🟢 **VALIDADA** | Batería baja (21-dic) y móvil sin señales (22-dic), validados. |

### C. Gestión familiar avanzada

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 13 | Varios dispositivos protegidos por familia. | 🟢 **VALIDADA** | Segunda persona protegida añadida, con su propia tarjeta en Inicio (22-dic). No consta una prueba con dos teléfonos Protegido vinculados a la vez. |
| 14 | Varios grupos de cuidadores. | ⚪ **PLANIFICADA** |  |
| 15 | Configuración avanzada de prioridades. | ⚪ **PLANIFICADA** |  |
| 16 | Reglas personalizadas de escalado. | ⚪ **PLANIFICADA** |  |
| 17 | Historial avanzado de incidencias. | ⚪ **PLANIFICADA** |  |
| 18 | Informes de actividad. | ⚪ **PLANIFICADA** |  |

### D. Notificaciones

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 19 | Notificaciones push reales. | 🟢 **VALIDADA** | Firebase; ~1 s (9-dic). |
| 20 | Avisos persistentes de emergencia. | 🟢 **VALIDADA** | Pantalla roja a pantalla completa (0.3.1), validada en Honor y Xiaomi. Con la guía de 0.6.0 llegó muy rápido al Xiaomi (16-dic, sin medir segundos). |
| 21 | Notificaciones de cambios de estado. | 🟢 **VALIDADA** | 0.6.0: push a los demás cuando alguien atiende, resuelve o se cancela la alerta. Validado (16-dic). |
| 22 | Avisos configurables para cada cuidador. | 🟢 **VALIDADA** | «Mis notificaciones»: cada familiar apaga para sí los avisos de «¿Estás bien?», zonas y móvil. El SOS llega siempre. Validado (22-dic). |

## 6. Añadidas durante el desarrollo (fuera de las 92)

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 1 | Código de alta para familias nuevas (filtro al crear cuenta). | 🟢 **VALIDADA** | 0.5.0. Validado en Honor y Xiaomi. |
| 2 | Perfil de cada persona: nombre, parentesco, teléfono y botón «Llamar». | 🟢 **VALIDADA** | 0.5.0. |
| 3 | Foto de perfil (privada por familia). | 🟢 **VALIDADA** | 0.5.0, en Círculo, Alertas y Mapa. |
| 4 | Firma propia de las apps (instala encima sin desinstalar). | 🟢 **VALIDADA** | 0.5.0, clave propia con rotación. |
| 5 | Diagnóstico visible en las apps (widget, alarma, último aviso). | 🟢 **VALIDADA** | Desde 0.2.1, visto (16-dic). |
| 6 | Foto en la pantalla roja del SOS. | 🟢 **VALIDADA** | 0.6.0. Validado (16-dic). |
| 7 | La pantalla roja se quita sola en los demás móviles cuando alguien atiende. | 🟢 **VALIDADA** | 0.6.0. Validado con dos cuentas (16-dic). |
| 8 | Tiempos de cada SOS (envío, llegada a cada móvil, origen widget o botón). | 🟢 **VALIDADA** | SOS desde el widget (22-dic): servidor −0,7 s (reloj del móvil algo adelantado), Google +0,9 s, llegada al Honor +1,1 s. Con el botón y fuera de casa con datos móviles también llegó casi al instante. |
| 9 | Guía de ajustes del móvil por marca (batería, inicio automático). | 🟢 **VALIDADA** | 0.6.0. Validado (16-dic). |
| 10 | Rediseño de Familia: pestañas Inicio, Mapa, Cuidado y Familia, con una tarjeta de estado por persona. | 🟢 **VALIDADA** | 0.8.0. Validado (22-dic). |
| 11 | «Estoy bien» siempre a mano en Protegido. | 🟢 **VALIDADA** | 0.8.0. Validado (22-dic). |
| 12 | Avisos automáticos por persona con interruptor (batería baja, sin señal). | 🟢 **VALIDADA** | 0.8.0, solo el administrador. Validado (22-dic). |
| 13 | Alarma propia de CORA («Pitido urgente») a volumen máximo mientras suena. | 🟢 **VALIDADA** | 0.8.2. Validado (22-dic). |
| 14 | Mapa satélite en alta definición. | 🟢 **VALIDADA** | 0.8.2. Validado (22-dic). |
| 15 | Alertas de medicación (Protegido avisa a su hora con «Ya la tomé»; aviso a la familia si no confirma en 30 min). | 🟢 **VALIDADA** | 0.9.0. Validado en tus dos móviles de prueba (23-dic). Nota: en el emulador el aviso de respaldo del servidor falló dos veces y luego funcionó dos, sin causa conocida. |
| 16 | Medicación más fácil: varias medicinas a la misma hora, reloj, y tratamientos con fecha de fin que se apagan solos. | 🟢 **VALIDADA** | 0.10.0. Validado en tus móviles de prueba (23-dic). |
| 17 | Inicio de Familia con las tomas de hoy y aviso «Falta una toma» en ámbar. | 🟢 **VALIDADA** | 0.10.0. Validado en tus móviles de prueba (23-dic). |
| 18 | «Cerrar sesión» deja de recibir los SOS y avisos en ese móvil, también sin conexión. | 🟢 **VALIDADA** | 0.10.0. Validado en tus móviles de prueba (23-dic). |
| 19 | Copia nocturna cifrada del servidor. | 🟢 **VALIDADA** | 5 copias programadas en verde, AES-256, 86 KB (16-dic). |
| 20 | Vigilancia del servidor. | 🟢 **VALIDADA** | Vigilancia interna cada 5 min (0.6.0). «Estado del servidor» visto en orden (16-dic). |

## Cómo mantenerlo

- Cuando Claude empiece algo, pasa a EN DESARROLLO; al publicarse, a IMPLEMENTADA; cuando JoaK lo pruebe en su móvil, a VALIDADA.
- Publicado antes: 0.3.0 invitar familiares, 0.3.1 pantalla roja nativa, 0.4.0 consentimiento y ubicación por familiar, 0.5.0 código de alta, perfil con foto, firma propia y SOS de un toque.
- 0.6.0 publicada (16-dic): avisos de batería baja y sin señales, push de cambios de estado, foto en la pantalla roja, tiempos del SOS y guía de ajustes por marca. Validada.
- 0.8.0 validada el 22-dic, con «¿Estás bien?», «Mis notificaciones» y el rediseño. Faltan por probar las zonas seguras.
- Pendiente: mejorar el diseño de Familia (aún no convence a JoaK).
- 0.8.2 validada el 22-dic: alarma propia fuerte, posición nueva al pulsar SOS y cada 30 s, satélite nítido.
- 0.9.0 y 0.10.0 validadas el 23-dic: alertas de medicación, tratamientos, Inicio con las tomas y cerrar sesión.
- Siguiente: piloto real desde el lunes 28-dic con la mamá y el móvil diario de JoaK (sin desarrollo durante el piloto).

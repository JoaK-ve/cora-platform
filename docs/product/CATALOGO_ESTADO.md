# CORA — Estado del catálogo de funcionalidades

Actualizado: 11 de diciembre de 2026. Revisado sobre el código real de la rama claude/project-thread-t39wjq (0.2.1 en curso, commit 2495d5e).

VALIDADA solo si se comprobó en móviles reales (pruebas de JoaK). IMPLEMENTADA = existe en el código pero falta probarlo en móvil.

Leyenda: ⚪ PLANIFICADA (gris) · 🔵 EN DESARROLLO (azul) · 🟡 IMPLEMENTADA (amarillo) · 🟢 VALIDADA (verde)

## Recuento

| Estado | Total |
| --- | ---: |
| 🟢 VALIDADA | 29 |
| 🟡 IMPLEMENTADA | 36 |
| 🔵 EN DESARROLLO | 1 |
| ⚪ PLANIFICADA | 26 |
| **Total** | **92** |

| Área | Validada | Implementada | En desarrollo | Planificada |
| --- | ---: | ---: | ---: | ---: |
| CORA Protegido | 10 | 15 | 0 | 2 |
| CORA Familia | 14 | 10 | 0 | 5 |
| Funcionalidades compartidas | 4 | 7 | 0 | 3 |
| Funcionalidades para futuras versiones | 1 | 4 | 1 | 16 |

## 1. CORA Protegido

### A. Emergencias y SOS

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 1 | Botón SOS de emergencia. | 🟢 **VALIDADA** | Probado en tus móviles (9-dic). |
| 2 | Activación de alerta mediante pulsación. | 🟢 **VALIDADA** | Mantener 3 s + confirmar. |
| 3 | Confirmación visual de que el SOS se ha enviado. | 🟢 **VALIDADA** |  |
| 4 | Confirmación de que la familia ha recibido la alerta. | 🟡 **IMPLEMENTADA** | «Tu familia ha recibido el aviso». Sin prueba expresa en móvil. |
| 5 | Información sobre quién ha aceptado hacerse cargo. | 🟢 **VALIDADA** | «Fulano está en ello». Ciclo completo probado el 9-dic. |
| 6 | Aviso cuando la alerta ha sido atendida. | 🟢 **VALIDADA** | «Alerta resuelta». Ciclo completo probado el 9-dic. |
| 7 | Posibilidad de cancelar una alerta antes de que sea aceptada. | 🟡 **IMPLEMENTADA** | Solo mientras nadie la ha aceptado. |
| 8 | Protección frente a pulsaciones accidentales o repetidas. | 🟡 **IMPLEMENTADA** | 3 s + confirmación; las repeticiones no duplican la alerta y hay límite. Repeticiones sin probar en móvil. |
| 9 | Registro de eventos relacionados con cada alerta. | 🟡 **IMPLEMENTADA** | Registro que no se puede borrar ni modificar. |

### B. Localización

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 10 | Obtener ubicación GPS del dispositivo. | 🟢 **VALIDADA** |  |
| 11 | Compartir ubicación con familiares autorizados. | 🟢 **VALIDADA** |  |
| 12 | Mostrar la ubicación actual. | ⚪ **PLANIFICADA** | Protegido solo dice «Ubicación compartida»; el mapa está en Familia (validado). |
| 13 | Indicar cuándo se actualizó la última ubicación. | 🟡 **IMPLEMENTADA** | «Enviada a las HH:MM». |
| 14 | Mostrar información sobre la precisión de la ubicación. | ⚪ **PLANIFICADA** | Se envía y Familia la ve (±m), pero Protegido no la muestra. |
| 15 | Compartir ubicación durante una alerta SOS. | 🟡 **IMPLEMENTADA** | La alerta muestra la última posición enviada; al pulsar SOS no se pide una posición nueva. |

### C. Comunicación y conexión

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 16 | Comunicación con CORA Familia a través de Internet. | 🟢 **VALIDADA** |  |
| 17 | Funcionamiento mediante Wi-Fi o datos móviles. | 🟡 **IMPLEMENTADA** | Usa cualquier conexión; con datos móviles, por confirmar en tu móvil. |
| 18 | Guardar alertas cuando no existe conexión. | 🟡 **IMPLEMENTADA** | Se guarda en el teléfono. |
| 19 | Reintentar el envío cuando se recupera Internet. | 🟡 **IMPLEMENTADA** | Cada 3 s, sin duplicar. |
| 20 | Mantener la vinculación familiar aunque se cierre la aplicación. | 🟡 **IMPLEMENTADA** |  |
| 21 | Mantener la sesión del dispositivo. | 🟡 **IMPLEMENTADA** | Renovación automática de la sesión. |
| 22 | Mostrar el estado de conexión y comunicación. | 🟡 **IMPLEMENTADA** | «Conectado / Sin conexión». |

### D. Experiencia de usuario

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 23 | Interfaz sencilla y accesible. | 🟡 **IMPLEMENTADA** | Ajustes visuales 0.2.0 hechos. |
| 24 | Botón SOS grande y fácilmente identificable. | 🟢 **VALIDADA** |  |
| 25 | Mensajes claros y fáciles de entender. | 🟡 **IMPLEMENTADA** |  |
| 26 | Indicadores visuales del estado de las alertas. | 🟡 **IMPLEMENTADA** | Enviada → Recibida → Aceptada → Resuelta. |
| 27 | Widget de acceso rápido a las funciones de protección. | 🟢 **VALIDADA** | Widget nativo colocado y funcionando en tu Honor (10-dic). Estado dentro del widget: en desarrollo (0.2.1). |

## 2. CORA Familia

### A. Registro y configuración

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 1 | Registro e inicio de sesión. | 🟢 **VALIDADA** |  |
| 2 | Autenticación mediante código OTP por correo electrónico. | 🟢 **VALIDADA** |  |
| 3 | Creación de un grupo familiar. | 🟢 **VALIDADA** |  |
| 4 | Vinculación de personas protegidas mediante código. | 🟢 **VALIDADA** |  |
| 5 | Incorporación de familiares y cuidadores. | ⚪ **PLANIFICADA** | Versión 0.3.0 «Invitar a un familiar» (aprobada, después de 0.2.1). |
| 6 | Gestión de dispositivos vinculados. | 🟡 **IMPLEMENTADA** | Lista y botón «Revocar». |
| 7 | Administración de permisos individuales. | ⚪ **PLANIFICADA** | Existe en la base de datos, sin pantalla para cambiarlos. |

### B. Gestión de alertas

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 8 | Recepción de alertas SOS. | 🟢 **VALIDADA** |  |
| 9 | Notificación de nuevas alertas. | 🟢 **VALIDADA** | Llega en ~1 s. Con el móvil bloqueado tardó 27–82 s (Honor). |
| 10 | Visualización de la persona que solicita ayuda. | 🟢 **VALIDADA** |  |
| 11 | Consulta de la ubicación asociada a la alerta. | 🟡 **IMPLEMENTADA** | Última posición en la tarjeta + «Cómo llegar». |
| 12 | Aceptación de una alerta. | 🟢 **VALIDADA** |  |
| 13 | Acción «Yo me encargo». | 🟢 **VALIDADA** | Botón «Aceptar: yo me encargo». |
| 14 | Identificación del familiar que ha aceptado. | 🟢 **VALIDADA** | «Fulano se está encargando». |
| 15 | Resolución de la alerta. | 🟢 **VALIDADA** | «Atendida» o «Falsa alarma». |
| 16 | Cancelación de alertas cuando corresponda. | 🟡 **IMPLEMENTADA** | La cancela la persona protegida; Familia ve «Cancelada». |
| 17 | Consulta del estado actualizado de cada alerta. | 🟢 **VALIDADA** | Se actualiza cada 2 s. |
| 18 | Historial de alertas e incidencias. | 🟡 **IMPLEMENTADA** | Historial compacto con «Ver más» (0.2.0). |

### C. Gestión de cuidadores

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 19 | Varios familiares pueden estar vinculados a una persona protegida. | ⚪ **PLANIFICADA** | La base lo admite, pero falta invitar (0.3.0). |
| 20 | Todos los cuidadores autorizados pueden recibir alertas. | 🟡 **IMPLEMENTADA** | Probado solo con la misma cuenta en 2 móviles (11-dic). Con cuentas distintas, tras 0.3.0. |
| 21 | El primer cuidador que acepta se hace responsable. | 🟡 **IMPLEMENTADA** | El servidor bloquea una segunda aceptación. |
| 22 | Los demás familiares pueden conocer quién está atendiendo la alerta. | 🟡 **IMPLEMENTADA** |  |
| 23 | Escalado de alertas cuando nadie responde. | 🟢 **VALIDADA** | Reaviso a los 2 min llegó a tu móvil (9-dic). Aviso al administrador a los 5 min. |
| 24 | Configuración de tiempos de escalado. | ⚪ **PLANIFICADA** | Fijos en el servidor (2 y 5 min); sin pantalla. |
| 25 | Gestión de permisos y accesos. | ⚪ **PLANIFICADA** | Roles administrador/cuidador en la base; sin pantalla. |

### D. Localización

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 26 | Visualización de la ubicación de la persona protegida. | 🟢 **VALIDADA** | Mapa y Satélite. |
| 27 | Consulta de la última ubicación conocida. | 🟡 **IMPLEMENTADA** | «Última posición conocida» si pasan más de 15 min. |
| 28 | Información sobre antigüedad y precisión de la ubicación. | 🟡 **IMPLEMENTADA** | «Hace X min · ±Y m». |
| 29 | Acceso condicionado al consentimiento y permisos correspondientes. | 🟡 **IMPLEMENTADA** | Solo miembros autorizados de la familia; falta el consentimiento explícito. |

## 3. Funcionalidades compartidas

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 1 | Comunicación entre CORA Protegido y CORA Familia. | 🟢 **VALIDADA** |  |
| 2 | Sincronización de información mediante backend en la nube. | 🟢 **VALIDADA** | Supabase en la nube. |
| 3 | Vinculación segura entre dispositivos. | 🟢 **VALIDADA** | Código de un solo uso que caduca; se puede revocar. |
| 4 | Gestión de familias. | 🟡 **IMPLEMENTADA** | Crear familia; sin editar ni borrar. |
| 5 | Gestión de personas protegidas. | 🟡 **IMPLEMENTADA** | Añadir una o varias. |
| 6 | Gestión de cuidadores. | ⚪ **PLANIFICADA** | Versión 0.3.0. |
| 7 | Control individualizado de permisos. | ⚪ **PLANIFICADA** |  |
| 8 | Consentimiento de la persona protegida. | ⚪ **PLANIFICADA** | Hoy solo los permisos de Android. |
| 9 | Historial de eventos y alertas. | 🟡 **IMPLEMENTADA** |  |
| 10 | Sincronización de estados. | 🟢 **VALIDADA** |  |
| 11 | Persistencia de información. | 🟡 **IMPLEMENTADA** |  |
| 12 | Protección de datos personales. | 🟡 **IMPLEMENTADA** | Acceso por familia, ubicaciones borradas a los 7 días, sin nombres reales en el repositorio. Falta una revisión. |
| 13 | Control de acceso. | 🟡 **IMPLEMENTADA** | Reglas en la base de datos para cada tabla. |
| 14 | Recuperación ante problemas de conexión. | 🟡 **IMPLEMENTADA** | Colas de SOS y de ubicación con reintento. |

## 4. Funcionamiento del sistema SOS

| Estado | Control | Nota |
| --- | --- | --- |
| SOS enviado | 🟢 **VALIDADA** | Probado el 9-dic. |
| Recibida | 🟢 **VALIDADA** | Aviso en ~1 s. |
| Aceptada | 🟢 **VALIDADA** | «Aceptar: yo me encargo». |
| Atendida | 🟢 **VALIDADA** | «Atendida» o «Falsa alarma». |
| Cancelada | 🟡 **IMPLEMENTADA** | Desde Protegido, solo antes de aceptar. |
| Escalado | 🟢 **VALIDADA** | Reaviso a los 2 min (validado) y al administrador a los 5 min. |

## 5. Funcionalidades para futuras versiones

### A. Localización avanzada

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 1 | Seguimiento de ubicación en segundo plano. | 🟡 **IMPLEMENTADA** | Cada 3 min o 50 m. No validado durante horas. |
| 2 | Historial de ubicaciones. | 🟡 **IMPLEMENTADA** | Se guardan 7 días. |
| 3 | Consulta de recorridos anteriores. | 🟡 **IMPLEMENTADA** | Recorrido de las últimas 24 h en el mapa. |
| 4 | Geovallas o zonas seguras. | ⚪ **PLANIFICADA** |  |
| 5 | Avisos de entrada y salida de zonas. | ⚪ **PLANIFICADA** |  |
| 6 | Alertas por salida de zonas habituales. | ⚪ **PLANIFICADA** |  |

### B. Protección y acompañamiento

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 7 | Aviso de batería baja del dispositivo protegido. | ⚪ **PLANIFICADA** | Ya se ve el % en el mapa, sin aviso. |
| 8 | Aviso de pérdida de conexión. | ⚪ **PLANIFICADA** |  |
| 9 | Aviso de dispositivo sin actividad o desconectado. | ⚪ **PLANIFICADA** | Se ve «hace X min», sin aviso. |
| 10 | Comprobaciones periódicas de estado. | ⚪ **PLANIFICADA** |  |
| 11 | Recordatorios de comprobación de bienestar. | ⚪ **PLANIFICADA** |  |
| 12 | Avisos preventivos a familiares. | ⚪ **PLANIFICADA** |  |

### C. Gestión familiar avanzada

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 13 | Varios dispositivos protegidos por familia. | 🟡 **IMPLEMENTADA** | Se pueden añadir varias personas protegidas. |
| 14 | Varios grupos de cuidadores. | ⚪ **PLANIFICADA** |  |
| 15 | Configuración avanzada de prioridades. | ⚪ **PLANIFICADA** |  |
| 16 | Reglas personalizadas de escalado. | ⚪ **PLANIFICADA** |  |
| 17 | Historial avanzado de incidencias. | ⚪ **PLANIFICADA** |  |
| 18 | Informes de actividad. | ⚪ **PLANIFICADA** |  |

### D. Notificaciones

| # | Funcionalidad | Estado | Nota |
| ---: | --- | --- | --- |
| 19 | Notificaciones push reales. | 🟢 **VALIDADA** | Firebase; ~1 s (9-dic). |
| 20 | Avisos persistentes de emergencia. | 🔵 **EN DESARROLLO** | Alarma a pantalla completa: falló en 0.2.0; arreglo en 0.2.1. |
| 21 | Notificaciones de cambios de estado. | ⚪ **PLANIFICADA** | Hoy los cambios se ven dentro de la app, sin aviso push. |
| 22 | Avisos configurables para cada cuidador. | ⚪ **PLANIFICADA** |  |

## Cómo mantenerlo

- Cuando Claude empiece algo, pasa a EN DESARROLLO; al publicarse, a IMPLEMENTADA; cuando JoaK lo pruebe en su móvil, a VALIDADA.
- Próximo: 0.2.1 (widget con estado + alarma a pantalla completa + diagnóstico) → 0.3.0 invitar familiares → guía de permisos por marca y pruebas en varias marcas.

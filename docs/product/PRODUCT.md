# CORA — Definición de producto

## 1. Visión
CORA es una plataforma de cuidado, protección y acompañamiento conectado. Ayuda a personas de confianza a mantenerse conectadas, conocer el estado de una persona protegida y responder coordinadamente ante una emergencia.

El nombre CORA es provisional. La marca debe estar centralizada en configuración y no acoplada a la lógica de negocio.

## 2. Primer producto
**CORA Familia** será el primer producto y el entorno de validación del concepto.

Primer piloto:
- Cuatro participantes.
- Una persona protegida principal.
- Un administrador familiar.
- Dos familiares.
- Todos con Android en el primer piloto.

No se deben inventar participantes adicionales ni asumir que el piloto equivale a un producto comercial validado.

## 3. Usuarios y roles iniciales
- **Administrador familiar:** gestiona miembros y permisos individuales del espacio, dentro de los límites del consentimiento de la persona protegida.
- **Familiar/cuidador autorizado:** consulta información y recibe alertas solo según permisos individuales concedidos.
- **Persona protegida:** utiliza la experiencia sencilla, recibe información clara sobre qué comparte y con quién, y puede consultar y controlar su consentimiento de ubicación.

La pertenencia al espacio familiar no concede acceso automático a la ubicación. El administrador no es propietario de la privacidad de la persona protegida. Los permisos y el consentimiento aprobados se especifican en `FAMILY_PERMISSIONS.md` (D-016). La autorización debe aplicarse en backend, no solo en interfaz.

## 4. Alcance estricto del MVP
Cinco pilares:

1. **Localización familiar:** última posición conocida, hora de captura, precisión y estado de frescura.
2. **SOS:** activación desde la app, registro persistente, transmisión y notificación a contactos autorizados.
3. **Desconexión básica:** detectar y comunicar que el dispositivo no comunica o que la ubicación está desactualizada.
4. **Gestión familiar:** miembros, invitaciones, dispositivos y permisos básicos individualizados.
5. **Estoy bien:** confirmación manual opcional y configurable.

## 5. Fuera de alcance del MVP
- Detección automática de caídas.
- Wearables, botones físicos e IoT.
- Residencias, empresas y grandes organizaciones.
- Inteligencia artificial.
- Informes y analítica avanzada.
- Marketplace.
- Suscripciones, cobros y facturación.
- Integraciones WhatsApp.
- Videollamadas o chat avanzado.
- Automatismos de emergencia no validados.

No añadir estas funciones por iniciativa propia. Registrar ideas futuras sin implementarlas.

## 6. Principios de experiencia
- Dos experiencias diferenciadas: sencilla para persona protegida y completa para familiares.
- Accesibilidad: botones grandes, contraste, lenguaje claro y flujos cortos.
- No inducir falsa seguridad.
- Mostrar claramente si una posición está actualizada o es antigua.
- Mostrar el estado real de una alerta, sin lenguaje ambiguo.
- Evitar que cancelar una falsa alarma borre el registro.

## 7. Comportamiento SOS
El SOS debe:
- Crear un evento local persistente al activarse.
- Intentar transmitirlo cuando haya conectividad.
- Mantener reintentos controlados.
- Mostrar estados inequívocos: local (guardado en el teléfono), pendiente, enviando (intento sin confirmar), recibido por servidor o fallido. La terminología técnica común (`LOCAL`, `PENDIENTE`, `ENVIANDO`, `RECIBIDO_SERVIDOR`, `FALLIDO`) y su correspondencia están en `docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md` §4 (C-011).
- Registrar cancelaciones y cambios de estado.
- Notificar a los contactos autorizados conforme al protocolo configurado.

Una confirmación del servidor no equivale a que una persona haya recibido, leído o atendido la alerta. La interfaz debe diferenciar esos hechos. Guardar el evento en una cola local tampoco garantiza que la familia reciba el aviso.

La caducidad y retención de los SOS pendientes en producción siguen pendientes de decisión (protocolo SOS). La regla de marcar como «antiguo» un SOS en estado pendiente durante más de 24 h, sin borrarlo, rige solo en el entorno de pruebas (A-17). «Antiguo» no significa entregado, recibido ni atendido.

La primera versión puede usar pulsación prolongada como mecanismo de activación, con duración configurable y alternativa accesible que se validará durante UX y pruebas.

## 8. Localización
Cada posición debe incluir, cuando estén disponibles:
- Coordenadas.
- Fecha/hora de captura.
- Precisión estimada.
- Fuente/método.
- Estado de permiso.
- Fecha/hora de recepción por servidor.

No mostrar una posición antigua como actual. La app y el backend deben distinguir:
- Actualizada recientemente.
- Desactualizada.
- Sin datos.
- Permiso denegado/restringido.
- Dispositivo sin conexión.

Los umbrales de frescura deben ser configurables y definidos con pruebas de uso y batería; no inventar una garantía universal.

## 9. Consentimiento y privacidad
La localización compartida requiere información clara, consentimiento y controles apropiados. La persona protegida debe poder consultar y controlar su consentimiento; la administración familiar no lo sustituye. Los permisos de consulta son individuales y revocables. Ver `FAMILY_PERMISSIONS.md`.

Las excepciones de emergencia deben definirse de forma explícita, transparente, legalmente revisada y técnicamente acotadas. La especificación actual no autoriza excepciones automáticas.

No usar datos reales de ubicación en desarrollo, demostraciones o servicios de IA. Excepción acotada para la prueba técnica Android (A-04): el teléfono de pruebas puede leer temporalmente la ubicación real para medir el comportamiento técnico, pero las coordenadas reales se descartan de inmediato y no se guardan, transmiten, exportan ni aparecen en logs, capturas, informes o evidencias. Solo se conservan metadatos técnicos de medición que no permiten reconstruir la ubicación de la persona (ver `docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md` §6).

## 10. Criterio de éxito del MVP
El MVP no se considera validado por tener pantallas o compilar. Debe superar pruebas reproducibles en dispositivos Android reales, incluyendo:
- Localización con pantalla apagada.
- Restricciones de batería y fabricante.
- Pérdida y recuperación de conectividad.
- SOS con conexión.
- SOS sin Internet y posterior sincronización.
- Permisos revocados y consentimiento retirado.
- Reinicio del dispositivo.
- Confirmación real de recepción en backend.
- Comprensión de estados por los participantes del piloto.

No se promete disponibilidad ni entrega garantizada.

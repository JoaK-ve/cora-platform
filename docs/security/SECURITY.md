# CORA — Seguridad, privacidad y protección de datos

## 1. Datos y riesgos
CORA puede tratar ubicaciones, patrones de movimiento, identidad, relaciones familiares y eventos de emergencia. Son datos de alto impacto personal. Minimización y protección reforzada desde el diseño.

No asumir que consentimiento familiar equivale automáticamente al consentimiento válido de la persona protegida. Los roles, capacidad, representación y bases jurídicas requieren análisis legal específico.

## 2. Principios
- Privacidad desde el diseño y por defecto.
- Minimización de datos.
- Finalidad específica.
- Acceso por necesidad.
- Transparencia y control por la persona protegida.
- Seguridad en tránsito y reposo.
- Retención limitada.
- Trazabilidad de accesos sensibles.
- Separación entre espacios.
- Evaluación de impacto cuando legalmente proceda.

## 3. Ubicación
- Solicitar solo permisos necesarios.
- Explicar qué se comparte, con quién y cuándo.
- Proporcionar controles comprensibles.
- Mostrar fecha/hora de captura y precisión.
- No inferir que una posición vieja es actual.
- Evitar coordenadas en logs, analítica, crash reports y herramientas de IA.
- Definir límites de retención y borrado.
- No habilitar seguimiento oculto ni eludir controles del sistema operativo.
- Prueba técnica Android (A-04): se permite leer temporalmente la ubicación real para medir, pero la latitud y la longitud reales se descartan de inmediato y no se guardan, transmiten, exportan ni aparecen en logs, capturas, informes o evidencias. Por medición solo se conservan tiempo relativo (monotónico), precisión redondeada, categoría de proveedor e indicador de GPS real o simulado; está prohibido guardar datos que permitan reconstruir la ubicación del participante o vincular las mediciones a una ubicación o persona. Ver `docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md` §6.
- Prueba técnica Android (A-05): solo el modo A, permiso «mientras se usa» con servicio en primer plano iniciado por el usuario. El modo B («Permitir todo el tiempo») no está autorizado y solo podrá evaluarse tras una decisión expresa del propietario.

## 4. SOS
- Persistencia local antes de intentar transmitir.
- Idempotencia en backend.
- Estados técnicos y humanos diferenciados.
- Registro de cancelaciones.
- Evitar falsos positivos por reintentos duplicados.
- No prometer que push, SMS o llamadas siempre llegan.
- No presentar la cola local como garantía de que la familia recibe el aviso: persistencia local, intento de envío, recepción por servidor y entrega a una persona son hechos distintos.
- Simulacros separados de emergencias reales.

## 5. Identidad y acceso
- Autenticación segura.
- Autorización en servidor.
- Row Level Security.
- Revocación de dispositivos/sesiones.
- MFA para administradores cuando proceda.
- Biometría del dispositivo solo como mecanismo local; no almacenar plantillas biométricas.
- No exponer claves privilegiadas en cliente. Con Supabase, el cliente solo puede llevar la clave publicable (`sb_publishable_…`, antes `anon`); la clave secreta (`sb_secret_…`, antes `service_role`) nunca se incluye en el cliente, en variables `EXPO_PUBLIC_` ni en builds de prueba.

## 6. Secretos
- `.env` excluido del repositorio.
- `.env.example` solo con nombres de variables y valores ficticios.
- Secret manager o variables protegidas para CI/CD.
- Rotación y revocación documentadas.
- Escaneo de secretos antes de integrar cambios.

## 7. Logs y observabilidad
No registrar:
- Coordenadas precisas. En la prueba técnica Android, ninguna coordenada real, ni siquiera aproximada (A-04).
- Tokens de autenticación.
- Claves API.
- Datos sanitarios.
- Contenido sensible de notificaciones.

Preferir identificadores técnicos, códigos de error y métricas agregadas.

## 8. Cumplimiento
El lanzamiento en España/UE exige revisar RGPD, LOPDGDD, bases jurídicas, transparencia, derechos, contratos con encargados, transferencias internacionales, retención y posible evaluación de impacto. La aplicabilidad concreta debe revisarse con asesoramiento jurídico especializado.

No declarar cumplimiento legal certificado por el mero hecho de aplicar controles técnicos.

## 9. Modelo de amenazas inicial
Amenazas a considerar:
- Familiar no autorizado accede a ubicación.
- Acceso cruzado entre familias.
- Cuenta o dispositivo robado.
- Token push filtrado.
- Ubicación falsificada o manipulada.
- Repetición de eventos SOS.
- Pérdida de conectividad.
- Abuso por seguimiento no consentido.
- Exposición accidental en logs o backups.
- Configuración incorrecta de RLS.

## 10. Criterios de bloqueo
No pasar a piloto con datos reales si:
- Existen accesos cruzados entre espacios.
- Las políticas RLS no están probadas.
- Se exponen secretos.
- No existe revocación de dispositivo/sesión.
- La app oculta estados de ubicación o SOS.
- No hay política de retención y borrado aprobada.

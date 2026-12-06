# CORA — Estrategia de pruebas

## Reglas
- No afirmar que una prueba se ha ejecutado si no se ha ejecutado.
- Registrar dispositivo, versión de Android, versión de app, condiciones y resultado.
- Usar datos ficticios.
- En la prueba técnica Android, la ubicación real solo puede leerse temporalmente para medir; las coordenadas reales no se guardan, transmiten ni exportan (A-04). Solo se conservan los metadatos técnicos permitidos en `ANDROID_TECHNICAL_TEST_PLAN.md` §6. El flujo funcional usa ubicaciones simuladas.
- Participantes de pruebas técnicas: solo adultos del equipo informados que hayan aceptado, con dispositivo propio o autorizado; nunca el teléfono de la persona protegida (A-14).
- No identificar a participantes por su nombre en informes ni evidencias; usar identificadores funcionales (C-014).
- Expresar fiabilidad y tiempos como resultados observados y objetivos medibles, no como garantías. Los plazos de sincronización que dependen de Android (WorkManager, Doze) se analizan con su contexto antes de declarar FAIL; la pérdida de eventos, los duplicados y las confirmaciones falsas siempre son FAIL.
- Separar pruebas técnicas, pruebas de UX y simulacros.
- Las pruebas críticas deben repetirse en dispositivos físicos.

## Niveles
### Unitarias
- Validación de ubicación.
- Frescura y cálculo de antigüedad.
- Máquina de estados SOS.
- Idempotencia.
- Permisos y reglas de negocio.
- Validación de entradas.

### Integración
- Autenticación.
- Membresías.
- RLS.
- Escritura/lectura de ubicaciones.
- Creación y sincronización SOS.
- Registro de notificaciones.
- Revocación de dispositivos.

### Dispositivo Android
- App en primer plano.
- App en background.
- Pantalla apagada.
- Ahorro de batería.
- Permisos revocados.
- Reinicio.
- Sin conectividad.
- Conectividad intermitente.
- Cambio de red.
- Batería baja.
- Diferentes fabricantes.

## Pruebas de seguridad
- Usuario A no puede leer datos del workspace B.
- Familiar sin permiso no puede consultar ubicación protegida.
- Token revocado no permite operar.
- Cliente no puede elevar rol.
- No se puede falsificar el `workspace_id` para acceder a otro espacio.
- Eventos repetidos no generan múltiples emergencias.
- Secretos ausentes del repositorio y artefactos.

## Simulacros SOS
Usar un modo claramente identificado como prueba. No contactar servicios de emergencia reales. Informar a participantes antes del simulacro. Verificar cada estado y registrar resultados.

## Informe mínimo
- ID de prueba.
- Objetivo.
- Precondiciones.
- Pasos.
- Resultado esperado.
- Resultado observado.
- Evidencia no sensible.
- Estado: PASS / FAIL / BLOCKED / NOT RUN.

Plan específico de la prueba técnica Android: `docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md`.
- Incidencias y responsable.

# CORA — Arquitectura técnica

## 1. Estado de esta arquitectura
Arquitectura inicial propuesta para el MVP. Debe validarse con una prueba técnica Android antes de consolidar decisiones de implementación de bajo nivel.

## 2. Stack previsto
- Mobile: React Native + TypeScript.
- Android primero.
- Kotlin para capacidades nativas que requieran integración directa con el sistema operativo.
- iOS futuro, con módulos Swift cuando proceda.
- Backend inicial: Supabase independiente y exclusivo de CORA.
- Datos: PostgreSQL.
- Geoespacial: PostGIS.
- Push: Firebase Cloud Messaging.
- Cloudflare: DNS, WAF/CDN y Workers auxiliares cuando exista una necesidad concreta.
- GitHub privado: repositorio y flujo de cambios.

No se debe crear una base de datos paralela en Firebase. PostgreSQL será la fuente de verdad.

## 3. Principios
- Modularidad pragmática, sin microservicios prematuros.
- API/capa de servicios para desacoplar la app de proveedores.
- Seguridad aplicada en servidor.
- Separación estricta de espacios familiares/organizativos.
- Eventos críticos persistentes y auditables.
- Observabilidad sin registrar información sensible innecesaria.
- La conectividad móvil y los sistemas operativos son falibles.

## 4. Componentes lógicos
### Aplicación móvil
Responsable de:
- UX y accesibilidad.
- Autenticación de usuario.
- Captura de ubicación conforme a permisos.
- Cola local persistente de eventos pendientes.
- Activación SOS.
- Visualización de estado de transmisión y frescura.
- Registro y envío de confirmaciones.

### Módulo Android nativo
Evaluar e implementar, cuando proceda:
- Fused Location Provider / APIs de ubicación Android.
- Foreground Service para tareas permitidas de larga duración.
- Notificación del Foreground Service, requerida por Android para iniciarlo. Su visibilidad no está garantizada: Android y el usuario pueden afectarla (notificaciones denegadas en Android 13+, notificación descartable en Android 14+). La interfaz debe mostrar el estado real del servicio, no deducirlo de que exista una notificación (C-013).
- Gestión de permisos y cambios de estado.
- Almacenamiento seguro local.
- Recepción de eventos de sistema y recuperación tras reinicio, respetando restricciones del SO. En la prueba técnica Android solo se usa el permiso «mientras se usa» (modo A, A-05; el modo B «Permitir todo el tiempo» no está autorizado): la captura no se reanuda sola tras ciertas muertes del proceso o un reinicio, y la app debe mostrarlo.

No asumir que React Native por sí solo resuelve la ubicación en background.

### Backend
Responsable de:
- Autenticación y autorización.
- Espacios familiares y membresías.
- Registro de ubicaciones.
- Registro y ciclo de vida SOS.
- Políticas y preferencias.
- Registro de auditoría.
- Despacho de notificaciones.
- Validación de pertenencia y permisos.

### Servicios externos
- Supabase como plataforma inicial de backend y PostgreSQL.
- FCM para push.
- Cloudflare solo para necesidades concretas de borde, DNS y protección.

## 5. Modelo de multi-tenancy
Aunque el piloto sea una familia, el modelo debe permitir múltiples espacios aislados.

Un usuario puede pertenecer a más de un espacio en el futuro. Los registros vinculados a un espacio deben tener `workspace_id` y políticas RLS que impidan el acceso cruzado.

No construir ahora capacidades empresariales ni un panel multi-organización; solo diseñar el aislamiento básico correcto.

## 6. Flujo de ubicación
1. El sistema operativo entrega una ubicación cuando los permisos y condiciones lo permiten.
2. La app valida y etiqueta la captura con hora y precisión.
3. La ubicación se guarda temporalmente en cola local si no hay conectividad.
4. Se transmite al backend cuando sea posible.
5. El backend valida identidad, dispositivo y pertenencia al espacio.
6. Se almacena y se expone a usuarios autorizados.
7. La interfaz presenta hora de captura, precisión y frescura.

La hora de recepción del servidor no sustituye a la hora de captura.

## 7. Flujo SOS
1. Usuario activa SOS.
2. La app crea inmediatamente un identificador de evento y lo persiste localmente.
3. La app intenta transmitir el evento.
4. Backend valida y persiste el evento de forma idempotente.
5. Backend confirma recepción técnica.
6. Backend inicia el despacho de notificaciones conforme al protocolo aprobado.
7. La app actualiza el estado usando confirmaciones reales.
8. Se registra la atención humana por separado.

No confundir:
- Evento creado localmente (`LOCAL`).
- Intento de envío sin confirmar (`ENVIANDO`).
- Evento recibido por servidor (`RECIBIDO_SERVIDOR`).
- Push aceptada por proveedor.
- Notificación mostrada en dispositivo.
- Alerta leída por persona.
- Emergencia atendida.

## 8. Conectividad
El sistema debe contemplar:
- Sin conexión.
- Conexión intermitente.
- Reintentos con backoff.
- Idempotencia para evitar duplicados.
- Caducidad y deduplicación de eventos cuando proceda. La política de caducidad en producción está pendiente; en la prueba técnica los SOS en `PENDIENTE` durante más de 24 h se marcan como «antiguos» y nunca se borran automáticamente (A-17).
- Sincronización posterior.

SMS no forma parte del primer flujo garantizado. Requiere evaluación legal, técnica, de coste y de plataforma. En iOS una app ordinaria no puede enviar SMS silenciosos; Android también impone permisos y restricciones. No prometer canales alternativos hasta probarlos.

## 9. Notificaciones
FCM es un canal de notificación, no una fuente de verdad ni confirmación de atención. El evento debe existir en backend antes de despachar notificaciones cuando la conectividad lo permita.

No depender exclusivamente de push para una promesa de emergencia. La fiabilidad extremo a extremo debe evaluarse y expresarse con honestidad, como resultados medidos y no como garantías. Una cola local persistente no garantiza que la familia reciba el aviso.

## 10. Entornos y recursos
Mantener separados:
- Desarrollo local.
- Pruebas/staging.
- Producción futura.

No crear recursos cloud ni servicios de pago sin aprobación explícita. Los proyectos, claves y datos de CORA deben ser independientes de WheelOS, CetrerOS, OídoChef y otros productos de JoaK Digital.

## 11. Estructura inicial recomendada
```text
cora-platform/
  apps/
    mobile/
  packages/
    shared/
    validation/
  backend/
    supabase/
      migrations/
      seed/
      functions/
  infrastructure/
    firebase/
    cloudflare/
  docs/
    product/
    architecture/
    security/
    decisions/
    testing/
    roadmap/
  .github/
    workflows/
  AGENTS.md
  README.md
  CONTRIBUTING.md
  SECURITY.md        # añadido en el cierre de la Fase 1 (C-003 / P-006): remite a docs/security/SECURITY.md
  .gitignore
```

La estructura puede ajustarse por razones técnicas justificadas, sin crear carpetas vacías innecesarias.

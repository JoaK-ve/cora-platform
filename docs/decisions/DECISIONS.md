# CORA — Registro de decisiones técnicas y de producto

Las decisiones siguientes son el punto de partida aprobado para la fundación. Si una decisión necesita cambiar, registrar propuesta, motivo, impacto, alternativas y aprobación del CTO/propietario.

| ID | Decisión | Estado | Motivo |
|---|---|---|---|
| D-001 | CORA es nombre provisional | Aprobada | Permite avanzar sin cerrar marca legal |
| D-002 | Producto inicial CORA Familia | Aprobada | Enfoque familiar para validar necesidad |
| D-003 | MVP con cinco pilares | Aprobada | Evitar sobrealcance |
| D-004 | Android primero | Aprobada | Validación rápida con piloto Android |
| D-005 | React Native + TypeScript | Provisional aprobada | Base multiplataforma |
| D-006 | Kotlin para capacidades Android críticas | Aprobada | Control de APIs y servicios nativos |
| D-007 | Supabase/PostgreSQL como fuente de verdad | Aprobada | Backend relacional y RLS |
| D-008 | PostGIS para datos geográficos | Aprobada | Consultas geoespaciales |
| D-009 | FCM para push | Aprobada | Canal de notificación |
| D-010 | Cloudflare como infraestructura auxiliar | Provisional aprobada | DNS, WAF/CDN y edge cuando haga falta |
| D-011 | Repositorio privado independiente | Aprobada | Separación de otros productos |
| D-012 | Avisos informativos a la familia (batería baja, móvil sin señales, alerta atendida/resuelta/cancelada) en una cola propia `family_notices`, separada del outbox del SOS (0.6.0, aprobado por el propietario el 16/12/2026) | Mezclarlos con el outbox del SOS | Nunca retrasan un SOS; `sent` = Firebase lo aceptó. Umbrales configurables en `private.settings` (20 %/30 %, 60 min) |
| D-013 | Vigilancia del servidor dentro de Supabase con pg_cron cada 5 min y push al administrador de la plataforma; el workflow de GitHub queda de respaldo | Solo `vigilancia.yml` cada 15 min | Revisión del 16/12: GitHub ejecutó el cron */15 solo 6 veces en 4,5 días. Si Supabase entero cae, la vigilancia interna no puede avisar: para eso queda el workflow |
| D-014 | La pantalla roja muestra la foto de la persona protegida guardada en el propio teléfono de Familia (no viaja en el push) y se quita sola cuando otro familiar atiende | Foto dentro del mensaje FCM (límite 4 KB) | La foto solo se ve tras cargarla la app al menos una vez |
| D-017 | Zonas seguras evaluadas en el servidor (trigger sobre cada posición nueva, solo la más reciente, margen = max(30 m, precisión), posiciones con precisión >250 m ignoradas, primera posición solo fija el estado); un fallo de zonas nunca impide guardar la posición | Geovallas nativas de Android (Geofencing API) | Depende de la frecuencia de posiciones (cada 5 min o al moverse): avisos con algunos minutos de retraso |
| D-018 | «¿Estás bien?» diario creado por pg_cron cada minuto con la hora local de la familia; recordatorio local en Protegido; sin respuesta en el plazo → aviso a la familia; «Necesito ayuda» avisa y abre la cuenta atrás del SOS | Notificación push programada desde el servidor | Si el teléfono está apagado la pregunta no llega y la familia recibe el aviso de «no contestó» |
| D-019 | Medicación (0.9.0): la alarma vive en el teléfono de la persona protegida (`AlarmManager.setAlarmClock`, se repone al reiniciar) y el servidor solo respalda y avisa a la familia a los 30 min | Solo avisos push; notificación normal | Suena a su hora sin conexión y con la app cerrada. No suena con el móvil apagado, tras «Forzar detención» ni, tras reiniciar, antes del primer desbloqueo. En Honor, por confirmar en teléfono real |
| D-020 | El nombre de la medicina se ve en la pantalla de la alarma aunque el móvil esté bloqueado (elegido por el propietario). CORA solo recuerda la pauta que copia la familia: no aconseja dosis | Ocultar el nombre hasta desbloquear | Una persona mayor necesita leer qué toca sin más pasos; el aviso a la familia no lleva el nombre |
| D-021 | Tratamientos (0.10.0): primer y último día en la propia pauta; el teléfono y el servidor los comprueban por separado, y terminar no cambia el interruptor ni borra nada. Varias medicinas a la misma hora son pautas independientes que se guardan juntas | Tarea que apaga la pauta al terminar; una pauta con varias medicinas dentro | Se apaga sola también sin conexión; cada medicina se puede cambiar, apagar o repetir por separado |
| D-012 | GitHub como fuente de verdad | Aprobada | Trazabilidad y colaboración |
| D-013 | Claude implementa; CTO dirige y revisa | Aprobada | Separación de responsabilidades |
| D-014 | No usar datos reales en desarrollo | Aprobada | Minimización de riesgo |
| D-015 | No desplegar ni contratar servicios sin aprobación | Aprobada | Control de costes y recursos |
| D-016 | Permisos familiares individualizados y consentimiento de la persona protegida | **Aprobada por el propietario (2026-12-05)** | La pertenencia a la familia no concede acceso a ubicación; el administrador gestiona accesos individuales, pero no sustituye el consentimiento ni controla la privacidad de la persona protegida |

## Decisiones pendientes de validación

- Versión exacta de React Native y estrategia de navegación. *(Para la prueba técnica Android: Expo development build (F-001), Expo SDK 58 (A-01) y sin biblioteca de navegación (A-02). La navegación del producto sigue pendiente.)*
- Librería/implementación de ubicación Android. *(Dirección aprobada en F-003: Fused Location Provider + Foreground Service; intervalos y detalles pendientes.)*
- Estrategia de cola local y almacenamiento seguro. *(Para la prueba técnica Android: cola nativa (F-004) con Room y Android Keystore (A-07). El detalle del cifrado y la estrategia del producto siguen pendientes.)*
- Umbrales de frescura de ubicación.
- Protocolo SOS y tiempos de reintento. *(A-17 solo fija una regla para el entorno de pruebas; no define producción.)*
- Propuesta de diseño, **pendiente de decisión**: cancelar un SOS mediante un evento nuevo, con identificador propio y estados independientes. No es comportamiento confirmado del MVP. Ver `ANDROID_TECHNICAL_TEST_PLAN.md` §4.2.
- Propuesta, **pendiente de aprobación**: aplicar una marca de antigüedad semejante a la de A-17 a eventos que permanezcan en `ENVIANDO` sin confirmación. A-17 solo cubre `PENDIENTE`.
- Necesidad de registrar, por sesión de prueba, la hora absoluta de inicio y el entorno (interior o exterior). Por captura no se registran (A-04).
- Permisos no relacionados con ubicación y detalle de capacidades por rol.
- Política de datos históricos tras revocación.
- Retención exacta de ubicaciones y eventos/auditoría.
- Proveedor de SMS/voz, si se incorpora posteriormente.
- Requisitos y arquitectura iOS.

No convertir una decisión pendiente en decisión definitiva por conveniencia del agente.

## Propuestas de la fundación (P-001 … P-009)

Añadidas por el ingeniero de implementación durante la Fase 1. Clasificadas en la revisión de cierre del 2026-12-04 a petición del propietario. El CTO puede revisar cualquiera; si cambia una clasificación, se registra en el historial de cambios de abajo. Ninguna modifica las decisiones D-001 … D-015.

| ID | Propuesta | Clasificación | Motivo |
|---|---|---|---|
| P-001 | Repositorio en la cuenta personal `JoaK-ve` | **Aceptada** | Elegida por el propietario el 2026-12-04: no existe organización de JoaK Digital en GitHub. Limitación: sin protección de rama en el plan actual (ver `PHASE_1_CLOSURE.md`). Transferible a una organización conservando el historial. |
| P-002 | Monorepo pnpm workspaces, Node 22 LTS | **Aceptada** para la fundación | Instalación reproducible con lockfile, verificada en CI y en un clon limpio. La compatibilidad de pnpm con React Native/Metro se revisará en F-001. |
| P-003 | TypeScript estricto, ESLint (typescript-eslint strict, `no-console`), Prettier, Vitest | **Aceptada** | Mínimo necesario para cumplir AGENTS.md (lint, typecheck, tests). Solo dependencias de desarrollo; `pnpm audit` sin vulnerabilidades. |
| P-004 | gitleaks en CI sobre todo el historial | **Aceptada** | Cumple SECURITY.md §6. Funcionando: «no leaks found» en el PR #1. Mejora pendiente: verificar el checksum del binario (ver limitaciones). |
| P-005 | Marca en `packages/shared/src/brand.ts` | **Aceptada** | Cumple D-001 sin dependencias ni infraestructura. |
| P-006 | `SECURITY.md` raíz que remite a `docs/security/SECURITY.md` | **Aceptada** | Lo pide el encargo y evita duplicar la política. Resuelve C-003. |
| P-007 | Prettier no formatea `*.md` | **Aceptada** | Conserva la documentación oficial tal como se entregó. |
| P-008 | Carpetas reservadas solo con README | **Aceptada** | ARCHITECTURE §11 pide no crear carpetas vacías innecesarias; inicializar la app o Supabase adelantaría decisiones pendientes (F-001, F-005). |
| P-009 | Ignorar en Git llaves de firma Android y ficheros de credenciales | **Aceptada** | Medida preventiva antes de que exista proyecto nativo; no cambia arquitectura. |

No se ha rechazado ninguna propuesta. Ninguna queda pendiente.

## Contradicciones (C-001 … C-004): resolución

| ID | Contradicción | Resolución | Estado |
|---|---|---|---|
| C-001 | El encargo llama «Fase 1» a la fundación y «Fase 2» a la prueba Android; `ROADMAP.md` las llama «Fase 0» y «Fase 1» | Se mantiene la numeración de `ROADMAP.md` como canónica. La tabla de equivalencias está en `ROADMAP.md`. | Resuelta |
| C-002 | `.env.example` usa `EXPO_PUBLIC_`, que presupone Expo, pero el uso de Expo está pendiente | Se mantiene `.env.example` sin cambios: los nombres son marcadores sin valores. Queda vinculado a F-001. | Resuelta (condicionada a F-001). *F-001 aprobada el 2026-12-05 (Expo); los nombres de las claves se revisan en C-012* |
| C-003 | El encargo pide `SECURITY.md` en la raíz; la estructura de `ARCHITECTURE.md` no lo incluía | `SECURITY.md` raíz breve y añadido al árbol de ARCHITECTURE §11. | Resuelta |
| C-004 | El orden de lectura de `AGENTS.md` omitía `DATABASE.md`, `TESTING.md` y `ROADMAP.md` | Añadido como punto 7 del orden de lectura. | Resuelta |

## Decisiones para la siguiente fase (F-001 … F-006)

**Aprobadas por el propietario el 2026-12-05.** Se conservan la decisión y su significado original; la columna «Dirección aprobada» resume lo aprobado. Aprobarlas **no** inicia la implementación ni aprueba por sí mismo las decisiones de detalle A-xx (ver la sección siguiente). La prueba técnica Android (Fase 1 del `ROADMAP.md`) sigue sin iniciarse y requiere autorización específica.

| ID | Decisión | Qué había que decidir | Recomendación del implementador (no vinculante) | Estado | Dirección aprobada |
|---|---|---|---|---|---|
| F-001 | React Native y Expo | Versión de RN; Expo con prebuild + dev client, o RN CLI; compatibilidad con pnpm workspaces | Expo prebuild + dev client o RN CLI; ambos dan acceso al proyecto Android nativo. Expo Go no sirve. | **Aprobada por el propietario (2026-12-05)** | Expo con development build (prebuild + dev client). Versión: Expo SDK 58 (A-01, CTO) |
| F-002 | Integración nativa Kotlin | Cómo se expone el módulo Kotlin a JS (Turbo Module / Expo Module), qué vive en nativo y qué en JS | Captura de ubicación, Foreground Service y cola SOS en nativo; JS para UI y orquestación. | **Aprobada por el propietario (2026-12-05)** | Lo crítico en Kotlin (ubicación, servicio, cola SOS, envío); JS para interfaz y orquestación. Expo Modules API estable (A-03, CTO) |
| F-003 | Ubicación en segundo plano | API, tipo de Foreground Service, intervalo/precisión, permisos y política de Google Play | Decidir intervalos a probar y revisar política de Play antes de escribir código. | **Aprobada por el propietario (2026-12-05)** | Fused Location Provider en un Foreground Service de tipo `location`. Permisos: solo modo A (A-05) |
| F-004 | Cola local persistente de SOS | Almacenamiento, cifrado, supervivencia a muerte del proceso/reinicio, reintentos e idempotencia | Cola nativa para sobrevivir aunque el sistema mate el proceso JS. | **Aprobada por el propietario (2026-12-05)** | Cola nativa persistente con idempotencia. Room y Android Keystore (A-07, CTO) |
| F-005 | Backend de pruebas | Supabase local o proyecto gratuito; endpoint idempotente; borrado al terminar | Supabase local evita enviar datos fuera del entorno de pruebas. Un proyecto cloud requiere aprobación (D-015). | **Aprobada por el propietario (2026-12-05)** | Supabase **exclusivamente local mediante Docker**. Sin backend gratuito remoto ni infraestructura cloud |
| F-006 | Criterios medibles de aceptación Android | Umbrales numéricos para AT-01…AT-12 | Fijar números antes de ejecutar las pruebas. | **Aprobada por el propietario (2026-12-05)** | Criterios medibles fijados antes de ejecutar. Los casos se numeran ahora PT-01…PT-16 (A-16). Los umbrales concretos siguen pendientes (A-15) |

## Decisiones de la prueba técnica Android (A-01 … A-18)

Propuestas en el informe técnico de la prueba Android (5 de diciembre de 2026). Solo figuran como aprobadas las que constan aprobadas expresamente: A-04, A-05, A-14 y A-17 por el propietario, y A-01, A-02, A-03, A-06, A-07, A-08, A-09, A-11, A-12, A-16 y A-18 por el CTO. Las demás siguen pendientes y no deben tratarse como aceptadas. Ninguna aprobación autoriza por sí misma iniciar la implementación.

| ID | Decisión | Estado | Contenido |
|---|---|---|---|
| A-01 | Versión de Expo | **Aprobada por el CTO** | Expo SDK 58. El plan B (SDK 57) mencionado en la propuesta no consta aprobado: requeriría decisión si hiciera falta |
| A-02 | Navegación | **Aprobada por el CTO** | No incorporar biblioteca de navegación en esta prueba de una sola pantalla |
| A-03 | Módulo nativo | **Aprobada por el CTO** | Expo Modules API estable para la integración nativa |
| A-04 | Ubicación sin coordenadas reales persistidas | **Aprobada por el propietario (2026-12-05)** | Lectura temporal del GPS real permitida para medir. Latitud y longitud reales no se guardan, transmiten, exportan ni aparecen en logs, capturas, informes o evidencias, y se descartan inmediatamente. Flujo funcional con ubicaciones simuladas. Metadatos limitados al mínimo necesario. Ver `ANDROID_TECHNICAL_TEST_PLAN.md` §6. Acota D-014 para la prueba: se mide el comportamiento técnico del GPS sin conservar la ubicación de la persona. Por medición solo se conservan tiempo relativo (monotónico), precisión redondeada, categoría de proveedor e indicador real/simulada; nunca coordenadas reales ni datos que permitan reconstruir la ubicación o vincularla a una persona |
| A-05 | Permisos de ubicación | **Aprobada por el propietario (2026-12-05)** | Modo A único: «mientras se usa» + servicio en primer plano iniciado por el usuario. No se pide «Permitir todo el tiempo». Modo B fuera de alcance; solo con nueva autorización expresa del propietario. El modo A no garantiza reanudar la captura tras ciertas muertes del proceso o reinicios |
| A-06 | Exención de batería | **Aprobada por el CTO** | Gestión manual de la exención de optimización de batería por el tester, registrada como variable de prueba, sin eludir las restricciones del sistema ni solicitarla por código |
| A-07 | Cola y cifrado | **Aprobada por el CTO** | Room y Android Keystore. El esquema concreto de cifrado (por ejemplo, cifrado por campo) se detallará en la implementación autorizada |
| A-08 | Endpoint de prueba | **Diseño aprobado por el CTO; revisión de seguridad pendiente** | Función SQL idempotente para el envío de SOS. **No** es una aprobación de seguridad: requiere revisión de seguridad (incluida la autenticación del dispositivo de prueba) antes de considerarla lista para implementación |
| A-09 | Ubicación del esquema de prueba | **Aprobada por el CTO** | Esquema separado `spike` para las pruebas, distinto del esquema real |
| A-10 | Transporte del backend local durante la prueba | **Aprobada por el propietario (2026-12-06), con límites estrictos** | Conexión física USB mediante ADB entre cada teléfono y el ordenador que ejecuta Supabase local en Docker. No exponer el backend a la LAN/Wi-Fi ni usar un endpoint remoto. Solo datos simulados y credenciales exclusivas de prueba, de alcance mínimo y revocables; nunca secretos privilegiados de Supabase en la app. Esta decisión sustituye la propuesta de HTTP abierto en la red local. La revisión de seguridad de A-08 (autenticación del dispositivo y autorización del endpoint) sigue pendiente antes de implementar el endpoint; esta aprobación no la sustituye. |
| A-11 | Compilación | **Aprobada por el CTO** | Compilación local, sin servicios cloud de compilación |
| A-12 | Node y TypeScript | **Aprobada por el CTO (Node)** | Node.js 22.13 o superior. El cambio en `package.json` sigue pendiente de una tarea autorizada (C-008). La versión de TypeScript de la app propuesta en el informe no consta aprobada |
| A-13 | Teléfonos físicos | **Confirmada por el propietario (2026-12-06)** | Dos dispositivos físicos HONOR Magic5 Lite 5G, modelo RMO-NX1, Android 13, MagicOS 7.1, compilación 7.1.0.340. Uno es el teléfono personal del propietario y el otro está dedicado a pruebas. Ambos son del mismo modelo y fabricante: permiten pruebas en dos unidades, pero no comparación entre fabricantes; esta limitación debe constar en los resultados. La asignación de participantes adultos informados y consentidos se confirma antes de ejecutar cada prueba. |
| A-14 | Participantes de la prueba | **Aprobada por el propietario (2026-12-05)** | Solo adultos del equipo informados que hayan aceptado, con dispositivo propio o autorizado. No se usa el teléfono de la persona protegida ni el de otros familiares del piloto señalados por el propietario hasta tener una experiencia de consentimiento validada y una autorización específica. Sin participantes adicionales por iniciativa propia |
| A-15 | Umbrales de aceptación | **Aprobada por el CTO (2026-12-06)** | Para la prueba técnica: ubicación con objetivo ≥90 % de muestras esperadas en primer plano y durante 60 min con pantalla apagada; SOS sin conexión: 100 % conservados localmente y ninguno desaparece sin confirmación; recuperación: objetivo de referencia 60 s con app visible, sin SLA ni garantía en segundo plano; duplicados: cero por `idempotency_key`; confirmación: cero eventos marcados `RECIBIDO_SERVIDOR` sin confirmación válida; privacidad: cero coordenadas reales persistidas, transmitidas o registradas; batería: medir durante 2 h con y sin servicio, sin umbral de consumo prefijado. Los tiempos son objetivos experimentales, no garantías. Ver `ANDROID_TECHNICAL_TEST_PLAN.md` §3.2. |
| A-16 | Numeración PT-xx frente a AT-xx | **Aprobada por el CTO** | Numeración PT-01…PT-16, con correspondencia AT-xx en el plan §3 |
| A-17 | SOS pendientes antiguos | **Aprobada por el propietario (2026-12-05)** | Solo en pruebas: un SOS en `PENDIENTE` durante más de 24 h se marca «antiguo»; nunca se elimina automáticamente; se conserva la información para investigar. No se aplica a `ENVIANDO`. «Antiguo» no significa entregado, recibido ni atendido. No define retención ni comportamiento en producción |
| A-18 | Registro documental de F-001…F-006 | **Aprobada por el CTO** | Registrar F-001…F-006 como aprobadas en la documentación (aplicado en C-005) |

## Contradicciones (C-005 … C-014): resolución documental

Detectadas en el informe técnico de la prueba Android. Las correcciones son solo documentales y quedan pendientes de revisión del CTO.

| ID | Contradicción | Resolución | Estado |
|---|---|---|---|
| C-005 | F-001…F-006 figuraban como pendientes pese a la aprobación del propietario | Registradas como aprobadas el 2026-12-05 sin cambiar su significado | Corregida |
| C-006 | El plan decía que las ubicaciones de la prueba eran «reales por naturaleza» y se guardaban | Plan alineado con A-04: lectura temporal autorizada; coordenadas reales nunca persistidas ni transmitidas | Corregida |
| C-007 | El plan prometía transmitir «sin pérdidas» y «nada se pierde» | Reformulado como objetivos medibles; se distinguen persistencia local, intento de envío, recepción por servidor y entrega a una persona | Corregida |
| C-008 | `engines` admite Node 22.12 y la documentación indica «Node 22» sin precisar; Expo SDK 58 exige 22.13+ | Documentado Node.js 22.13 o superior (A-12, aprobada por el CTO). `package.json` sin cambios | Documentada; cambio de configuración pendiente de una tarea autorizada |
| C-009 | `pnpm-workspace.yaml` no incluye `apps/*` | Documentado como prerrequisito antes de implementar. Archivo sin cambios | Documentada; cambio de configuración pendiente de autorización |
| C-010 | El plan admitía un backend «local o gratuito» | Alineado con F-005: Supabase solo local en Docker | Corregida |
| C-011 | Estados SOS distintos en PRODUCT, DATABASE y el plan | Terminología única `LOCAL`, `PENDIENTE`, `ENVIANDO`, `RECIBIDO_SERVIDOR`, `FALLIDO` y etiqueta `ANTIGUO` (solo pruebas y solo para `PENDIENTE`), con correspondencia en el plan §4. La cancelación queda como propuesta pendiente | Corregida |
| C-012 | Referencias a clave `anon`/`service_role` frente a las claves publicable y secreta actuales | Documentado que solo la clave publicable puede ir en el cliente y la secreta nunca. `.env.example` sin cambios | Documentada; `.env.example` pendiente |
| C-013 | «Notificación persistente» presentada como garantizada | Documentado que Android y el usuario pueden afectar a su visibilidad y que la interfaz debe mostrar el estado real del servicio | Corregida |
| C-014 | Nombres personales reales de participantes en `FAMILY_PERMISSIONS.md` | Sustituidos por identificadores funcionales, sin tabla de correspondencia | Corregida en los documentos actuales; el historial Git conserva el texto anterior |

## Decisiones del propietario: MVP en la nube (D-001 … D-007)

Tomadas por el propietario el 2026-12-09. Sustituyen las decisiones anteriores que contradicen.

| ID | Decisión | Sustituye | Notas |
|---|---|---|---|
| D-001 | Sin CTO externo. El propietario decide producto, costes y autorizaciones; Claude dirige y ejecuta lo técnico. Menos informes, más producto | Ciclo de aprobaciones CTO | Nada de pagos, fusiones en `main` ni borrados sin permiso del propietario |
| D-002 | Supabase Cloud (proyecto `oatankunuqsuvgibqvup`) es el backend de producción. El entorno local queda solo para desarrollo | A-10 (USB / `adb reverse`) | Despliegue con el workflow `Nube`; ver `docs/release/NUBE.md` |
| D-003 | Ubicación GPS real de la persona protegida, guardada en la nube | A-04 | `location_samples`: RLS por familia, escritura solo con `report_locations`, historial de 7 días. Por ahora la ven todos los administradores y cuidadores activos: falta un permiso por miembro (principio 8 del README) |
| D-004 | Seguimiento en segundo plano con servicio en primer plano y aviso fijo | A-05 | Android y el ahorro de batería del fabricante pueden pararlo: la app muestra el estado real |
| D-005 | Avisos push reales con Firebase Cloud Messaging | Proveedor simulado (I3/I6) | `provider_accepted` = FCM lo aceptó, no que se haya entregado ni visto. En local sigue el simulado (`push_mode = 1`) |
| D-006 | APK descargables desde un enlace público (Storage `descargas`), firmados con la clave debug de la plantilla | Instalación por USB | Solo para los teléfonos de la familia; publicar en tienda requiere una firma propia |
| D-007 | Correo del código OTP a través de SMTP propio (Gmail con contraseña de aplicación) | Correo de serie de Supabase | Los proyectos gratuitos nuevos no permiten cambiar la plantilla sin SMTP |
| D-008 | Vista satélite con Esri World Imagery (sin clave) para el MVP familiar no comercial | Google Maps, Mapbox | Antes de un lanzamiento comercial hace falta licencia o cuenta de desarrollador de Esri (u otro proveedor) |
| D-009 | Aviso push inmediato por trigger y confirmación de recepción desde CORA Familia | Solo pg_cron cada 10 s; considerar «aceptado por FCM» como entregado | El retraso real estaba entre FCM y el teléfono; la confirmación permite medirlo sin confundir enviado con recibido |
| D-010 | Widget SOS: un toque abre una cuenta atrás de 5 s con «Cancelar» (elegido por el propietario) | Doble toque sin abrir la app; envío directo con un toque | Fácil para una persona mayor, evita disparos por error y confirma en pantalla que el SOS salió |
| D-011 | SOS a pantalla completa en CORA Familia con un módulo nativo propio (Kotlin) y una pantalla roja que solo muestra el texto del aviso | Abrir la app completa sobre la pantalla de bloqueo; librerías de terceros | No expone el mapa ni datos sin desbloquear; si falla, queda el aviso push normal |

## Versiones (V-001)

| ID | Propuesta | Estado | Motivo |
|---|---|---|---|
| V-001 | SemVer con 0.1.0 como versión inicial, una sola versión para todo el repositorio y `versionCode` Android = MAJOR·10000 + MINOR·100 + PATCH. Política en `docs/release/VERSIONING.md`; cambios en `CHANGELOG.md` | Propuesta; pendiente CTO | Pedido del propietario (2026-12-09): llevar número de versión desde 0.1.0 |

## Historial de cambios de documentación oficial

| Fecha | Documento | Cambio | Motivo |
|---|---|---|---|
| 2026-12-04 | README.md | Añadidas «Desarrollo local» y nota de estado | Encargo Fase 1 |
| 2026-12-04 | AGENTS.md | Añadidas «Comandos del repositorio» y punto 7 del orden de lectura | Encargo Fase 1; C-004 |
| 2026-12-04 | ARCHITECTURE.md | `SECURITY.md` añadido al árbol §11 | C-003 |
| 2026-12-04 | DECISIONS.md | Secciones P, C, F e historial | Encargo Fase 1 y revisión de cierre |
| 2026-12-04 | ROADMAP.md | Estado de la Fase 0 y tabla de equivalencias | Cierre de la fundación; C-001 |
| 2026-12-04 | .gitignore | Llaves de firma y credenciales | P-009 |
| 2026-12-05 | README.md | Estado actualizado y enlace a permisos familiares | Cierre de fundación y D-016 |
| 2026-12-05 | ROADMAP.md | Fase 0 marcada cerrada; Fase 1 Android explícitamente no iniciada | Revisión CTO e integración PR #1 |
| 2026-12-05 | PHASE_1_CLOSURE.md | Registro de revisión CTO, integración y CI posterior al merge | Cierre verificable de fundación |
| 2026-12-05 | PRODUCT.md | Reglas de permisos y consentimiento enlazadas | D-016 |
| 2026-12-05 | FAMILY_PERMISSIONS.md | Nueva especificación funcional de permisos individuales, consentimiento y revocación | D-016 |

| 2026-12-05 | DECISIONS.md | F-001…F-006 aprobadas; secciones A-xx y C-005…C-014 | C-005; decisiones del propietario A-04, A-05, A-14 y A-17 |
| 2026-12-05 | ANDROID_TECHNICAL_TEST_PLAN.md | Alineado con A-04, A-05, A-14, A-17, F-005; estados SOS, notificación, claves y tiempos experimentales | C-006…C-013 |
| 2026-12-05 | FAMILY_PERMISSIONS.md | Nombres personales sustituidos por identificadores funcionales | C-014 |
| 2026-12-05 | PRODUCT.md, ARCHITECTURE.md, DATABASE.md, SECURITY.md, TESTING.md, ROADMAP.md, PHASE_1_CLOSURE.md, README.md, `apps/mobile/README.md` | Referencias cruzadas y terminología alineadas | C-007, C-008, C-011, C-012, C-013; A-04, A-05, A-14, A-17 |
| 2026-12-05 | DECISIONS.md, ANDROID_TECHNICAL_TEST_PLAN.md, AGENTS.md y documentos relacionados | Segunda corrección: A-01, A-02, A-03, A-06, A-07, A-08 (diseño), A-09, A-11, A-12, A-16 y A-18 aprobadas por el CTO; excepción A-04 en AGENTS.md; metadatos GPS permitidos y prohibidos; A-17 limitada a `PENDIENTE`; cancelación como propuesta pendiente; numeración PT-01…PT-16 | Revisión del CTO de la primera corrección |

Las decisiones D-001 … D-015 no han cambiado.
| 2026-12-09 | DECISIONS.md, AGENTS.md, README.md, docs/release/NUBE.md | Decisiones D-001…D-007 y guía de la nube | Giro del propietario al MVP en la nube |
| 2026-12-22 | DECISIONS.md, DATABASE.md | D-019 y D-020; tablas de medicación | Alertas de medicación 0.9.0 |
| 2026-12-23 | DECISIONS.md, DATABASE.md | D-021; fechas de tratamiento | Medicación 0.10.0 |

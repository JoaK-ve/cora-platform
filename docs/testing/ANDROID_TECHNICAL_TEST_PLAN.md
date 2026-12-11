# CORA — Plan de la prueba técnica Android

**Estado:** en ejecución desde la autorización del propietario del 2026-12-06 (rama `feat/android-technical-spike`). Fichas y resultados en `ANDROID_TEST_CASES.md`. Primera sesión física: `ANDROID_PHYSICAL_TEST_SESSION_2026-12-07.md`. Transmisión bloqueada por A-08. *(Estado anterior: «PROPUESTA pendiente de aprobación del CTO. No ejecutada. Implementación no autorizada».)*
**Fase:** siguiente fase tras la fundación ("Fase 1 — Prueba técnica Android" en `ROADMAP.md`).
**Decisiones de base:** F-001…F-006 aprobadas por el propietario el 2026-12-05. A-04, A-05, A-14 y
A-17 aprobadas por el propietario el 2026-12-05. A-01, A-02, A-03, A-06, A-07, A-08 (diseño, con
revisión de seguridad pendiente), A-09, A-11, A-12, A-16 y A-18 aprobadas por el CTO. A-10 fue
aprobada por el propietario el 2026-12-06 con transporte USB mediante ADB y límites estrictos.
A-15 fue aprobada por el CTO el 2026-12-06; los criterios están en §3.2. A-13 quedó confirmada por el propietario
el 2026-12-06: dos HONOR Magic5 Lite 5G idénticos; ver §5.

## 1. Objetivo

Medir en dispositivos Android **físicos** si la arquitectura aprobada (React Native con Expo SDK 58
en development build + módulo nativo Kotlin mediante Expo Modules API + Supabase local) puede:

- mantener la captura de ubicación en segundo plano, y con qué regularidad;
- conservar en el teléfono los eventos SOS de prueba creados sin conexión y transmitirlos al
  servidor de pruebas cuando vuelve la red, sin duplicados y sin confirmaciones falsas.

Los objetivos se expresan como métricas y resultados observados, no como garantías. La prueba
mide un comportamiento en unos teléfonos, versiones y fechas concretos; una actualización de
Android o del fabricante puede cambiarlo. El resultado es un informe con evidencia, no una app de
producto.

Un resultado en emulador no valida ninguna capacidad de background. Solo sirve para depurar.

### 1.1 Niveles de fiabilidad que la prueba distingue

| Nivel | Qué significa | ¿Lo mide la prueba? |
|---|---|---|
| Persistencia local | El evento quedó guardado en el almacenamiento del teléfono (transacción confirmada) | Sí |
| Intento de envío | La app inició una transmisión; el resultado aún es desconocido | Sí |
| Recepción confirmada por el servidor | El servidor de pruebas respondió con éxito devolviendo el mismo identificador | Sí |
| Entrega a una persona | Un familiar recibió, leyó o atendió el aviso | **No.** Fuera de alcance; nunca se marca |

La cola local mejora la probabilidad de que un SOS llegue cuando vuelve la conexión, pero **no
garantiza** que la familia reciba el aviso: un teléfono sin batería, sin cobertura durante horas,
con la app desinstalada o detenida a la fuerza puede impedirlo.

## 2. Alcance de la prueba (y nada más)

Una app de prueba mínima ("spike"), claramente marcada como prueba, con:

- Pantalla única de diagnóstico: estado de permisos, estado real del servicio, última captura
  (hora, precisión, fuente, sin coordenadas), cola local y estado de cada evento SOS.
- Módulo Kotlin: Fused Location Provider, Foreground Service de tipo `location` con su
  notificación (ver §2.2), cola local persistente.
- Una sola pantalla, sin biblioteca de navegación (A-02).
- Módulo nativo con Expo Modules API estable (A-03); cola en Room con clave en Android Keystore
  (A-07).
- Botón "SOS de prueba" que genera eventos marcados `test = true`.
- Backend de pruebas **exclusivamente local**: Supabase en el ordenador de desarrollo mediante
  Docker (F-005), en un esquema separado `spike` (A-09), con una función SQL idempotente que
  responde con confirmación de recepción (A-08). El diseño de A-08 está aprobado, pero **requiere
  revisión de seguridad** antes de considerarse listo para implementación. Sin datos reales.
  **No** se usa un proyecto gratuito remoto ni infraestructura cloud.
- Compilación local (A-11).

Fuera de alcance: pantallas de producto, autenticación real, gestión familiar, push FCM a
otros miembros, iOS, y el permiso «Permitir todo el tiempo» (modo B, ver §2.1).

### 2.1 Modo de permisos (A-05)

- **Modo A, único modo autorizado:** permiso de ubicación «mientras se usa la app» y servicio en
  primer plano iniciado por una acción explícita del usuario. Mientras el servicio está activo,
  Android lo trata como acceso en primer plano y la captura puede seguir con la app minimizada o
  la pantalla apagada.
- **No** se solicita `ACCESS_BACKGROUND_LOCATION` («Permitir todo el tiempo»).
- **Modo B**: permitiría estudiar el permiso de ubicación «Permitir todo el tiempo». **No está
  autorizado inicialmente** y queda fuera del alcance. Solo podrá evaluarse o implementarse
  después de una decisión expresa del propietario.
- **Limitación conocida del modo A:** no garantiza que la captura se reanude sola después de
  determinadas muertes del proceso, de una detención por el usuario o de un reinicio del
  teléfono. En esos casos la app debe mostrar que la captura está detenida y pedir al usuario que
  la reabra. Esta limitación se documenta como resultado, no se oculta ni se esquiva.

### 2.2 Notificación del servicio en primer plano (C-013)

- Android exige una notificación para iniciar un servicio en primer plano, pero su visibilidad
  **no está garantizada**: en Android 13+ el usuario puede denegar las notificaciones, y en
  Android 14+ puede descartar la notificación del servicio en muchos casos. El fabricante también
  puede alterar cómo se muestra.
- La existencia de una notificación no demuestra que el servicio siga capturando. La interfaz
  debe comunicar el **estado real** del servicio, consultado al módulo nativo, y la hora de la
  última captura.
- Para la prueba se exige tener las notificaciones concedidas y se registra lo que ocurre si el
  usuario descarta la notificación.

### 2.3 Prerrequisitos del repositorio antes de implementar (no ejecutados)

Estos cambios se harán en una tarea separada y autorizada; este documento solo los registra:

- **Node.js 22.13 o superior** (A-12, aprobada por el CTO; C-008), mínimo que exige Expo SDK 58.
  Hoy `package.json` declara `>=22.12.0 <23`; no se ha cambiado.
- **Workspace pnpm con `apps/*`** (C-009). Hoy `pnpm-workspace.yaml` solo incluye `packages/*`;
  no se ha cambiado.

## 3. Casos de prueba

Numeración PT-01…PT-16 aprobada por el CTO (A-16); la columna AT indica la correspondencia con la
numeración anterior de este plan. Los criterios operativos por caso se conservan como guía de
observación. Los umbrales de aceptación acordados para esta prueba se resumen en §3.2 (A-15).
Los tiempos de sincronización de §3.1 son objetivos experimentales, no garantías. Ningún caso se
ha ejecutado.

| ID | AT | Qué se valida | Criterio de PASS (propuesta; umbrales pendientes de A-15) |
|---|---|---|---|
| PT-01 | AT-01 | Permisos concedidos en modo A: notificaciones y ubicación «mientras se usa» | El estado mostrado coincide con Ajustes; no se solicita «Permitir todo el tiempo» |
| PT-02 | AT-01 | Permisos denegados: ubicación, notificaciones, solo aproximada | La captura no arranca o se marca «aproximada»; nunca se muestra una posición como actual sin permiso |
| PT-03 | AT-01 | Permisos revocados con la captura activa; ubicación del sistema apagada; paso de precisa a aproximada | Servicio parado o marcado; ninguna muestra registrada después de la revocación |
| PT-04 | AT-02 | Captura en primer plano | Capturas con tiempo relativo y precisión registradas, sin coordenadas persistidas |
| PT-05 | AT-03 | Background con app minimizada y servicio activo | Se registran las capturas reales frente a las esperadas según el intervalo configurado, y los huecos |
| PT-06 | AT-04, AT-05 | Pantalla apagada ≥ 60 min, dispositivo en reposo; servicio y su notificación | Se registran capturas reales frente a esperadas y huecos. La interfaz refleja el estado real del servicio; se registra qué ocurre al descartar la notificación o cerrar la app. La notificación no se trata como prueba de que el servicio esté activo |
| PT-07 | AT-07 | Restricciones de fabricante (Doze, optimización de batería, "apps en suspensión") | Comportamiento documentado por fabricante con la configuración por defecto y con la exención gestionada manualmente por el tester (A-06) |
| PT-08 | AT-06 | Consumo de batería | % de batería/hora medido en 2 h con pantalla apagada, con y sin el servicio |
| PT-09 | AT-08 | Pérdida de Internet (modo avión, Wi-Fi apagada, gateway parado) | 0 eventos perdidos de la cola local y 0 eventos marcados como recibidos sin confirmación del servidor |
| PT-10 | AT-08 | Recuperación y sincronización al volver la red | Se registran la latencia observada y los eventos que siguen pendientes (ver §3.1). Los plazos son objetivos de medición, no garantías |
| PT-11 | AT-09 | SOS creado sin Internet | Cada SOS queda guardado (`LOCAL`, luego `PENDIENTE`) con el mensaje «Guardado en el teléfono, pendiente»; nunca «enviado» |
| PT-12 | AT-10 | Ausencia de duplicados con reintentos forzados y doble envío | El backend guarda exactamente un evento por `idempotency_key` |
| PT-13 | AT-09 | Cierre forzado del proceso con SOS pendientes | El evento sigue en la cola tras cada caso. Se registra cuándo se transmite al recuperar red y qué casos exigen reabrir la app (por ejemplo, «Forzar detención»). Ver §3.1 |
| PT-14 | AT-12 | Reinicio del dispositivo | Eventos conservados; se documenta qué se reanuda solo y qué necesita intervención del usuario. En modo A se espera que la captura **no** se reanude sola: la app debe mostrarla como detenida, nunca como activa |
| PT-15 | AT-11 | Confirmación honesta del servidor | La app solo marca `RECIBIDO_SERVIDOR` tras una respuesta correcta del backend con el mismo id del evento; ningún texto sugiere entrega, lectura o atención humana |
| PT-16 | — (nuevo) | Privacidad | 0 coordenadas reales en logs, exportaciones, base de datos del teléfono y tablas del servidor (ver §6) |

Cada caso se registra con el formato de `TESTING.md` (ID, precondiciones, pasos, esperado,
observado, evidencia no sensible, PASS / FAIL / BLOCKED / NOT RUN).

### 3.1 Tiempos de sincronización (PT-10, PT-13, PT-14): objetivos de medición, no garantías

WorkManager y el sistema Android no garantizan que un trabajo se ejecute dentro de un plazo
fijo: Doze, App Standby, las cuotas de trabajos, las capas del fabricante y las condiciones del
dispositivo pueden retrasarlo. Por eso los plazos de la propuesta técnica para PT-10, PT-13 y
PT-14 (por ejemplo, 60 s con la app visible o el servicio activo, 15 min sin servicio y una
ventana de 24 h) son **objetivos de medición** para comparar dispositivos y configuraciones, no
garantías ni requisitos del sistema. Su aprobación como umbrales está pendiente (A-15). Esta
sección prevalece sobre los criterios temporales de esos casos en la propuesta técnica. No se
promete la entrega garantizada de ningún SOS.

Para cada escenario de recuperación (app visible, solo servicio activo, app cerrada sin servicio,
tras cierre forzado y tras reinicio) se registra:

- latencia observada por evento, desde la vuelta de la red hasta la recepción confirmada por el
  servidor, con su mediana, p95 y máximo;
- número de eventos que siguen pendientes al final de la ventana de observación y su antigüedad;
- causas externas observadas (Doze, ahorro de batería, restricción del fabricante, red
  inestable, detención por el usuario, backend no disponible);
- resultado del escenario con su explicación.

Superar un objetivo de tiempo **no** es un FAIL automático: el resultado se analiza con su
contexto y se informa como «PASS con limitaciones» o como FAIL según la causa.

### 3.2 Umbrales de aceptación aprobados (A-15)

Estos criterios se aplican a esta prueba técnica Android y no constituyen garantías del producto
ni compromisos de servicio:

| Área | Criterio aprobado |
|---|---|
| Ubicación | Objetivo de al menos el 90 % de las muestras esperadas en primer plano y durante 60 minutos con pantalla apagada. Registrar muestras recibidas y huecos. |
| SOS sin conexión | El 100 % de los eventos de prueba debe permanecer guardado localmente; ninguno puede desaparecer sin confirmación del servidor. |
| Recuperación de conexión | Objetivo de referencia de 60 segundos con la app visible. En segundo plano se mide y reporta la latencia observada, sin plazo garantizado. |
| Duplicados | Cero eventos duplicados por `idempotency_key` en el servidor. |
| Confirmación | Cero eventos marcados `RECIBIDO_SERVIDOR` sin confirmación válida del servidor para el mismo identificador. |
| Privacidad | Cero coordenadas reales almacenadas, transmitidas o registradas. |
| Batería | Medición durante 2 horas con y sin servicio; se informa el consumo observado, sin un umbral máximo prefijado. |

Los criterios de integridad son estrictos y cualquiera de estos casos es **FAIL**:

- un evento desaparece de la cola local sin haber sido confirmado por el servidor;
- el servidor guarda más de una fila para el mismo `idempotency_key`;
- la app marca un evento como `RECIBIDO_SERVIDOR` sin respuesta correcta del servidor con el
  mismo identificador;
- la app muestra como activa una captura que está detenida.

## 4. Estados que la app de prueba debe distinguir (C-011)

Estados de transmisión de un evento SOS de prueba:

| Estado | Significado | Correspondencia con otros documentos |
|---|---|---|
| `LOCAL` | Evento persistido en el dispositivo (transacción confirmada). Texto en pantalla: «Guardado en el teléfono» | PRODUCT §7 «local»; DATABASE `local`; propuesta técnica `CREADO_LOCAL` |
| `PENDIENTE` | Esperando envío o reintento | PRODUCT §7 «pendiente»; DATABASE `pending` |
| `ENVIANDO` | Hay un intento de transmisión en curso, todavía sin confirmación. Si se agota el tiempo o falla de forma reintentable, vuelve a `PENDIENTE` | Sustituye al antiguo «enviado», que era ambiguo |
| `RECIBIDO_SERVIDOR` | El servidor de pruebas confirmó la recepción del mismo identificador | PRODUCT §7 «confirmado por servidor»; DATABASE `received` |
| `FALLIDO` | Error que impide continuar el envío según las reglas documentadas (por ejemplo, una respuesta de validación 4xx). Visible y nunca borrado | PRODUCT §7 «fallido»; DATABASE `failed`; propuesta técnica `FALLIDO_PERMANENTE` |

Etiqueta adicional, solo en pruebas:

- `ANTIGUO`: marca de antigüedad para un evento que lleva más de 24 horas en `PENDIENTE`.
  **No es un estado de transmisión**: el evento conserva su estado y sigue intentando enviarse
  (A-17, ver §4.1). No se aplica a `ENVIANDO`.

Cancelar nunca borra el evento original (PRODUCT §6). La forma de registrar la cancelación está
pendiente de decisión (ver §4.2).

`RECIBIDO_SERVIDOR` **no** significa que un familiar haya recibido, leído o atendido el aviso. La
prueba no cubre notificación aceptada por proveedor, notificación mostrada, notificación leída ni
emergencia atendida; esos estados no existen en la app de prueba y no se marcarán en ningún caso.

### 4.1 SOS pendientes antiguos (A-17)

- Un SOS en estado `PENDIENTE` que supere las 24 horas se marca como «antiguo» **exclusivamente
  en el entorno de pruebas**.
- Un SOS en `ENVIANDO` **no** pasa automáticamente a «antiguo» por esta decisión. Aplicar una
  marca semejante a `ENVIANDO` es solo una **propuesta pendiente de aprobación**.
- La etiqueta «antiguo» **no** significa que el SOS haya sido entregado, recibido ni atendido.
- Nunca se elimina automáticamente por alcanzar esa antigüedad.
- Se conserva la información necesaria para investigar qué ocurrió: identificador, hora del
  dispositivo, tiempo monotónico, contador de arranques, número de intentos, último código de error
  y, si llega, hora de recepción en servidor.
- Esta regla **no** define la política de retención ni el comportamiento de los SOS en
  producción, que siguen pendientes (protocolo SOS).

### 4.2 Cancelación (propuesta pendiente de decisión)

La propuesta técnica plantea cancelar un SOS mediante un evento nuevo, con identificador propio y
estados independientes. Es una **propuesta de diseño pendiente de decisión**: no está aprobada,
no es comportamiento confirmado del MVP ni requisito cerrado. Lo único establecido es que cancelar
no borra el registro del evento (PRODUCT §6).

## 5. Dispositivos y participantes (A-14)

- La prueba se realiza **exclusivamente con adultos del equipo** que estén informados y hayan
  aceptado participar.
- Cada participante usa su propio dispositivo o uno cuyo uso haya autorizado.
- **No** se usa el teléfono de la persona protegida.
- **No** se usa el dispositivo de otros familiares del piloto señalados por el propietario hasta
  que exista una experiencia de consentimiento validada y una autorización específica.
- No se incorporan participantes adicionales por iniciativa propia.

La recomendación de usar al menos dos fabricantes distintos no se puede cumplir con los dispositivos disponibles y no bloquea esta prueba. A-13 quedó confirmada por el propietario el 2026-12-06:

| Unidad | Uso previsto | Modelo | Android | Capa | Compilación |
|---|---|---|---|---|---|
| 1 | Teléfono personal del propietario | HONOR Magic5 Lite 5G (RMO-NX1) | 13 | MagicOS 7.1 | 7.1.0.340 (C430E15R2P1) GPU Turbo |
| 2 | Teléfono dedicado a pruebas | HONOR Magic5 Lite 5G (RMO-NX1) | 13 | MagicOS 7.1 | 7.1.0.340 (C430E15R2P1) GPU Turbo |

Ambas unidades son del mismo modelo y fabricante. Esto permite probar en dos dispositivos físicos, pero **no** comparar fabricantes ni capas Android distintas. Los resultados se limitarán expresamente a esta configuración; validar otros fabricantes quedará como trabajo posterior y no bloquea el inicio de esta prueba. Antes de ejecutar cada caso se identificará al participante adulto informado y que haya aceptado usar el dispositivo. No se presupone que el propietario del teléfono sea automáticamente participante de todas las pruebas.

Registrar modelo, versión de Android, capa del fabricante y versión de la app, sin datos que identifiquen al participante.

## 6. Datos y privacidad: ubicación sin coordenadas persistidas (A-04)

La documentación distingue dos cosas:

- **Lectura temporal del GPS real: autorizada.** El teléfono de pruebas puede leer su ubicación
  real para medir el comportamiento técnico (cadencia, huecos, precisión, consumo). La prueba no
  finge que el sistema no use la ubicación real.
- **Almacenamiento o transmisión de coordenadas reales: prohibido.** La latitud y la longitud
  reales se descartan en memoria inmediatamente después de extraer los datos de medición. No se
  guardan en la base de datos del teléfono, no se transmiten al backend, no se exportan y no
  aparecen en logs, capturas de pantalla, informes ni evidencias.

Regla general: **se puede medir el comportamiento técnico del GPS sin conservar la ubicación de
la persona.**

**Permitido para las mediciones técnicas.** Por cada medición solo se conserva:

- tiempo relativo de la medición, preferiblemente monotónico (desde el inicio de la sesión),
  suficiente para medir cadencia y huecos;
- precisión estimada, redondeada;
- categoría de proveedor de ubicación;
- indicador de si la medición procede de GPS real o de una ubicación simulada.

**Prohibido:**

- guardar coordenadas reales;
- transmitir coordenadas reales;
- incluir coordenadas reales en logs, informes, exportaciones o capturas de pantalla;
- guardar datos que permitan reconstruir indirectamente la ubicación real del participante
  (por ejemplo, altitud, velocidad, rumbo, dirección postal, identificadores de redes Wi-Fi o de
  celdas);
- conservar identificadores o metadatos innecesarios que permitan vincular las mediciones a una
  ubicación o a una persona (por ejemplo, la hora absoluta de cada medición o el nombre del
  participante).

La combinación de hora exacta, precisión y proveedor puede revelar rutinas (por ejemplo, cuándo
una persona está en casa o en la calle). Por eso las exportaciones e informes usan tiempos
relativos y métricas agregadas (número de capturas, precisión mediana, huecos, batería). Si una
medición necesita contexto de sesión (por ejemplo, la hora absoluta de inicio de la sesión o el
entorno interior/exterior), su registro **queda pendiente de confirmación del CTO**; en ningún caso
se registra por medición.

**Flujo funcional con ubicaciones simuladas.** Para comprobar que una posición viaja bien con un
evento se usan ubicaciones simuladas (opción de desarrollador «app de ubicación simulada») con
coordenadas ficticias de un conjunto predefinido, que no correspondan a domicilios ni a lugares
frecuentados por los participantes. Solo esas coordenadas ficticias, marcadas como simuladas,
pueden guardarse o transmitirse. La búsqueda automática de coordenadas en logs, exportaciones y
bases de datos (objetivo: 0 coincidencias de coordenadas reales) excluye únicamente ese conjunto.

**Otras reglas:**

- Los SOS de prueba llevan solo «había posición: sí/no, precisión, antigüedad», salvo en el flujo
  con ubicaciones simuladas.
- Nada de la prueba se sube a GitHub, capturas compartidas ni servicios de IA con datos de
  ubicación.
- El backend local se borra al terminar.

## 7. Claves del backend local (C-012)

- En el cliente solo puede usarse la clave **publicable** de Supabase (`sb_publishable_…`, que
  sustituye a la antigua clave `anon`). Es pública por diseño: la protección real depende de RLS y
  de la función del servidor.
- La clave **secreta** (`sb_secret_…`, o la antigua `service_role`) **nunca** se incluye en el
  cliente, ni en variables `EXPO_PUBLIC_`, ni en builds de depuración, ni en el repositorio.
- `.env.example` conserva todavía los nombres antiguos (`EXPO_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`). No se modifica en esta fase documental; su actualización queda
  vinculada a la implementación autorizada.

## 8. Decisiones aprobadas y pendientes antes de empezar

Aprobadas por el propietario: F-001…F-006 (dirección técnica), A-04, A-05, A-14 y A-17.

Aprobadas por el CTO: Expo SDK 58 (A-01); sin biblioteca de navegación (A-02); Expo Modules API
estable (A-03); exención de batería gestionada manualmente (A-06); Room y Android Keystore (A-07);
función SQL idempotente (A-08, **diseño aprobado; revisión de seguridad pendiente**); esquema
`spike` (A-09); compilación local (A-11); Node.js 22.13 o superior (A-12); numeración PT-01…PT-16
(A-16); registro de F-001…F-006 como aprobadas (A-18).

Resuelto y confirmado:

1. **A-10 aprobada con límites:** conexión USB mediante ADB al ordenador que ejecuta Supabase local en Docker; sin exponer el backend a la LAN/Wi-Fi ni usar endpoints remotos. Solo datos simulados y credenciales exclusivas de prueba, de alcance mínimo y revocables. No incluir claves privilegiadas de Supabase en la app.
2. **A-13 confirmada:** dos HONOR Magic5 Lite 5G idénticos; la falta de diversidad de fabricantes queda como limitación documentada.
3. **A-15 resuelta:** umbrales de aceptación aprobados y registrados en §3.2.

Pendiente antes de implementar el endpoint:

1. Revisión de seguridad de la función SQL idempotente (A-08), incluida autenticación del dispositivo y autorización del endpoint. A-10 no sustituye esta revisión.

Pendiente para el inicio ordenado de la prueba técnica:

1. Cambios de configuración del repositorio: Node en `package.json` y `apps/*` en el workspace (§2.3).
2. Decisiones de producto no necesarias para esta prueba: cancelación mediante un evento nuevo (§4.2) y marca de antigüedad para `ENVIANDO` (§4.1).
3. Confirmar si se necesita contexto de sesión adicional en las mediciones GPS (§6); no bloqueará la prueba si se mantienen únicamente los metadatos ya autorizados.

Ninguna aprobación autoriza por sí misma iniciar la implementación.

## 9. Entregable

Informe técnico con dispositivos, versiones, resultados por caso, latencias observadas,
consumo observado, limitaciones encontradas y propuestas de decisión para `DECISIONS.md`.

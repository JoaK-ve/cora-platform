# CORA Familia — Permisos y consentimiento familiar

**Estado:** decisión funcional aprobada por el propietario el 2026-12-05.  
**Alcance:** definición del MVP; no implica que la autorización esté implementada.

## 1. Principio rector

La familia administra el espacio y sus accesos, pero administrar la familia **no convierte al administrador en propietario de la privacidad de la persona protegida**.

La ubicación es información sensible. Solo puede consultarla una persona con acceso individual autorizado y mientras se mantenga el consentimiento aplicable de la persona protegida.

## 2. Participantes del primer piloto

El piloto contempla cuatro participantes Android:
- Una persona protegida.
- Un administrador familiar.
- Dos familiares.

No se presupone ningún participante adicional.

La documentación técnica identifica a los participantes solo por su función («Administrador familiar», «Familiar A», «Familiar B», «Persona protegida»). No se incluyen nombres personales reales en el repositorio (C-014).

El piloto familiar es distinto de la prueba técnica Android. En esa prueba no se usa el teléfono de la persona protegida ni el de otros familiares del piloto ajenos al equipo de prueba (A-14 en `docs/decisions/DECISIONS.md`).

## 3. Roles y responsabilidades

| Rol | Responsabilidad |
|---|---|
| Administrador familiar | Gestiona miembros, invitaciones y permisos individuales del espacio. |
| Familiar/cuidador autorizado | Consulta únicamente la información y las funciones que se le hayan concedido. |
| Persona protegida | Recibe información clara sobre qué comparte y con quién; puede consultar y controlar su consentimiento de ubicación. |

El administrador no puede conceder por sí solo consentimiento en nombre de la persona protegida ni anular su decisión de dejar de compartir ubicación.

## 4. Acceso individual

- El administrador puede autorizar o retirar el acceso de cada familiar de forma individual.
- Familiar A y Familiar B son participantes previstos del piloto, pero ninguno obtiene acceso automáticamente por pertenecer a la familia.
- Cada familiar debe tener su propia identidad y autorización; no se comparten cuentas.
- La autorización debe especificar qué información y capacidades permite consultar.
- Ser miembro del espacio no equivale a tener permiso para consultar ubicaciones.

## 5. Consentimiento de la persona protegida

Antes de compartir ubicación, la persona protegida debe recibir una explicación comprensible de:
- Qué dato se comparte.
- Quién puede consultarlo.
- Para qué se utiliza.
- Cómo puede revisar y retirar el consentimiento.

La experiencia debe permitirle consultar el estado del consentimiento y las personas autorizadas. Los controles deben ser accesibles y adecuados a la experiencia sencilla de CORA Protegida.

Retirar el consentimiento de ubicación debe detener la generación y compartición ordinaria de nuevas ubicaciones. No debe borrar silenciosamente los registros que deban conservarse por seguridad, auditoría o requisitos legales; la retención exacta queda pendiente de definición.

Cualquier tratamiento excepcional en una emergencia debe diseñarse por separado, con alcance explícito, transparencia y revisión legal. Este documento **no autoriza** excepciones ni acceso de emergencia que el MVP aún no haya definido.

## 6. Revocación y cambios

- El administrador puede retirar el permiso de un familiar.
- Al retirar el permiso, ese familiar deja de poder consultar nuevas ubicaciones y demás datos protegidos por ese permiso.
- La revocación debe aplicarse en backend, no solo ocultando pantallas.
- Deben invalidarse sesiones, tokens o cachés que pudieran mantener acceso indebido, según el diseño técnico.
- La persona protegida puede retirar su consentimiento de ubicación independientemente de la gestión de miembros.
- Un cambio de permiso no debe alterar retroactivamente la autoría de eventos o auditorías.

La política de acceso a datos históricos después de una revocación **sigue pendiente de decisión**. Este documento no fija todavía si el acceso histórico se conserva, se retira o se limita; esa regla deberá aprobarse expresamente antes de implementar esta parte.

## 7. Registro de auditoría

Debe registrarse, como mínimo:
- Quién realizó el cambio.
- A qué miembro afecta.
- Tipo de permiso modificado.
- Acción (conceder, modificar, retirar o cambio de consentimiento).
- Fecha y hora.
- Resultado de la operación.

No incluir coordenadas ni contenido sensible innecesario en los registros de auditoría. El periodo de retención y los mecanismos de consulta/exportación quedan pendientes de decisión.

## 8. Reglas de autorización técnica

Estas reglas son requisitos para una futura implementación:
1. Denegar por defecto.
2. Comprobar identidad, pertenencia al espacio, permiso individual y consentimiento vigente en el servidor.
3. Aplicar aislamiento entre espacios y políticas RLS cuando corresponda.
4. No confiar en controles de interfaz como frontera de seguridad.
5. Evitar que identificadores manipulados permitan consultar datos de otra persona.
6. Propagar revocaciones a todas las vías de lectura y entrega de datos.
7. No registrar coordenadas en logs técnicos ni enviarlas a modelos de IA.
8. Probar concesión, denegación, revocación, sesiones existentes y aislamiento entre familias.

La arquitectura concreta, el esquema de base de datos y las políticas RLS deberán revisarse antes de implementarse. Este documento fija el comportamiento de producto, no una solución técnica cerrada.

## 9. Casos mínimos de aceptación funcional

| Caso | Resultado esperado |
|---|---|
| Familiar no autorizado intenta consultar ubicación | Acceso denegado en servidor. |
| Administrador autoriza a un familiar | Ese familiar obtiene solo los permisos concedidos. |
| Otro familiar sigue sin autorización | No obtiene acceso por pertenecer al mismo espacio. |
| Persona protegida retira consentimiento | Se detiene la compartición ordinaria de nuevas ubicaciones. |
| Administrador revoca acceso | El familiar revocado no puede consultar nuevas ubicaciones, incluso con una sesión previa. |
| Se modifica un permiso | Queda registro de auditoría sin coordenadas. |
| Usuario de otro espacio intenta acceder | Acceso denegado. |
| Se pierde conexión | La interfaz no presenta permisos o estados no confirmados como si el servidor los hubiera aplicado. |

## 10. Pendiente antes de implementar

- Definir con precisión los permisos no relacionados con ubicación.
- Aprobar la política de datos históricos tras revocación.
- Definir retención de ubicaciones y auditoría.
- Diseñar y validar la experiencia de consentimiento con la persona protegida.
- Revisar implicaciones RGPD/LOPDGDD y las bases jurídicas aplicables antes de un piloto real.
- Traducir estas reglas a modelo de datos, API y RLS con pruebas negativas.

No iniciar implementación de autorización ni crear backend como parte de esta especificación.

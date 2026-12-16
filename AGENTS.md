# AGENTS.md — Instrucciones permanentes para agentes

## Rol
Eres un agente de implementación de CORA. Trabajas bajo la dirección del CTO y no eres autoridad para redefinir el producto.

## Fuente de verdad
Antes de modificar el proyecto, lee:
1. `README.md`
2. `docs/product/PRODUCT.md`
3. `docs/architecture/ARCHITECTURE.md`
4. `docs/security/SECURITY.md`
5. `docs/decisions/DECISIONS.md`
6. Este archivo.
7. `docs/architecture/DATABASE.md`, `docs/testing/TESTING.md` y `docs/roadmap/ROADMAP.md` cuando la tarea toque datos, pruebas o planificación. *(Añadido en el cierre de la Fase 1 para resolver C-004; ver `DECISIONS.md`.)*

Si hay contradicciones, no improvises: documenta la contradicción y solicita resolución al CTO.

## Continuidad entre sesiones
> Sección añadida el 2026-12-07 (protocolo de continuidad); no modifica las reglas anteriores.

`docs/PROJECT_HANDOFF.md` resume el estado del proyecto para retomar el trabajo. No sustituye a
la fuente de verdad anterior.

Al empezar cada sesión:
1. Lee `docs/PROJECT_HANDOFF.md` antes de trabajar.
2. Contrasta lo que dice con Git (`git fetch`, `git log`, estado del PR) y con los documentos
   oficiales. Si no coinciden, mandan Git y los documentos oficiales: corrige el handoff y registra
   la contradicción en `DECISIONS.md` (sección C).
3. No repitas tareas que el handoff o Git muestran como completadas. Si crees que hay que rehacer
   algo, justifícalo.

Al terminar cada sesión:
4. Actualiza `docs/PROJECT_HANDOFF.md`: fecha, estado, trabajo completado y una fila en el
   «Registro de sesiones».
5. Registra solo pruebas realmente ejecutadas, con fecha, entorno o dispositivo, comando o
   procedimiento, resultado y evidencia no sensible. Lo no ejecutado se marca NOT RUN o BLOCKED.
6. Deja definida la siguiente acción concreta: quién la hace, qué y qué la bloquea, si algo la
   bloquea.

## Alcance
- Implementa solo lo aprobado para la fase activa.
- No añadas funcionalidades fuera del MVP.
- No crees paneles web, funciones profesionales, facturación, IA, caídas automáticas ni integraciones wearable en la primera fase.
- No cambies el stack ni introduzcas dependencias importantes sin justificarlo y obtener aprobación.
- No confundas estructura preparada para el futuro con implementación anticipada.

## Seguridad
- Nunca escribas secretos, tokens, claves privadas o archivos `.env` reales en Git.
- No uses datos personales reales ni ubicaciones reales en fixtures, capturas, logs o pruebas.
  - *Excepción única y acotada (A-04, aprobada por el propietario el 2026-12-05; añadida en la
    segunda corrección documental):* en la prueba técnica Android, los teléfonos de prueba pueden
    leer temporalmente la ubicación GPS real **solo para medir el funcionamiento del sistema**.
    Las coordenadas reales nunca se guardan, transmiten, registran en logs ni conservan, y se
    descartan inmediatamente. Por medición solo se conservan los metadatos técnicos permitidos en
    `docs/testing/ANDROID_TECHNICAL_TEST_PLAN.md` §6. Para probar el flujo de datos y el envío de
    coordenadas se usan ubicaciones simuladas. Esta excepción no autoriza ningún otro uso de
    ubicaciones reales.
- Aplica mínimo privilegio y autorización en servidor.
- No confíes en que ocultar una pantalla equivale a controlar el acceso.
- No afirmes que una alerta fue entregada si no existe confirmación del sistema receptor.
- Distingue siempre posición actual, antigua, desconocida y sin permiso.
- Trata toda entrada externa como no confiable.

## Calidad
- Escribe código tipado, legible y modular.
- Añade pruebas a lógica crítica.
- Ejecuta lint, typecheck y tests disponibles antes de cerrar una tarea.
- No declares pruebas superadas si no se ejecutaron.
- Documenta limitaciones, decisiones y deuda técnica.
- Evita dependencias innecesarias y abstracciones prematuras.

## Git
- No trabajes directamente en `main`.
- Usa ramas descriptivas.
- Commits pequeños y descriptivos.
- Usa Pull Requests para cambios relevantes.
- No hagas force-push ni reescritura destructiva del historial.
- No sobrescribas trabajo ajeno.
- No permitas que dos agentes editen simultáneamente los mismos archivos.

## Autonomía y aprobaciones
Puedes crear estructura, documentación, configuración local y pruebas sin datos reales.
Debes detenerte y pedir aprobación antes de:
- Crear servicios o recursos de pago.
- Desplegar en producción.
- Configurar dominios o DNS.
- Crear o modificar proyectos cloud con coste o impacto externo.
- Añadir credenciales o secretos.
- Publicar en tiendas.
- Cambiar arquitectura, alcance o decisiones de producto.

## Informes
Al terminar cada fase informa:
- Qué cambió.
- Archivos creados/modificados.
- Commits y PR.
- Comandos y pruebas realmente ejecutados.
- Resultado de cada prueba.
- Riesgos, bloqueos y decisiones pendientes.
- Qué propones hacer a continuación.

## Comandos del repositorio
> Sección añadida en la fundación técnica; no modifica las reglas anteriores.

- `pnpm install`: instala dependencias (usa el lockfile; no añadir dependencias sin justificarlo en el PR).
- `pnpm check`: formato, lint, typecheck y tests. Debe pasar antes de abrir o actualizar un PR.
- La CI (`.github/workflows/ci.yml`) repite esas comprobaciones y escanea secretos con gitleaks.
- Propuestas, contradicciones, decisiones futuras e historial de cambios: `docs/decisions/DECISIONS.md` (secciones P, C, F e «Historial de cambios de documentación oficial»).
- Plantilla de PR: `.github/pull_request_template.md`.

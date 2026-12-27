# CLAUDE.md — Instrucciones para Claude Code en CORA

Las reglas generales están en `AGENTS.md`, que es obligatorio y no se repite aquí. Este archivo
solo añade los pasos de inicio y cierre de sesión y las particularidades del entorno de Claude
Code. Trabaja en español.

## Al iniciar la sesión

1. Lee `AGENTS.md` y `docs/PROJECT_HANDOFF.md`.
2. Comprueba el estado real antes de actuar:
   ```bash
   git fetch origin
   git status -sb
   git log --oneline -10
   ```
   Revisa también el PR indicado en el handoff (estado, CI, comentarios nuevos). Con el CLI de
   GitHub, usa `gh api repos/JoaK-ve/cora-platform/pulls/<n>`.
3. Compara con el handoff (rama, último commit, pruebas, bloqueos). Si no coinciden, aplica
   `AGENTS.md` («Continuidad entre sesiones»).
4. Confirma que el encargo actual está autorizado para la fase activa y que no choca con un
   bloqueo del handoff (por ejemplo, A-08). Si choca, detente y pregunta.

## Particularidades del entorno

- El entorno cloud de Claude **no puede compilar Android** (descargas de `dl.google.com`
  bloqueadas). La compilación nativa se hace en el portátil Windows del propietario (A-11),
  mediante una sesión en su equipo o con los comandos de `docs/PROJECT_HANDOFF.md` §11.
- En Windows: `node-linker=hoisted` (ya en `.npmrc`), Node 22 delante en el PATH y `.\gradlew.bat`.
  Room usa KSP; no reintroducir kapt (causa en `apps/mobile/README.md`, «Room y KSP»).
- En el entorno cloud sí se puede ejecutar `pnpm check` y los tests Kotlin de `jvm-tests`.
- Nunca afirmes que se ejecutó una prueba en teléfono o en el portátil si no tienes el resultado
  real de esa ejecución.

## Al cerrar la sesión

1. Ejecuta `pnpm check` (y los tests Kotlin si tocaste el módulo nativo). Anota el resultado real.
2. Actualiza `docs/PROJECT_HANDOFF.md`: fecha, §3 Git, pruebas, bloqueos, trabajo completado,
   próxima tarea y una fila en «Registro de sesiones».
3. Commit en la rama de trabajo (nunca en `main`) y push. No fusiones PR sin autorización
   expresa del propietario.
4. Entrega el informe que pide `AGENTS.md` («Informes») y detente si el encargo pide esperar la
   revisión del CTO.

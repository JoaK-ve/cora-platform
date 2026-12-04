# Contribuir a CORA

## Flujo
1. Leer `AGENTS.md` y documentación relevante.
2. Crear rama desde `main`.
3. Realizar un cambio pequeño y enfocado.
4. Ejecutar lint, typecheck, tests y comprobaciones aplicables.
5. Actualizar documentación cuando cambie comportamiento o arquitectura.
6. Abrir Pull Request con contexto, pruebas y riesgos.
7. Esperar revisión antes de integrar cambios relevantes.

## Convención de ramas
- `docs/...`
- `chore/...`
- `feat/...`
- `fix/...`
- `test/...`

## Convención de commits
Usar mensajes claros, por ejemplo:
- `docs: add initial product brief`
- `chore: configure mobile workspace`
- `test: add SOS state machine tests`

## Pull Requests
Incluir:
- Objetivo.
- Alcance.
- Archivos afectados.
- Pruebas ejecutadas y resultados reales.
- Riesgos y limitaciones.
- Capturas solo con datos ficticios.

No integrar cambios que introduzcan secretos, datos reales o acceso cruzado entre workspaces.

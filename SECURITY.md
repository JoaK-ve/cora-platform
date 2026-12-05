# Política de seguridad

La política completa de seguridad, privacidad y protección de datos de CORA está en
[`docs/security/SECURITY.md`](docs/security/SECURITY.md).

## Notificar una vulnerabilidad

Repositorio privado. Si detectas una vulnerabilidad, un secreto expuesto o datos reales en el
repositorio, **no abras un issue ni un PR público con el detalle**: comunícalo directamente al
propietario del proyecto (JoaK Digital) y, si es un secreto, considéralo comprometido y rótalo.

## Reglas mínimas

- Nunca versionar `.env`, claves privadas, tokens ni ficheros de credenciales.
- Nunca usar ubicaciones ni datos personales reales en pruebas, capturas o logs.
- Todo PR pasa el escaneo de secretos de la CI.

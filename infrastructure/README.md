# infrastructure

Reservado para configuración versionada de servicios auxiliares:

- `firebase/`: configuración de Firebase Cloud Messaging (solo push; D-009). Firebase no
  será base de datos de CORA.
- `cloudflare/`: DNS, WAF/CDN o Workers, solo cuando exista una necesidad concreta (D-010).

**Estado:** vacío. No se ha creado ningún proyecto Firebase ni Cloudflare. Crear cualquiera
requiere aprobación previa (D-015). Los ficheros de credenciales (`google-services.json`,
claves de servicio, tokens) nunca se versionan.

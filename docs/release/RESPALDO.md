# Respaldo, retención y vigilancia del backend

Decisiones DP-04, DP-07 y DP-09, aprobadas por JoaK el 11/12/2026.

## Respaldo nocturno cifrado (DP-09)

- Workflow `.github/workflows/respaldo.yml`, cada noche a las 03:40 (Madrid, invierno).
- Vuelca la base de datos de Supabase Cloud (roles, esquema y datos) con `supabase db dump`.
- Lo cifra con AES-256 (`openssl enc -aes-256-cbc -pbkdf2 -iter 600000`) usando la frase del secreto
  `BACKUP_PASSPHRASE` y lo guarda 30 días como artefacto de Actions.
- El repositorio es público, así que cualquiera puede bajar el artefacto, pero sin la frase solo
  verá datos cifrados.
- **La frase la elige y la guarda JoaK** en su gestor de contraseñas. La pone él mismo en GitHub →
  Settings → Secrets and variables → Actions → New repository secret → `BACKUP_PASSPHRASE`
  (16 caracteres o más). Nunca se escribe en el chat ni en el repositorio. Sin el secreto, el job
  falla y avisa. Si se pierde la frase, los respaldos ya hechos no se pueden abrir.

### Restaurar

1. Actions → «Respaldo nocturno cifrado» → elegir la ejecución → descargar el artefacto.
2. Descifrar (pide la frase):
   `openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in cora-respaldo-AAAAMMDD-HHMM.tar.gz.enc | tar -xz`
   (salen `roles.sql`, `schema.sql` y `data.sql`).
3. Cargar en una base vacía, en este orden:
   `psql "$DB_URL" -f roles.sql -f schema.sql -c 'SET session_replication_role = replica' -f data.sql`
   (guía oficial: «Backup and Restore using the CLI» de Supabase).
4. Nunca restaurar sobre la base de producción sin el sí expreso de JoaK.

## Retención (DP-07)

Migración `20261211200000_retention.sql`, cada noche a las 03:27 UTC con pg_cron
(`private.purge_expired()`):

| Datos | Se guardan |
| --- | --- |
| Ubicaciones | 7 días (ya existía) |
| SOS cerrados (resueltos o cancelados), con su historial, pulsaciones y avisos | 365 días |
| SOS abiertos | Siempre |
| Auditoría | 365 días |
| Códigos de vinculación e invitación usados, caducados o anulados | 30 días |
| Intentos fallidos de invitación | 1 día |

Los plazos están en `private.settings` (`sos_retention_days`, `audit_retention_days`,
`codes_retention_days`) y se cambian sin tocar código.

## Vigilancia cada 15 minutos (DP-04)

Workflow `.github/workflows/vigilancia.yml`, gratis porque el repositorio es público. Falla, y
GitHub manda un correo, si pasa algo de esto:

- Algún servicio de Supabase (Auth, base de datos, API o Storage) no está sano.
- No se pueden descargar los APK.
- Hay avisos SOS pendientes desde hace más de 2 minutos.
- En los últimos 20 minutos falló alguna tarea programada o alguna llamada al envío de avisos.

GitHub solo ejecuta las tareas programadas desde la rama `main`. Hasta que estos dos workflows
estén en `main`, solo se ejecutan a mano o al cambiarlos.

# backend/supabase

Reservado para el backend Supabase independiente y exclusivo de CORA (D-007, D-008).

Estructura prevista cuando se inicialice con la CLI de Supabase:

- `migrations/`: migraciones SQL versionadas (PostgreSQL + PostGIS, RLS en todas las tablas expuestas).
- `seed/`: datos **ficticios** para desarrollo local. Nunca datos reales.
- `functions/`: Edge Functions con autorización explícita.

**Estado:** sin inicializar. No se ha creado ningún proyecto Supabase (local ni cloud).
Antes de la primera migración hay que entregar lo que pide `docs/architecture/DATABASE.md`
("Antes de migrar") y obtener revisión del CTO.

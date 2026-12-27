# backend/supabase

Backend Supabase independiente y exclusivo de CORA (D-007, D-008).

## Prueba técnica Android (Fase 1): Supabase EXCLUSIVAMENTE local

**Estado:** preparado, sin endpoint. La recepción de SOS está bloqueada hasta que el CTO apruebe la
revisión de seguridad A-08 (`docs/security/A-08_SECURITY_REVIEW.md`). No existe ningún proyecto
Supabase en la nube y no se debe crear ni enlazar (`supabase link`).

Contenido:

- `supabase/config.jsonc`: configuración del CLI (3.5.0) endurecida para la prueba: sin realtime,
  storage, correo, Edge Functions, analítica ni IA; altas desactivadas; el esquema `spike` no se
  expone en la API.
- `supabase/migrations/20261206120000_spike_schema.sql`: esquema `spike` (A-09) con
  `test_devices` y `sos_events`. RLS forzado, sin políticas y sin permisos para `anon` ni
  `authenticated`. Sin columnas de coordenadas (A-04). **Sin función de recepción** (A-08).
- `scripts/verify-spike-schema.sh`: aplica la migración en un PostgreSQL 17 desechable (Docker)
  y comprueba las restricciones. No usa datos reales.

Uso local (en el ordenador de pruebas, con Docker Desktop):

```bash
cd backend/supabase
npx supabase@3.5.0 start        # solo local; verificar después a qué IP quedan publicados los puertos
npx supabase@3.5.0 status
npx supabase@3.5.0 stop --no-backup   # al terminar la prueba: borra los datos locales
```

Antes de conectar ningún teléfono: comprobar con `netstat -ano | findstr 5432` que los puertos no
están publicados en `0.0.0.0` o bloquearlos en el Firewall de Windows (riesgo R2 de la revisión).
El teléfono solo accede por USB: `adb reverse tcp:54321 tcp:54321`.

Datos: solo ficticios. Las ubicaciones simuladas se referencian por identificador (SIM-01…SIM-04).

El modelo de datos del producto (`docs/architecture/DATABASE.md`) sigue sin migraciones: requiere
lo indicado en «Antes de migrar» y revisión del CTO.

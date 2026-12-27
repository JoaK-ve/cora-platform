#!/usr/bin/env bash
# Aplica la migración del esquema `spike` en un PostgreSQL 17 desechable (Docker, solo en
# sin publicar puertos) y ejecuta verify-spike-schema.sql. No usa datos reales; el contenedor se borra al final.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
name="cora-spike-verify-$$"
docker run -d --rm --name "$name" -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17 >/dev/null
trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT
until docker exec "$name" pg_isready -U postgres >/dev/null 2>&1; do sleep 1; done
sleep 2
{
  echo 'create role anon nologin; create role authenticated nologin;'
  cat "$here"/../supabase/migrations/*.sql
  cat "$here/verify-spike-schema.sql"
} | docker exec -i "$name" psql -U postgres -q 2>&1

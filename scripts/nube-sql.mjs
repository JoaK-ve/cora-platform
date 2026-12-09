/* eslint-disable no-console -- script de terminal (GitHub Actions) */
/* global process, console, fetch */
// CORA — Ejecuta una sentencia SQL en el proyecto de la nube con la API de gestión de Supabase.
// Uso: node scripts/nube-sql.mjs "select …"   (SUPABASE_ACCESS_TOKEN y SUPABASE_PROJECT_REF)
const { SUPABASE_ACCESS_TOKEN: token, SUPABASE_PROJECT_REF: ref } = process.env;
const query = process.argv[2];
if (!token || !ref || !query) {
  console.error(
    '[CORA] Uso: node scripts/nube-sql.mjs "<sql>" (con SUPABASE_ACCESS_TOKEN y SUPABASE_PROJECT_REF)',
  );
  process.exit(1);
}
const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query }),
});
if (!res.ok) {
  console.error(`[CORA] SQL rechazado (${res.status}): ${await res.text()}`);
  process.exit(1);
}
console.log(JSON.stringify(await res.json(), null, 1));

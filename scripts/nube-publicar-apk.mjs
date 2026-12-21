/* eslint-disable no-console -- script de terminal (GitHub Actions) */
/* global process, console, fetch, Blob */
// CORA — Sube los APK a Supabase Storage (bucket público «descargas») para instalarlos desde el
// teléfono con un enlace, sin cable ni cuenta de GitHub.
//
// Variables: URL (https://<ref>.supabase.co) y SERVICE (clave service_role, solo en el runner).
// Los APK no contienen secretos: solo la URL y la clave pública anon.
import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'apps', 'familia', 'dist-android');
const { URL: base, SERVICE: service } = process.env;
if (!base || !service) {
  console.error('[CORA] Faltan URL o SERVICE.');
  process.exit(1);
}
const BUCKET = 'descargas';
const headers = { Authorization: `Bearer ${service}`, apikey: service };

const created = await fetch(`${base}/storage/v1/bucket`, {
  method: 'POST',
  headers: { ...headers, 'Content-Type': 'application/json' },
  body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
});
if (!created.ok && created.status !== 409 && created.status !== 400) {
  console.error(`[CORA] No pude crear el bucket (${created.status}): ${await created.text()}`);
  process.exit(1);
}

const lines = ['## Descarga los APK de CORA', ''];
for (const file of readdirSync(dir).filter((f) => f.endsWith('.apk'))) {
  const name = file.replace(/-(debug|release)/, '');
  const res = await fetch(`${base}/storage/v1/object/${BUCKET}/${name}`, {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/vnd.android.package-archive',
      'x-upsert': 'true',
      'cache-control': 'no-cache',
    },
    body: new Blob([readFileSync(join(dir, file))]),
  });
  if (!res.ok) {
    console.error(`[CORA] No pude subir ${name} (${res.status}): ${await res.text()}`);
    process.exit(1);
  }
  const link = `${base}/storage/v1/object/public/${BUCKET}/${name}`;
  console.log(`[CORA] ${name}: ${link}`);
  lines.push(`- [${name}](${link})`);
}
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);

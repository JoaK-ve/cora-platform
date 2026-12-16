// CORA — Envío de avisos push con Firebase Cloud Messaging (API HTTP v1).
//
// La despierta pg_cron (private.kick_push) cuando hay avisos pendientes en el outbox. Reserva un
// lote (claim_push_batch), envía cada aviso a los teléfonos del familiar y registra el resultado
// (record_push_results). «provider_accepted» = FCM lo aceptó; no significa entregado ni visto.
//
// Secretos de la función (nunca en el repositorio):
//   CORA_DISPATCH_SECRET   lo mismo que private.config.push_dispatch_secret
//   FCM_SERVICE_ACCOUNT_B64  JSON de la cuenta de servicio de Firebase, en base64
// Nunca registra tokens ni credenciales.

import {
  type Aviso,
  dismissMessage,
  type Notice,
  noticeMessage,
  receiptMessage,
  TEXTS,
  visibleMessage,
} from '../_shared/fcm-mensajes.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const DISPATCH_SECRET = Deno.env.get('CORA_DISPATCH_SECRET') ?? '';
const B64 = Deno.env.get('FCM_SERVICE_ACCOUNT_B64') ?? '';
const SERVICE_ACCOUNT = Deno.env.get('FCM_SERVICE_ACCOUNT') ?? (B64 ? atob(B64) : '');

type Item = Aviso & { tokens: string[] };
type NoticeItem = Notice & { tokens: string[] };
type Account = { project_id: string; client_email: string; private_key: string };

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function rpc<T>(name: string, body: unknown): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  return (await res.json()) as T;
}

function b64url(data: ArrayBuffer | string): string {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

let cached: { token: string; exp: number } | null = null;

async function googleToken(acc: Account): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp - 60 > now) return cached.token;
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(
    JSON.stringify({
      iss: acc.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  );
  const pem = acc.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    'pkcs8',
    der,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(`${header}.${claims}`),
  );
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claims}.${b64url(sig)}`,
    }),
  });
  if (!res.ok) throw new Error(`oauth: ${res.status}`);
  const t = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: t.access_token, exp: now + t.expires_in };
  return t.access_token;
}

async function send(acc: Account, access: string, item: Item, token: string) {
  const text = TEXTS[item.reason](item.person);
  const res = await fetch(
    `https://fcm.googleapis.com/v1/projects/${acc.project_id}/messages:send`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${access}` },
      body: JSON.stringify(visibleMessage(token, item, text)),
    },
  );
  if (res.ok) {
    // Mensaje solo de datos para que el teléfono confirme la entrega aunque la app esté cerrada
    // (Android la despierta en segundo plano) y, si puede, muestre el SOS a pantalla completa.
    // Si falla, el aviso visible ya salió.
    await fetch(`https://fcm.googleapis.com/v1/projects/${acc.project_id}/messages:send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${access}` },
      body: JSON.stringify(receiptMessage(token, item, text)),
    }).catch(() => undefined);
    return { ok: true, invalid: false, detail: '' };
  }
  const body = await res.text();
  const invalid = res.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(body);
  return { ok: false, invalid, detail: `fcm ${res.status}` };
}

async function post(acc: Account, access: string, body: unknown) {
  return fetch(`https://fcm.googleapis.com/v1/projects/${acc.project_id}/messages:send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${access}` },
    body: JSON.stringify(body),
  });
}

async function sendNotice(acc: Account, access: string, n: NoticeItem, token: string) {
  const res = await post(acc, access, noticeMessage(token, n));
  if (res.ok) {
    if (n.alert_id && n.kind.startsWith('sos_')) {
      await post(acc, access, dismissMessage(token, n.alert_id)).catch(() => undefined);
    }
    return { ok: true, invalid: false, detail: '' };
  }
  const body = await res.text();
  const invalid = res.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(body);
  return { ok: false, invalid, detail: `fcm ${res.status}` };
}

/** Avisos informativos: siempre después de los SOS del mismo ciclo. */
async function dispatchNotices(acc: Account): Promise<number> {
  const notices = await rpc<NoticeItem[]>('claim_notice_batch', { p_limit: 50 });
  if (notices.length === 0) return 0;
  const access = await googleToken(acc);
  const results = await Promise.all(
    notices.map(async (n) => {
      const outcomes = await Promise.all(n.tokens.map((t) => sendNotice(acc, access, n, t)));
      return {
        notice_id: n.notice_id,
        ok: outcomes.some((o) => o.ok),
        detail: outcomes.find((o) => !o.ok)?.detail ?? '',
        invalid_tokens: n.tokens.filter((_, i) => outcomes[i]?.invalid),
      };
    }),
  );
  await rpc('record_notice_results', { p_results: results });
  return results.length;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  if (!safeEqual(req.headers.get('x-cora-dispatch') ?? '', DISPATCH_SECRET)) {
    return new Response(null, { status: 401 });
  }
  let acc: Account;
  try {
    acc = JSON.parse(SERVICE_ACCOUNT) as Account;
  } catch {
    return Response.json({ error: 'fcm_not_configured' }, { status: 500 });
  }
  const items = await rpc<Item[]>('claim_push_batch', { p_limit: 50 });
  if (items.length === 0) return Response.json({ sent: 0, notices: await dispatchNotices(acc) });
  const access = await googleToken(acc);
  const results = await Promise.all(
    items.map(async (item) => {
      const outcomes = await Promise.all(item.tokens.map((t) => send(acc, access, item, t)));
      return {
        outbox_id: item.outbox_id,
        result: outcomes.some((o) => o.ok) ? 'provider_accepted' : 'provider_failed',
        detail: outcomes.find((o) => !o.ok)?.detail ?? '',
        invalid_tokens: item.tokens.filter((_, i) => outcomes[i]?.invalid),
      };
    }),
  );
  await rpc('record_push_results', { p_results: results });
  return Response.json({ sent: results.length, notices: await dispatchNotices(acc) });
});

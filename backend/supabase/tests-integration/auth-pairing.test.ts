// I2 · Integración contra Supabase local: OTP real por correo (Mailpit), emparejamiento con la
// función `pair-device`, sesiones y revocación. Datos ficticios. Requiere `supabase start`.
import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

const API = process.env.SUPABASE_API_URL ?? '';
const ANON = process.env.SUPABASE_ANON_KEY ?? '';
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const MAILPIT = process.env.MAILPIT_URL ?? '';
const enabled = Boolean(API && ANON && SERVICE && MAILPIT);
// En CI estos tests son obligatorios: si falta el entorno, fallan en lugar de omitirse.
if (process.env.REQUIRE_BACKEND === '1' && !enabled) {
  throw new Error(
    'Faltan SUPABASE_API_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY o MAILPIT_URL',
  );
}

type Json = Record<string, unknown>;
type Res = { status: number; body: Json };

async function call(
  path: string,
  body: unknown,
  token?: string,
  apikey = ANON,
  extra: Record<string, string> = {},
): Promise<Res> {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey,
      Authorization: `Bearer ${token ?? apikey}`,
      ...extra,
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = { raw: text };
  }
  const json: Json =
    typeof parsed === 'object' && parsed !== null ? (parsed as Json) : { value: parsed };
  return { status: res.status, body: json };
}

const rpc = (name: string, args: Json, token?: string) => call(`/rest/v1/rpc/${name}`, args, token);

// El primer correo tras arrancar Supabase en la CI puede tardar más de 5 s en llegar a Mailpit.
// Se espera hasta 25 s (por debajo del testTimeout de 30 s de backend/supabase/vitest.config.ts).
async function latestOtp(email: string): Promise<string> {
  let arrivedWithoutCode = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    const search = await fetch(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
    );
    const list = (await search.json()) as { messages: { ID: string }[] };
    const first = list.messages[0];
    if (first) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${first.ID}`)).json()) as {
        Text: string;
      };
      const match = /\b(\d{6})\b/.exec(msg.Text);
      if (match?.[1]) return match[1];
      arrivedWithoutCode = true;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  // Regresión: si Auth usa sus plantillas por defecto (no cargó las propias), el correo llega
  // sin código. Se informa por separado de «no llegó».
  throw new Error(
    arrivedWithoutCode
      ? `Llegó el correo a ${email}, pero sin código de 6 cifras (plantilla por defecto de Auth)`
      : 'No llegó el correo con el código',
  );
}

async function userCount(): Promise<number> {
  const res = await fetch(`${API}/auth/v1/admin/users?per_page=1000`, {
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` },
  });
  const body = (await res.json()) as { users: unknown[] };
  return body.users.length;
}

function jwtLifetime(token: string): number {
  const payload = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()) as {
    exp: number;
    iat: number;
  };
  return payload.exp - payload.iat;
}

// 0.5.0 (DP-02): solo se crean cuentas con invitación o código de alta. Para las pruebas se crea un
// código de alta directamente con service_role (el creador es una cuenta técnica de teléfono, que
// el filtro deja pasar).
async function altaCode(): Promise<string> {
  const code = `T${Math.random().toString(36).slice(2, 9).toUpperCase().padEnd(7, 'X')}`;
  const owner = await call(
    '/auth/v1/admin/users',
    {
      email: `device-alta-${crypto.randomUUID()}@devices.cora.invalid`,
      password: `${crypto.randomUUID()}Aa1!`,
      email_confirm: true,
      app_metadata: { cora_kind: 'device' },
    },
    SERVICE,
    SERVICE,
  );
  expect(owner.status).toBe(200);
  const hash = createHash('sha256').update(code).digest('hex');
  const ins = await call(
    '/rest/v1/signup_codes',
    {
      code_hash: `\\x${hash}`,
      created_by: owner.body.id,
      expires_at: new Date(Date.now() + 3_600_000).toISOString(),
    },
    SERVICE,
    SERVICE,
  );
  expect(ins.status).toBe(201);
  return code;
}

async function reserve(email: string): Promise<void> {
  const r = await rpc('reserve_signup', { p_email: email, p_code: await altaCode() });
  expect(r.body.kind).toBe('alta');
}

async function familySession(email: string): Promise<{ access: string; refresh: string }> {
  await reserve(email);
  expect((await call('/auth/v1/otp', { email, create_user: true })).status).toBe(200);
  const code = await latestOtp(email);
  const verified = await call('/auth/v1/verify', { type: 'email', email, token: code });
  expect(verified.status).toBe(200);
  return {
    access: String(verified.body.access_token),
    refresh: String(verified.body.refresh_token),
  };
}

describe.skipIf(!enabled)('I2 · OTP de familiares y emparejamiento de CORA Protegido', () => {
  const run = Date.now().toString(36);

  it('OTP: código correcto da sesión de 15 min; incorrecto o reutilizado no', async () => {
    const email = `familiar-otp-${run}@ejemplo.test`;
    await reserve(email);
    expect((await call('/auth/v1/otp', { email, create_user: true })).status).toBe(200);
    const code = await latestOtp(email);
    const wrong = code === '000000' ? '111111' : '000000';
    expect(
      (await call('/auth/v1/verify', { type: 'email', email, token: wrong })).status,
    ).toBeGreaterThanOrEqual(400);
    const ok = await call('/auth/v1/verify', { type: 'email', email, token: code });
    expect(ok.status).toBe(200);
    expect(jwtLifetime(String(ok.body.access_token))).toBe(900);
    expect(
      (await call('/auth/v1/verify', { type: 'email', email, token: code })).status,
    ).toBeGreaterThanOrEqual(400);
  });

  it('DP-02: sin invitación ni código de alta no se crea ninguna cuenta', async () => {
    const before = await userCount();
    const r = await call('/auth/v1/otp', {
      email: `sin-codigo-${run}@ejemplo.test`,
      create_user: true,
    });
    expect(r.status).toBe(403);
    expect(r.body.msg).toBe('signup_requires_code');
    expect(await userCount()).toBe(before);
  });

  it('Sin Auth anónima y sin acceso con contraseña sin confirmar el correo', async () => {
    expect((await call('/auth/v1/signup', {})).status).toBeGreaterThanOrEqual(400);
    const email = `intruso-${run}@ejemplo.test`;
    const password = `Prueba-${run}-x9!`;
    await call('/auth/v1/signup', { email, password });
    const login = await call('/auth/v1/token?grant_type=password', { email, password });
    expect(login.status).toBeGreaterThanOrEqual(400);
  });

  it('pair-device solo acepta los orígenes locales de la demo', async () => {
    // Nota: en Supabase local la pasarela (Kong) responde ella misma al preflight y reescribe
    // Access-Control-Allow-Origin. Por eso se comprueba lo que decide la función: rechazar
    // cualquier origen de navegador no autorizado antes de tocar códigos o cuentas.
    const post = (origin: string) =>
      call('/functions/v1/pair-device', { code: 'ZZZZ-ZZZZ', platform: 'web' }, undefined, ANON, {
        Origin: origin,
      });

    for (const origin of ['http://localhost:8081', 'http://127.0.0.1:8081']) {
      const allowed = await post(origin);
      expect(allowed.status).toBe(400);
      expect(allowed.body.error).toBe('invalid_code');
    }

    const before = await userCount();
    for (const origin of ['https://example.com', 'http://localhost:3000', 'null']) {
      const blocked = await post(origin);
      expect(blocked.status).toBe(403);
      expect(blocked.body.error).toBe('origin_not_allowed');
    }
    expect(await userCount()).toBe(before);
  });

  it('Emparejamiento, alerta de prueba, reutilización, refresh y revocación', async () => {
    const admin = await familySession(`familiar-admin-${run}@ejemplo.test`);
    const ws = await rpc(
      'create_workspace',
      { p_name: 'Familia ficticia', p_admin_display_name: 'Familiar A' },
      admin.access,
    );
    expect(ws.status).toBe(200);
    const person = await rpc(
      'create_protected_person',
      { p_workspace_id: ws.body.workspace_id, p_display_name: 'Persona protegida' },
      admin.access,
    );
    expect(person.status).toBe(200);
    const pairing = await rpc(
      'create_pairing_code',
      { p_protected_person_id: person.body.protected_person_id },
      admin.access,
    );
    expect(pairing.status).toBe(200);
    const code = String(pairing.body.code);

    // El canje directo está cerrado a los clientes.
    expect(
      (
        await rpc('redeem_pairing_code', {
          p_code: code,
          p_user_id: crypto.randomUUID(),
          p_platform: 'android',
          p_label: null,
        })
      ).status,
    ).toBeGreaterThanOrEqual(400);

    // Un código inventado no crea ninguna cuenta.
    const before = await userCount();
    const bad = await call('/functions/v1/pair-device', { code: 'ZZZZ-ZZZZ', platform: 'android' });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toBe('invalid_code');
    expect(await userCount()).toBe(before);

    const paired = await call('/functions/v1/pair-device', {
      code,
      platform: 'android',
      label: 'Teléfono de prueba',
    });
    expect(paired.status).toBe(200);
    const session = paired.body.session as { access_token: string; refresh_token: string };
    const deviceId = String(paired.body.device_id);

    const reused = await call('/functions/v1/pair-device', { code, platform: 'android' });
    expect(reused.status).toBe(400);
    expect(reused.body.error).toBe('invalid_code');

    const alert = await rpc(
      'create_sos',
      {
        p_device_id: deviceId,
        p_idempotency_key: crypto.randomUUID(),
        p_sim_location_code: 'SIM-01',
        p_created_at_device: new Date().toISOString(),
      },
      session.access_token,
    );
    expect(alert.status).toBe(200);
    expect(alert.body.result).toBe('created');

    const refreshed = await call('/auth/v1/token?grant_type=refresh_token', {
      refresh_token: session.refresh_token,
    });
    expect(refreshed.status).toBe(200);
    const newRefresh = String(refreshed.body.refresh_token);

    const revoked = await rpc('revoke_device', { p_device_id: deviceId }, admin.access);
    expect(revoked.status).toBe(200);
    expect(revoked.body.result).toBe('revoked');

    expect(
      (await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: newRefresh })).status,
    ).toBeGreaterThanOrEqual(400);
    const afterRevoke = await rpc(
      'create_sos',
      {
        p_device_id: deviceId,
        p_idempotency_key: crypto.randomUUID(),
        p_sim_location_code: 'SIM-01',
        p_created_at_device: new Date().toISOString(),
      },
      String(refreshed.body.access_token),
    );
    expect(afterRevoke.status).toBeGreaterThanOrEqual(400);
  });
});

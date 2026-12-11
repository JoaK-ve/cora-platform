// CORA — Emparejamiento de CORA Protegido (I2). Solo Supabase local.
//
// El teléfono envía el código de un solo uso que generó el administrador de la familia. Si es
// válido, el servidor crea una cuenta técnica para ese teléfono, la vincula a la persona protegida
// y devuelve una sesión. La contraseña se genera aquí, se usa una vez para abrir la sesión y se
// descarta: el teléfono solo conserva el refresh token (cifrado con Keystore, I5).
//
// Nunca registra el código, los tokens ni la contraseña.

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

const JSON_HEADERS = { 'Content-Type': 'application/json' };
// La demo web (CORA Protegido en el navegador del portátil) llama desde otro origen local.
// Solo se autorizan los orígenes locales de la demo (Expo web en el puerto 8081); se pueden
// sustituir con CORA_ALLOWED_ORIGINS (lista separada por comas). «*» nunca se acepta.
// Las peticiones sin cabecera Origin (app nativa, tests) no dependen de CORS.
const DEFAULT_ALLOWED_ORIGINS = ['http://localhost:8081', 'http://127.0.0.1:8081'];
const configuredOrigins = (Deno.env.get('CORA_ALLOWED_ORIGINS') ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter((o) => o !== '' && o !== '*');
const ALLOWED_ORIGINS = new Set(
  configuredOrigins.length > 0 ? configuredOrigins : DEFAULT_ALLOWED_ORIGINS,
);

function corsFor(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

type PairRequest = { code: string; platform: 'android' | 'web'; label?: string };

function reply(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: JSON_HEADERS,
  });
}

function parseRequest(raw: unknown): PairRequest | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { code, platform, label } = raw as Record<string, unknown>;
  if (typeof code !== 'string' || code.length < 8 || code.length > 16) return null;
  if (platform !== 'android' && platform !== 'web') return null;
  if (label !== undefined && (typeof label !== 'string' || label.length > 60)) return null;
  return { code, platform, label: label as string | undefined };
}

function serviceHeaders(): Record<string, string> {
  return {
    ...JSON_HEADERS,
    apikey: SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
  };
}

async function rpc(name: string, args: Record<string, unknown>): Promise<Response> {
  return await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: serviceHeaders(),
    body: JSON.stringify(args),
  });
}

function randomSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

async function deleteUser(userId: string): Promise<void> {
  await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
    method: 'DELETE',
    headers: serviceHeaders(),
  });
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  if (origin !== null && !ALLOWED_ORIGINS.has(origin)) {
    return new Response(JSON.stringify({ error: 'origin_not_allowed' }), {
      status: 403,
      headers: { ...JSON_HEADERS, Vary: 'Origin' },
    });
  }
  const res = await handle(req);
  res.headers.set('Vary', 'Origin');
  if (origin !== null) {
    for (const [k, v] of Object.entries(corsFor(origin))) res.headers.set(k, v);
  }
  return res;
});

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) return reply(500, { error: 'server_misconfigured' });

  let input: PairRequest | null;
  try {
    input = parseRequest(await req.json());
  } catch {
    input = null;
  }
  if (!input) return reply(400, { error: 'invalid_input' });

  // 1. Comprobación previa: con un código no válido no se crea ninguna cuenta.
  const check = await rpc('check_pairing_code', { p_code: input.code });
  if (!check.ok || (await check.json()) !== true) return reply(400, { error: 'invalid_code' });

  // 2. Cuenta técnica del teléfono, creada solo en el servidor.
  const email = `device-${crypto.randomUUID()}@devices.cora.invalid`;
  const password = randomSecret();
  const created = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: 'POST',
    headers: serviceHeaders(),
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      app_metadata: { cora_kind: 'device' },
    }),
  });
  if (!created.ok) return reply(500, { error: 'account_creation_failed' });
  const userId = ((await created.json()) as { id: string }).id;

  // 3. Canje atómico del código. Si otro teléfono lo canjeó a la vez, se borra la cuenta creada.
  const redeemed = await rpc('redeem_pairing_code', {
    p_code: input.code,
    p_user_id: userId,
    p_platform: input.platform,
    p_label: input.label ?? null,
  });
  if (!redeemed.ok) {
    await deleteUser(userId);
    return reply(400, { error: 'invalid_code' });
  }
  const pairing = (await redeemed.json()) as {
    device_id: string;
    workspace_id: string;
    protected_person_id: string;
  };

  // 4. Primera sesión del teléfono.
  const token = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { ...JSON_HEADERS, apikey: SERVICE_ROLE_KEY },
    body: JSON.stringify({ email, password }),
  });
  if (!token.ok) return reply(500, { error: 'session_failed' });
  const session = (await token.json()) as {
    access_token: string;
    refresh_token: string;
    expires_in: number;
  };

  return reply(200, {
    ...pairing,
    session: {
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_in: session.expires_in,
    },
  });
}

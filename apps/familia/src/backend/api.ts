/**
 * Cliente mínimo de Supabase con fetch (sin dependencias): Auth (OTP y refresh), PostgREST
 * (lecturas con RLS y funciones `rpc`) y la función `pair-device`. Solo clave pública.
 */
import { Platform } from 'react-native';

import { backendConfig } from './config';
import { readJson, removeKey, writeJson } from './storage';

export type Session = {
  accessToken: string;
  refreshToken: string;
  /** Milisegundos epoch. */
  expiresAt: number;
  userId: string;
};

export type Role = 'familia' | 'protegido';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

type TokenResponse = { access_token: string; refresh_token: string; expires_in: number };

function decodeSub(jwt: string): string {
  const part = jwt.split('.')[1] ?? '';
  const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
  return (JSON.parse(json) as { sub: string }).sub;
}

function toSession(t: TokenResponse): Session {
  return {
    accessToken: t.access_token,
    refreshToken: t.refresh_token,
    expiresAt: Date.now() + t.expires_in * 1000,
    userId: decodeSub(t.access_token),
  };
}

async function request<T>(
  path: string,
  init: {
    method?: string;
    body?: unknown;
    token?: string;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${backendConfig.url}${path}`, {
      method: init.method ?? 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: backendConfig.key,
        Authorization: `Bearer ${init.token ?? backendConfig.key}`,
        ...init.headers,
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: init.signal,
    });
  } catch {
    throw new ApiError(0, 'offline');
  }
  const text = await res.text();
  const data: unknown = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const d = (data ?? {}) as Record<string, unknown>;
    // Auth devuelve los rechazos del filtro de registro como {error_code: 'unknown', msg: '…'}.
    const authCode = d.error_code && d.error_code !== 'unknown' ? d.error_code : undefined;
    const code = String(d.message ?? d.error ?? authCode ?? d.msg ?? `http_${res.status}`);
    throw new ApiError(res.status, code);
  }
  return data as T;
}

export async function sendOtp(email: string): Promise<void> {
  await request('/auth/v1/otp', { body: { email, create_user: true } });
}

/** Tipo de código aceptado al autorizar un correo nuevo (DP-02). */
export type SignupKind = 'invite' | 'alta';

/**
 * DP-02: autoriza un correo nuevo con un código de invitación o de alta (sin sesión, clave
 * pública). Sin esto, Supabase no crea la cuenta y no envía el código OTP.
 */
export async function reserveSignup(email: string, code: string): Promise<SignupKind> {
  const r = await request<{ kind?: SignupKind; error?: string }>('/rest/v1/rpc/reserve_signup', {
    body: { p_email: email, p_code: code },
  });
  if (!r.kind) throw new ApiError(400, r.error ?? 'invalid_code');
  return r.kind;
}

export async function verifyOtp(email: string, token: string): Promise<Session> {
  return toSession(
    await request<TokenResponse>('/auth/v1/verify', { body: { type: 'email', email, token } }),
  );
}

export type Pairing = {
  device_id: string;
  workspace_id: string;
  protected_person_id: string;
};

export async function pairDevice(
  code: string,
  label: string,
): Promise<{ pairing: Pairing; session: Session }> {
  const res = await request<Pairing & { session: TokenResponse }>('/functions/v1/pair-device', {
    body: { code, platform: Platform.OS === 'android' ? 'android' : 'web', label },
  });
  const { session, ...pairing } = res;
  return { pairing, session: toSession(session) };
}

/** Sesión de un perfil, guardada por separado para poder abrir Familia y Protegido a la vez. */
export class Client {
  private readonly key: string;
  session: Session | null;

  /** `key`: otra sesión guardada aparte (el cierre de sesión pendiente de avisar al servidor). */
  constructor(
    readonly role: Role,
    key?: string,
  ) {
    this.key = key ?? `cora.demo.session.${role}`;
    this.session = readJson<Session>(this.key);
  }

  setSession(s: Session | null): void {
    this.session = s;
    if (s) writeJson(this.key, s);
    else removeKey(this.key);
  }

  private async token(): Promise<string> {
    // Se relee del almacenamiento: la tarea de ubicación en segundo plano puede haber renovado la
    // sesión (los refresh tokens rotan y uno ya usado deja de valer).
    const stored = readJson<Session>(this.key);
    if (stored) this.session = stored;
    const s = this.session;
    if (!s) throw new ApiError(401, 'no_session');
    if (s.expiresAt - Date.now() > 60_000) return s.accessToken;
    try {
      const t = await request<TokenResponse>('/auth/v1/token?grant_type=refresh_token', {
        body: { refresh_token: s.refreshToken },
      });
      this.setSession(toSession(t));
      return t.access_token;
    } catch (e) {
      if (e instanceof ApiError && e.status !== 0) this.setSession(null);
      throw e;
    }
  }

  async rpc<T>(name: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
    return request<T>(`/rest/v1/rpc/${name}`, { body: args, token: await this.token(), signal });
  }

  async select<T>(table: string, query: string): Promise<T[]> {
    return request<T[]>(`/rest/v1/${table}?${query}`, { method: 'GET', token: await this.token() });
  }
}

/* eslint-disable no-console -- script de terminal (GitHub Actions) */
/* global process, console, fetch */
// CORA — Ajusta Supabase Auth del proyecto en la NUBE con la API de gestión de Supabase.
//
// Lo mismo que config.jsonc hace en local: acceso de familiares con código OTP de 6 cifras por
// correo (sin enlaces), sin acceso anónimo, sesiones de 15 min con renovación rotatoria.
//
// Variables (secretos de GitHub, nunca en el repositorio):
//   SUPABASE_ACCESS_TOKEN, SUPABASE_PROJECT_REF               obligatorias
//   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SENDER   opcionales (correo propio)
//
// Sin SMTP propio, Supabase usa su correo de serie: solo llega a los miembros del equipo de la
// cuenta y, en proyectos gratuitos creados desde junio de 2026, no deja cambiar la plantilla
// (el correo traería un enlace, no el código). Por eso se recomienda configurar SMTP.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { SUPABASE_ACCESS_TOKEN: token, SUPABASE_PROJECT_REF: ref } = process.env;
if (!token || !ref) {
  console.error('[CORA] Faltan SUPABASE_ACCESS_TOKEN o SUPABASE_PROJECT_REF.');
  process.exit(1);
}

const tpl = (f) => readFileSync(join(root, 'backend/supabase/supabase/templates', f), 'utf8');
const SUBJECT = 'Tu código de acceso a CORA';

async function patch(body, what) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/config/auth`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.ok) {
    console.log(`[CORA] Auth en la nube: ${what} aplicado.`);
    return true;
  }
  console.error(`[CORA] Auth en la nube: ${what} rechazado (${res.status}): ${await res.text()}`);
  return false;
}

const base = await patch(
  {
    external_email_enabled: true,
    external_anonymous_users_enabled: false,
    disable_signup: false,
    mailer_otp_length: 6,
    mailer_otp_exp: 600,
    jwt_exp: 900,
    refresh_token_rotation_enabled: true,
    security_refresh_token_reuse_interval: 10,
  },
  'acceso por código OTP',
);
if (!base) process.exit(1);

// DP-02 (0.5.0): Auth pregunta a la base de datos antes de crear cada cuenta; sin invitación o
// código de alta, la rechaza. Si no se puede activar, el registro quedaría abierto: se falla.
const hook = await patch(
  {
    hook_before_user_created_enabled: true,
    hook_before_user_created_uri: 'pg-functions://postgres/public/hook_before_user_created',
  },
  'registro solo con invitación o código de alta',
);
if (!hook) process.exit(1);

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SENDER } = process.env;
if (SMTP_HOST && SMTP_USER && SMTP_PASS && SMTP_SENDER) {
  const ok = await patch(
    {
      smtp_host: SMTP_HOST,
      smtp_port: String(SMTP_PORT || 587),
      smtp_user: SMTP_USER,
      smtp_pass: SMTP_PASS,
      smtp_admin_email: SMTP_SENDER,
      smtp_sender_name: 'CORA',
      rate_limit_email_sent: 60,
    },
    'correo propio (SMTP)',
  );
  if (!ok) process.exit(1);
} else {
  console.warn('[CORA] Sin SMTP propio: se usa el correo de serie de Supabase (ver cabecera).');
}

const templates = await patch(
  {
    mailer_subjects_magic_link: SUBJECT,
    mailer_subjects_confirmation: SUBJECT,
    mailer_templates_magic_link_content: tpl('otp_magic_link.html'),
    mailer_templates_confirmation_content: tpl('otp_confirmation.html'),
  },
  'plantillas con código de 6 cifras',
);
if (!templates) {
  console.warn(
    '::warning::Supabase no dejó cambiar las plantillas de correo. Configura SMTP (secretos SMTP_*) para que el correo traiga el código de 6 cifras.',
  );
}

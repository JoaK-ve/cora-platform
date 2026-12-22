#!/usr/bin/env node
/* eslint-disable no-console -- script de terminal (GitHub Actions) */
/* global process, console, fetch, Buffer, URLSearchParams */
/**
 * Prueba E2E con un aviso REAL de Google (FCM): envía al token indicado los mismos dos mensajes
 * que manda push-dispatch para un SOS (aviso visible + mensaje de datos de la alarma).
 *
 * Uso (CI): FCM_SERVICE_ACCOUNT='<json>' node --experimental-strip-types scripts/fcm-prueba.mjs <token>
 *   [quitar <alert_id>]   en vez del SOS, el mensaje que quita la pantalla roja (0.6.0)
 *   [bienestar]           en vez del SOS, la pregunta «¿Estás bien?» al teléfono de Protegido (0.7.1)
 *   [medicacion <slot>]   respaldo de una toma al teléfono de Protegido (0.9.0)
 * CORA_PERSON_ID=<uuid> añade la persona al SOS (la pantalla roja enseña su foto).
 * No escribe el token ni la cuenta de servicio en la salida.
 */
import { createSign, randomUUID } from 'node:crypto';

import {
  dismissMessage,
  noticeMessage,
  receiptMessage,
  TEXTS,
  visibleMessage,
} from '../backend/supabase/supabase/functions/_shared/fcm-mensajes.ts';

const token = process.argv[2];
const raw = process.env.FCM_SERVICE_ACCOUNT ?? '';
if (!token || !raw) {
  console.error(
    'Uso: FCM_SERVICE_ACCOUNT=<json> node --experimental-strip-types scripts/fcm-prueba.mjs <token>',
  );
  process.exit(2);
}
const acc = JSON.parse(raw);
const b64url = (b) => Buffer.from(b).toString('base64url');

const now = Math.floor(Date.now() / 1000);
const unsigned = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(
  JSON.stringify({
    iss: acc.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 600,
  }),
)}`;
const sig = createSign('RSA-SHA256').update(unsigned).sign(acc.private_key).toString('base64url');
const auth = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: `${unsigned}.${sig}`,
  }),
});
if (!auth.ok) {
  console.error(`oauth: ${auth.status}`);
  process.exit(1);
}
const { access_token: access } = await auth.json();

const aviso = {
  outbox_id: randomUUID(),
  alert_id: randomUUID(),
  reason: 'sos_created',
  person: 'Persona de prueba',
  person_id: process.env.CORA_PERSON_ID ?? '',
};
const text = TEXTS.sos_created(aviso.person);
const quitar = process.argv[3] === 'quitar' ? process.argv[4] : null;
const bienestar = process.argv[3] === 'bienestar';
const toma = process.argv[3] === 'medicacion' ? process.argv[4] : null;
const messages = toma
  ? [
      [
        'medicacion',
        noticeMessage(token, {
          notice_id: randomUUID(),
          kind: 'med_ask',
          title: 'Medicación',
          body: 'Medicación',
          alert_id: null,
          payload: { slot: toma, items: [{ name: 'Vitamina de prueba', dose: '1 cápsula' }] },
        }),
      ],
    ]
  : quitar
    ? [['quitar', dismissMessage(token, quitar)]]
    : bienestar
      ? [
          [
            'bienestar',
            noticeMessage(token, {
              notice_id: randomUUID(),
              kind: 'wellbeing_ask',
              title: '¿Estás bien?',
              body: 'Toca para contestar a tu familia.',
              alert_id: null,
            }),
          ],
        ]
      : [
          ['visible', visibleMessage(token, aviso, text)],
          ['alarma', receiptMessage(token, aviso, text)],
        ];
for (const [name, body] of messages) {
  const res = await fetch(
    `https://fcm.googleapis.com/v1/projects/${acc.project_id}/messages:send`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${access}` },
      body: JSON.stringify(body),
    },
  );
  console.log(`FCM ${name}: ${res.status} ${new Date().toISOString()}`);
  if (!res.ok) {
    console.error((await res.text()).slice(0, 300));
    process.exit(1);
  }
}
if (!quitar && !bienestar && !toma) console.log(`alert_id ${aviso.alert_id}`);

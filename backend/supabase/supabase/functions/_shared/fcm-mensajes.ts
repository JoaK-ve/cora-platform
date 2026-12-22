// CORA — Los dos mensajes FCM de un aviso SOS. Los usan la Edge Function push-dispatch y la prueba
// E2E con un aviso real de Google (scripts/fcm-prueba.mjs), así el emulador recibe exactamente lo
// mismo que los teléfonos. Sin dependencias ni imports: se carga desde Deno y desde Node.

export type Reason = 'sos_created' | 'escalation_first' | 'escalation_admin';
export type Aviso = {
  outbox_id: string;
  alert_id: string;
  reason: Reason;
  person: string;
  person_id?: string;
};
export type Texto = { title: string; body: string };

export const TEXTS: Record<Reason, (p: string) => Texto> = {
  sos_created: (p) => ({
    title: `🆘 ${p} ha pedido ayuda`,
    body: 'Abre CORA para ver dónde está.',
  }),
  escalation_first: (p) => ({
    title: `🆘 ${p} sigue esperando`,
    body: 'Nadie ha confirmado todavía. Abre CORA.',
  }),
  escalation_admin: (p) => ({
    title: `🆘 Nadie atiende a ${p}`,
    body: 'Han pasado 5 minutos sin respuesta. Abre CORA.',
  }),
};

/** Aviso visible (lo pinta Android aunque la app esté cerrada). */
export function visibleMessage(token: string, a: Aviso, text: Texto) {
  return {
    message: {
      token,
      notification: text,
      data: { alert_id: a.alert_id, reason: a.reason, outbox_id: a.outbox_id },
      android: {
        priority: 'high',
        ttl: '600s',
        notification: {
          channel_id: 'sos',
          sound: 'default',
          tag: a.alert_id,
          default_vibrate_timings: true,
          // Visible y con prioridad máxima también con la pantalla bloqueada.
          visibility: 'PUBLIC',
          notification_priority: 'PRIORITY_MAX',
        },
      },
    },
  };
}

/**
 * Mensaje solo de datos: el código nativo de CORA Familia lo recibe aunque la app esté cerrada,
 * abre la alarma a pantalla completa y la app confirma la entrega al servidor.
 */
export function receiptMessage(token: string, a: Aviso, text: Texto) {
  return {
    message: {
      token,
      data: {
        outbox_id: a.outbox_id,
        cora_receipt: '1',
        alert_id: a.alert_id,
        reason: a.reason,
        // La pantalla roja busca con esto la foto de la persona guardada en el teléfono.
        person_id: a.person_id ?? '',
        title: text.title,
        body: text.body,
      },
      android: { priority: 'high', ttl: '600s' },
    },
  };
}

/** Aviso informativo a la familia (batería baja, sin señales, alerta atendida…). No es un SOS. */
export type Notice = {
  notice_id: string;
  kind: string;
  title: string;
  body: string;
  alert_id: string | null;
  /** Medicación (0.9.0): datos para el teléfono de la persona protegida. */
  payload?: unknown;
};

/**
 * Medicación (0.9.0), solo datos: CORA Protegido lo trata en código nativo aunque esté cerrada.
 * `med_sync` = una pauta cambiada en Familia; `med_ask` = respaldo a la hora de la toma (si la
 * alarma del propio móvil ya sonó, lo ignora).
 */
function medicationMessage(token: string, n: Notice) {
  return {
    message: {
      token,
      data: { notice_id: n.notice_id, kind: n.kind, cora_med: JSON.stringify(n.payload ?? {}) },
      android: { priority: 'high', ttl: n.kind === 'med_ask' ? '3600s' : '86400s' },
    },
  };
}

export function noticeMessage(token: string, n: Notice) {
  if (n.kind === 'med_ask' || n.kind === 'med_sync') return medicationMessage(token, n);
  return {
    message: {
      token,
      notification: { title: n.title, body: n.body },
      data: { notice_id: n.notice_id, kind: n.kind, alert_id: n.alert_id ?? '' },
      android: {
        priority: 'high',
        ttl: '3600s',
        notification: {
          // La pregunta «¿Estás bien?» va al teléfono de la persona protegida, a su propio canal.
          channel_id: n.kind === 'wellbeing_ask' ? 'bienestar' : 'avisos',
          sound: 'default',
          tag:
            n.kind === 'wellbeing_ask'
              ? 'bienestar'
              : `notice:${n.kind}:${n.alert_id ?? n.notice_id}`,
        },
      },
    },
  };
}

/** Solo datos: el teléfono quita la pantalla roja de una alerta que ya atiende otro familiar. */
export function dismissMessage(token: string, alertId: string) {
  return {
    message: {
      token,
      data: { cora_dismiss: alertId },
      android: { priority: 'high', ttl: '600s' },
    },
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, type Client } from '../../../backend/api';
import {
  errorMessage,
  firstName,
  nameOf,
  statusLabel,
  timeOf,
  updateLabel,
} from '../../../backend/labels';
import type { InboxItem, SosEvent, SosUpdate } from '../../../backend/types';
import { usePolling } from '../../../backend/usePolling';
import { PhoneSetupGuide } from '../../../push/PhoneSetupGuide';
import { describeAge, isStale } from '../../../domain/location';
import { colors, radius, shadow, space } from '../../../theme/tokens';
import { Button, ErrorText } from '../../../ui/forms';
import { Icon } from '../../../ui/Icon';
import { AppText, Avatar, StatusPill } from '../../../ui/primitives';
import { initialsOf, telUri } from '../../../domain/names';
import { photoUri } from '../../../media/pickPhoto';
import type { LocationSample } from './MapaLiveScreen';
import type { FamilyData } from './useFamily';

type Feed = {
  events: SosEvent[];
  updates: SosUpdate[];
  inbox: InboxItem[];
  locations: LocationSample[];
};

/** Alertas por página (las más recientes primero; «Ver más» trae las siguientes). */
const PAGE = 10;

const reasonLabel: Record<InboxItem['reason'], string> = {
  sos_created: 'Nueva alerta SOS',
  escalation_first: 'Reaviso: nadie ha confirmado la alerta (2 min)',
  escalation_admin: 'Aviso al administrador: sin confirmar (5 min)',
};

export function AlertasLiveScreen({
  client,
  family,
  title = 'Alertas',
  top,
}: {
  client: Client;
  family: FamilyData;
  /** 0.8.0: la pestaña Inicio reutiliza esta pantalla con su título y el resumen por persona. */
  title?: string;
  top?: ReactNode;
}) {
  const ws = family.workspace?.id ?? '';
  const [limit, setLimit] = useState(PAGE);
  const load = useCallback(async (): Promise<Feed> => {
    const events = await client.select<SosEvent>(
      'sos_events',
      `workspace_id=eq.${ws}&order=received_at.desc&limit=${limit}`,
    );
    const ids = events.map((e) => e.id).join(',');
    const [updates, inbox, locations] = await Promise.all([
      ids
        ? client.select<SosUpdate>(
            'sos_event_updates',
            `sos_event_id=in.(${ids})&order=created_at.asc`,
          )
        : Promise.resolve([]),
      client.select<InboxItem>(
        'notification_outbox',
        `select=id,sos_event_id,reason,status,created_at,delivered_at,notification_attempts(result,attempted_at)&order=created_at.desc&limit=${limit * 3}`,
      ),
      client.rpc<LocationSample[]>('latest_locations', {}).catch(() => []),
    ]);
    return { events, updates, inbox, locations };
  }, [client, ws, limit]);
  const { data, error, refresh } = usePolling(load, 2000);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toast, setToast] = useState<InboxItem | null>(null);
  const seen = useRef<Set<string> | null>(null);

  // Aviso dentro de la app abierta cuando el proveedor simulado procesa un aviso nuevo para mí.
  useEffect(() => {
    if (!data) return;
    const processed = data.inbox.filter((i) => i.status === 'processed');
    if (seen.current === null) {
      seen.current = new Set(processed.map((i) => i.id));
      return;
    }
    const fresh = processed.find((i) => !seen.current?.has(i.id));
    processed.forEach((i) => seen.current?.add(i.id));
    if (fresh) {
      setToast(fresh);
      const t = setTimeout(() => setToast(null), 8000);
      return () => clearTimeout(t);
    }
  }, [data]);

  // Acuse «recibida»: al mostrarse una alerta abierta, se registra que este familiar la ha visto
  // (una vez por alerta). CORA Protegido lo muestra como «Recibida por tu familia».
  const acked = useRef(new Set<string>());
  useEffect(() => {
    const uid = family.me?.user_id;
    if (!data || !uid) return;
    for (const e of data.events) {
      if (e.status !== 'received' && e.status !== 'accepted') continue;
      if (acked.current.has(e.id)) continue;
      const already = data.updates.some(
        (u) => u.sos_event_id === e.id && u.event_type === 'seen' && u.actor_user_id === uid,
      );
      acked.current.add(e.id);
      if (!already)
        client.rpc('mark_sos_seen', { p_alert_id: e.id }).catch((err: unknown) => {
          // Sin conexión: se reintenta en la próxima consulta. Otros errores no se reintentan.
          if (err instanceof ApiError && err.status === 0) acked.current.delete(e.id);
        });
    }
  }, [data, client, family.me?.user_id]);

  const act = async (fn: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await fn();
    } catch (e) {
      setActionError(errorMessage(e));
    }
    await refresh();
  };

  const me = family.me;
  const isOpen = (e: SosEvent) => e.status === 'received' || e.status === 'accepted';
  const active = data?.events.filter(isOpen) ?? [];
  const history = data?.events.filter((e) => !isOpen(e)) ?? [];
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  // En Inicio (`top`) el historial está plegado en una línea (0.10.0).
  const [showHistory, setShowHistory] = useState(!top);
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const personName = (id: string) =>
    family.protectedPeople.find((p) => p.id === id)?.display_name ?? 'Persona protegida';

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <AppText variant="display">{title}</AppText>
      </View>
      {toast && (
        <View
          style={[styles.toast, shadow.floating]}
          accessibilityLiveRegion="assertive"
          testID="toast"
        >
          <AppText variant="heading" color={colors.surface}>
            {reasonLabel[toast.reason]}
          </AppText>
          <AppText variant="caption" color={colors.surface}>
            Abre la alerta para ver dónde está
          </AppText>
        </View>
      )}
      <ScrollView contentContainerStyle={styles.list}>
        {error ? <ErrorText>{errorMessage(error)}</ErrorText> : null}
        <ErrorText>{actionError}</ErrorText>
        {data && data.events.length === 0 && !top && (
          <View style={styles.card}>
            <AppText variant="bodyRegular" color={colors.textMuted}>
              No hay alertas. Cuando la persona protegida pulse SOS en su teléfono aparecerá aquí.
            </AppText>
          </View>
        )}
        {data && data.events.length > 0 && (!top || active.length > 0) && (
          <AppText variant="heading" style={styles.section}>
            {top ? 'Alertas activas' : 'Activas'}
          </AppText>
        )}
        {data && data.events.length > 0 && active.length === 0 && !top && (
          <View style={[styles.card, styles.calm]} testID="alerts-calm">
            <AppText variant="bodyRegular" color={colors.turquoiseText}>
              Todo tranquilo. No hay ninguna alerta abierta.
            </AppText>
          </View>
        )}
        {active.map((e) => {
          const st = statusLabel(e, family.members);
          const canResolve =
            e.status === 'accepted' && (e.accepted_by === me?.user_id || me?.role === 'admin');
          return (
            <View
              key={e.id}
              style={[styles.card, e.status === 'received' && styles.cardUrgent]}
              testID={`alert-${e.status}`}
            >
              <View style={styles.row}>
                <Avatar
                  initials={initialsOf(personName(e.protected_person_id))}
                  tint={colors.sos}
                  size={44}
                  uri={photoUri(family.avatars[`p:${e.protected_person_id}`])}
                />
                {/* Título y estado apilados: con nombres largos nada se sale de la tarjeta. */}
                <View style={styles.titleCol}>
                  <AppText variant="title" numberOfLines={2} testID="alert-title">
                    SOS · {personName(e.protected_person_id)}
                  </AppText>
                  <StatusPill tone={st.tone} label={st.text} style={styles.pill} />
                </View>
              </View>
              <AppText variant="body" color={colors.textMuted}>
                Recibida a las {timeOf(e.received_at)}
                {e.press_count > 1 ? ` · ${e.press_count} pulsaciones` : ''}
              </AppText>
              <LocationLine
                loc={data?.locations.find((l) => l.protected_person_id === e.protected_person_id)}
                active
                since={e.received_at}
              />
              <Timeline e={e} feed={data} family={family} client={client} />
              {(() => {
                const phone = family.protectedPeople.find(
                  (p) => p.id === e.protected_person_id,
                )?.phone;
                return phone ? (
                  <Button
                    label={`Llamar a ${personName(e.protected_person_id)}`}
                    kind="secondary"
                    testID="call-protected"
                    onPress={() => void Linking.openURL(telUri(phone))}
                  />
                ) : null;
              })()}
              {e.status === 'received' && (
                <Button
                  label="Aceptar: yo me encargo"
                  kind="urgent"
                  testID="accept"
                  onPress={() => void act(() => client.rpc('accept_sos', { p_alert_id: e.id }))}
                />
              )}
              {canResolve && (
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Button
                      label="Atendida"
                      kind="ok"
                      testID="resolve"
                      onPress={() =>
                        void act(() =>
                          client.rpc('resolve_sos', { p_alert_id: e.id, p_outcome: 'attended' }),
                        )
                      }
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button
                      label="Falsa alarma"
                      kind="secondary"
                      onPress={() =>
                        void act(() =>
                          client.rpc('resolve_sos', { p_alert_id: e.id, p_outcome: 'false_alarm' }),
                        )
                      }
                    />
                  </View>
                </View>
              )}
              {e.status === 'accepted' && !canResolve && (
                <AppText variant="caption" color={colors.textMuted}>
                  {nameOf(family.members, e.accepted_by)} se está encargando.
                </AppText>
              )}
            </View>
          );
        })}
        {/* 0.8.0 Inicio: el resumen por persona va justo después de las alertas abiertas. */}
        {top}
        {/* Los ajustes del teléfono van después de las alertas abiertas: un SOS nunca queda abajo. */}
        <PhoneSetupGuide
          app="familia"
          showDone={false}
          title="Para que el SOS llegue al instante"
        />
        {history.length > 0 && !top && (
          <AppText variant="heading" style={styles.section}>
            Historial
          </AppText>
        )}
        {history.length > 0 && top && (
          <Pressable
            onPress={() => setShowHistory((v) => !v)}
            style={styles.historyToggle}
            accessibilityRole="button"
            accessibilityState={{ expanded: showHistory }}
            testID="alerts-history"
          >
            <AppText variant="heading" color={colors.textMuted} style={{ flex: 1 }}>
              Historial de alertas
            </AppText>
            <Icon
              name={showHistory ? 'chevron-down' : 'chevron-right'}
              size={18}
              color={colors.textMuted}
            />
          </Pressable>
        )}
        {(showHistory ? history : []).map((e, idx) => {
          const day = dayLabel(e.received_at);
          const showDay = idx === 0 || dayLabel(history[idx - 1]?.received_at ?? '') !== day;
          const open = expanded.has(e.id);
          return (
            <View key={e.id} style={{ gap: space.xs }}>
              {showDay && (
                <AppText variant="caption" color={colors.textSubtle} style={styles.day}>
                  {day}
                </AppText>
              )}
              <Pressable
                onPress={() => toggle(e.id)}
                style={[styles.card, styles.historyRow]}
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                testID={`alert-${e.status}`}
              >
                <View style={styles.row}>
                  <AppText variant="caption" color={colors.textSubtle} style={styles.histTime}>
                    {timeOf(e.received_at)}
                  </AppText>
                  <AppText variant="body" style={{ flex: 1 }} numberOfLines={1}>
                    {personName(e.protected_person_id)} ·{' '}
                    {closedLabel(e, family, data?.updates ?? [])}
                  </AppText>
                  <AppText variant="caption" color={colors.textSubtle}>
                    {open ? '▲' : '▼'}
                  </AppText>
                </View>
                {open && <Timeline e={e} feed={data} family={family} client={client} />}
              </Pressable>
            </View>
          );
        })}
        {showHistory && data && data.events.length >= limit && (
          <Button
            label="Ver más"
            kind="secondary"
            testID="alerts-more"
            onPress={() => setLimit((l) => l + PAGE)}
          />
        )}
        <AppText variant="caption" color={colors.textSubtle} style={{ textAlign: 'center' }}>
          CORA avisa a la familia; no avisa al 112.
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Pasos de la alerta y, plegados en «Detalles», los avisos push enviados a este teléfono. */
function Timeline({
  e,
  feed,
  family,
  client,
}: {
  e: SosEvent;
  feed: Feed | null | undefined;
  family: FamilyData;
  client: Client;
}) {
  const [details, setDetails] = useState(false);
  const updates = feed?.updates.filter((u) => u.sos_event_id === e.id) ?? [];
  const pushes = feed?.inbox.filter((i) => i.sos_event_id === e.id).reverse() ?? [];
  return (
    <View style={styles.timeline}>
      {updates.map((u) => (
        <View key={u.id} style={styles.row}>
          <AppText variant="caption" color={colors.textSubtle} style={styles.time}>
            {timeOf(u.created_at)}
          </AppText>
          <AppText
            variant="caption"
            color={u.event_type.startsWith('escalated') ? colors.sosText : colors.text}
            style={{ flex: 1 }}
          >
            {updateLabel(u, family.members)}
          </AppText>
        </View>
      ))}
      <Pressable
        onPress={() => setDetails((d) => !d)}
        accessibilityRole="button"
        accessibilityState={{ expanded: details }}
        style={styles.detailsBtn}
        testID="alert-details"
      >
        <AppText variant="caption" color={colors.textMuted}>
          {details ? 'Ocultar detalles ▲' : 'Detalles de los avisos ▼'}
        </AppText>
      </Pressable>
      {details && <SosTimingLines client={client} alertId={e.id} />}
      {details &&
        pushes.map((i) => (
          <View key={i.id} style={styles.row}>
            <AppText variant="caption" color={colors.textSubtle} style={styles.time}>
              {timeOf(i.delivered_at ?? i.created_at)}
            </AppText>
            <AppText variant="caption" color={colors.textMuted} style={{ flex: 1 }}>
              {pushLabel(i)}
            </AppText>
          </View>
        ))}
    </View>
  );
}

type SosTiming = {
  pressed_at: string;
  received_at: string;
  source: 'widget' | 'button' | null;
  sent_at: string | null;
  receipts: { name: string; device: string; received_at: string }[];
};

/** «+1,6 s» desde un instante de referencia. */
export function secondsAfter(from: string, to: string): string {
  const s = (Date.parse(to) - Date.parse(from)) / 1000;
  return `${s >= 0 ? '+' : '−'}${Math.abs(s).toLocaleString('es-ES', { maximumFractionDigits: 1 })} s`;
}

/** Cuánto tardó cada paso del SOS: pulsación, servidor, Google y cada teléfono (0.6.0). */
function SosTimingLines({ client, alertId }: { client: Client; alertId: string }) {
  const [t, setT] = useState<SosTiming | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    client
      .rpc<SosTiming>('sos_timing', { p_alert_id: alertId })
      .then((r) => alive && setT(r))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [client, alertId]);
  if (failed)
    return (
      <AppText variant="caption" color={colors.textSubtle}>
        Tiempos: no disponibles
      </AppText>
    );
  if (!t) return null;
  const src =
    t.source === 'widget' ? 'widget' : t.source === 'button' ? 'botón' : 'origen desconocido';
  const lines = [
    `Pulsado a las ${timeOf(t.pressed_at)} (${src}, reloj de su móvil)`,
    `Llegó al servidor ${secondsAfter(t.pressed_at, t.received_at)}`,
    t.sent_at
      ? `Enviado a Google ${secondsAfter(t.received_at, t.sent_at)}`
      : 'Aún no enviado a Google',
    ...t.receipts.map(
      (r) => `Recibido en ${r.device} (${r.name}) ${secondsAfter(t.received_at, r.received_at)}`,
    ),
  ];
  if (t.receipts.length === 0) lines.push('Ningún teléfono ha confirmado la llegada');
  return (
    <View style={{ gap: 2 }} testID="sos-timing">
      <AppText variant="caption" color={colors.text}>
        Tiempos del aviso
      </AppText>
      {lines.map((l) => (
        <AppText key={l} variant="caption" color={colors.textMuted}>
          {l}
        </AppText>
      ))}
    </View>
  );
}

/** Resumen de una alerta cerrada, en una línea. */
function closedLabel(e: SosEvent, family: FamilyData, updates: SosUpdate[]): string {
  if (e.status === 'cancelled') return 'Cancelada: estaba bien';
  const by = updates.find((u) => u.sos_event_id === e.id && u.event_type === 'resolved');
  const who = by?.actor_user_id ? firstName(nameOf(family.members, by.actor_user_id)) : null;
  if (e.outcome === 'false_alarm') return who ? `Falsa alarma · ${who}` : 'Falsa alarma';
  return who ? `Resuelta por ${who}` : 'Resuelta';
}

/** «Hoy», «Ayer» o la fecha («8 dic»). */
export function dayLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(now) - start(d)) / 86_400_000);
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Ayer';
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

/** Estado honesto del aviso push en ESTE teléfono. */
function pushLabel(i: InboxItem): string {
  const what = i.reason === 'sos_created' ? 'Aviso' : 'Reaviso';
  if (i.delivered_at) {
    const secs = Math.max(
      0,
      Math.round((Date.parse(i.delivered_at) - Date.parse(i.created_at)) / 1000),
    );
    return `${what} recibido en tu móvil (${secs} s)`;
  }
  const result = i.notification_attempts[0]?.result;
  if (result === 'provider_accepted') return `${what} enviado a tu móvil, sin confirmar`;
  if (result === 'no_push_token') return `${what}: tu móvil no tiene avisos activados`;
  if (result === 'provider_failed') return `${what}: Google no pudo enviarlo`;
  if (result === 'simulated_accepted') return `${what} simulado (entorno local)`;
  if (result === 'skipped_alert_closed') return `${what} no enviado: la alerta ya estaba atendida`;
  if (i.status === 'pending') return `${what}: enviando…`;
  return `${what}: no enviado`;
}

/** Dónde está la persona protegida (última posición conocida) y cómo llegar. */
function LocationLine({
  loc,
  active,
  since,
}: {
  loc: LocationSample | undefined;
  active: boolean;
  /** 0.8.2: hora del SOS. Si la posición es anterior, se dice que se busca una nueva. */
  since?: string;
}) {
  if (!loc)
    return (
      <AppText variant="body" color={colors.textMuted} testID="alert-location">
        {since ? 'Buscando su posición…' : 'Ubicación: todavía no disponible'}
      </AppText>
    );
  const stale = isStale(loc.recorded_at);
  const beforeSos =
    !!since && new Date(loc.recorded_at).getTime() < new Date(since).getTime() - 60_000;
  return (
    <View style={{ gap: space.sm }}>
      {beforeSos && (
        <AppText variant="body" color={colors.amberText} testID="alert-location-searching">
          Buscando posición nueva…
        </AppText>
      )}
      <AppText
        variant="body"
        color={stale || beforeSos ? colors.amberText : colors.turquoiseText}
        testID="alert-location"
      >
        Ubicación de las {timeOf(loc.recorded_at)} · {describeAge(loc.recorded_at)}
        {loc.accuracy_m ? ` · ±${Math.round(loc.accuracy_m)} m` : ''}
        {loc.battery_pct != null ? ` · batería ${loc.battery_pct}%` : ''}
      </AppText>
      {active && (
        <Button
          label="Cómo llegar"
          kind="secondary"
          onPress={() =>
            void Linking.openURL(
              `https://www.google.com/maps/dir/?api=1&destination=${loc.lat},${loc.lon}`,
            )
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ivory },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
  },
  list: { padding: space.lg, gap: space.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
  },
  cardUrgent: { borderWidth: 2, borderColor: colors.sos },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  titleCol: { flex: 1, minWidth: 0, gap: 4 },
  pill: { alignSelf: 'flex-start', maxWidth: '100%' },
  timeline: {
    gap: 4,
    borderLeftWidth: 2,
    borderLeftColor: colors.divider,
    paddingLeft: space.md,
    marginVertical: space.xs,
  },
  time: { width: 64 },
  section: { marginTop: space.sm },
  calm: { backgroundColor: colors.turquoiseSoft },
  historyToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: space.xs,
  },
  historyRow: { paddingVertical: space.md },
  histTime: { width: 48 },
  day: { marginTop: space.xs, marginLeft: space.xs },
  detailsBtn: { minHeight: 32, justifyContent: 'center' },
  toast: {
    marginHorizontal: space.lg,
    marginTop: space.md,
    backgroundColor: colors.deepBlue,
    borderRadius: radius.md,
    padding: space.md,
    gap: 2,
  },
});

import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, type Client } from '../../../backend/api';
import { errorMessage, nameOf, statusLabel, timeOf, updateLabel } from '../../../backend/labels';
import type { InboxItem, SosEvent, SosUpdate } from '../../../backend/types';
import { usePolling } from '../../../backend/usePolling';
import { FullScreenBanner } from '../../../push/FullScreenBanner';
import { describeAge, isStale } from '../../../domain/location';
import { colors, radius, shadow, space } from '../../../theme/tokens';
import { Button, ErrorText } from '../../../ui/forms';
import { AppText, StatusPill } from '../../../ui/primitives';
import type { LocationSample } from './MapaLiveScreen';
import type { FamilyData } from './useFamily';

type Feed = {
  events: SosEvent[];
  updates: SosUpdate[];
  inbox: InboxItem[];
  locations: LocationSample[];
};

const reasonLabel: Record<InboxItem['reason'], string> = {
  sos_created: 'Nueva alerta SOS',
  escalation_first: 'Reaviso: nadie ha confirmado la alerta (2 min)',
  escalation_admin: 'Aviso al administrador: sin confirmar (5 min)',
};

export function AlertasLiveScreen({ client, family }: { client: Client; family: FamilyData }) {
  const ws = family.workspace?.id ?? '';
  const load = useCallback(async (): Promise<Feed> => {
    const events = await client.select<SosEvent>(
      'sos_events',
      `workspace_id=eq.${ws}&order=received_at.desc&limit=10`,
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
        'select=id,sos_event_id,reason,status,created_at,delivered_at,notification_attempts(result,attempted_at)&order=created_at.desc&limit=20',
      ),
      client.rpc<LocationSample[]>('latest_locations', {}).catch(() => []),
    ]);
    return { events, updates, inbox, locations };
  }, [client, ws]);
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
  const personName = (id: string) =>
    family.protectedPeople.find((p) => p.id === id)?.display_name ?? 'Persona protegida';

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <AppText variant="display">Alertas</AppText>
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
        <FullScreenBanner />
        {error ? <ErrorText>{errorMessage(error)}</ErrorText> : null}
        <ErrorText>{actionError}</ErrorText>
        {data && data.events.length === 0 && (
          <View style={styles.card}>
            <AppText variant="bodyRegular" color={colors.textMuted}>
              No hay alertas. Cuando la persona protegida pulse SOS en su teléfono aparecerá aquí.
            </AppText>
          </View>
        )}
        {data?.events.map((e) => {
          const st = statusLabel(e, family.members);
          const updates = data.updates.filter((u) => u.sos_event_id === e.id);
          const canResolve =
            e.status === 'accepted' && (e.accepted_by === me?.user_id || me?.role === 'admin');
          return (
            <View
              key={e.id}
              style={[styles.card, e.status === 'received' && styles.cardUrgent]}
              testID={`alert-${e.status}`}
            >
              <View style={styles.row}>
                <AppText variant="title" style={{ flex: 1 }}>
                  SOS · {personName(e.protected_person_id)}
                </AppText>
                <StatusPill tone={st.tone} label={st.text} />
              </View>
              <AppText variant="body" color={colors.textMuted}>
                Recibida a las {timeOf(e.received_at)}
                {e.press_count > 1 ? ` · ${e.press_count} pulsaciones` : ''}
              </AppText>
              <LocationLine
                loc={data.locations.find((l) => l.protected_person_id === e.protected_person_id)}
                active={e.status === 'received' || e.status === 'accepted'}
              />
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
                {data.inbox
                  .filter((i) => i.sos_event_id === e.id)
                  .reverse()
                  .map((i) => (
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
        <AppText variant="caption" color={colors.textSubtle} style={{ textAlign: 'center' }}>
          CORA avisa a la familia; no avisa al 112.
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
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
function LocationLine({ loc, active }: { loc: LocationSample | undefined; active: boolean }) {
  if (!loc)
    return (
      <AppText variant="body" color={colors.textMuted}>
        Ubicación: todavía no disponible
      </AppText>
    );
  const stale = isStale(loc.recorded_at);
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="body" color={stale ? colors.amberText : colors.turquoiseText}>
        {stale ? 'Última posición conocida' : 'Ubicación actual'} · {describeAge(loc.recorded_at)}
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
  timeline: {
    gap: 4,
    borderLeftWidth: 2,
    borderLeftColor: colors.divider,
    paddingLeft: space.md,
    marginVertical: space.xs,
  },
  time: { width: 64 },
  toast: {
    marginHorizontal: space.lg,
    marginTop: space.md,
    backgroundColor: colors.deepBlue,
    borderRadius: radius.md,
    padding: space.md,
    gap: 2,
  },
});

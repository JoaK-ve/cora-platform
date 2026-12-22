import { useCallback } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import type { Client } from '../../../backend/api';
import { usePolling } from '../../../backend/usePolling';
import { describeAge, isStale } from '../../../domain/location';
import { shortTime } from '../../../domain/medication';
import { initialsOf } from '../../../domain/names';
import { todaySummary, type PromptRow } from '../../../domain/wellbeing';
import { photoUri } from '../../../media/pickPhoto';
import { colors, radius, shadow, space } from '../../../theme/tokens';
import { Button } from '../../../ui/forms';
import { Icon } from '../../../ui/Icon';
import { AppText, Avatar, StatusPill, type Tone } from '../../../ui/primitives';
import type { LocationSample } from './MapaLiveScreen';
import { canSeeLocation, type FamilyData } from './useFamily';

type LateDose = { protected_person_id: string; local_time: string };
type Feed = {
  latest: LocationSample[];
  prompts: (PromptRow & { protected_person_id: string })[];
  /** Tomas de las últimas 12 h sin confirmar a tiempo (0.9.0), la más reciente primero. */
  late: LateDose[];
};

/** Más de esto sin posición = «sin señal» (igual que el aviso del servidor). */
const OFFLINE_MS = 60 * 60_000;

/**
 * Inicio (0.8.0): una tarjeta por persona protegida para saber en 3 segundos si está bien:
 * estado, dónde está, la respuesta de hoy al «¿Estás bien?» y la batería.
 */
export function PeopleSummary({
  client,
  family,
  onOpenMap,
}: {
  client: Client;
  family: FamilyData;
  onOpenMap: (personId: string) => void;
}) {
  const ws = family.workspace?.id ?? '';
  const seeLoc = canSeeLocation(family);
  const load = useCallback(async (): Promise<Feed> => {
    const since = new Date(Date.now() - 36 * 3600_000).toISOString();
    const [latest, prompts, late] = await Promise.all([
      seeLoc
        ? client.rpc<LocationSample[]>('latest_locations', {}).catch(() => [])
        : Promise.resolve([] as LocationSample[]),
      client
        .select<PromptRow & { protected_person_id: string }>(
          'wellbeing_prompts',
          `workspace_id=eq.${ws}&asked_at=gte.${since}&select=protected_person_id,asked_at,answered_at,answer,missed_at,manual&order=asked_at.desc&limit=50`,
        )
        .catch(() => []),
      client
        .select<LateDose>(
          'medication_doses',
          `workspace_id=eq.${ws}&missed_at=not.is.null&taken_at=is.null&due_at=gte.${new Date(Date.now() - 12 * 3600_000).toISOString()}&select=protected_person_id,local_time&order=due_at.desc&limit=50`,
        )
        .catch(() => []),
    ]);
    return { latest, prompts, late };
  }, [client, ws, seeLoc]);
  const { data } = usePolling(load, 15_000);
  const now = new Date();

  return (
    <View style={{ gap: space.md }}>
      {family.protectedPeople.map((p) => {
        const sos = family.recentSos.find(
          (e) =>
            e.protected_person_id === p.id && (e.status === 'received' || e.status === 'accepted'),
        );
        const loc = data?.latest.find((l) => l.protected_person_id === p.id);
        const today = todaySummary(
          (data?.prompts ?? []).filter((x) => x.protected_person_id === p.id),
          now,
        );
        const late = data?.late.find((d) => d.protected_person_id === p.id);
        const linked = family.devices.some((d) => d.protected_person_id === p.id && !d.revoked_at);
        const offline =
          seeLoc && loc ? now.getTime() - new Date(loc.recorded_at).getTime() > OFFLINE_MS : false;
        const lowBattery = loc?.battery_pct != null && loc.battery_pct <= 20;
        let tone: Tone = 'ok';
        let label = 'Está bien';
        if (sos) {
          tone = 'urgent';
          label = 'SOS activo';
        } else if (today?.tone === 'urgent') {
          tone = 'urgent';
          label = 'Pide ayuda';
        } else if (!linked) {
          tone = 'neutral';
          label = 'Sin móvil';
        } else if (offline) {
          tone = 'neutral';
          label = 'Sin señal';
        } else if (today?.tone === 'attention') {
          tone = 'attention';
          label = today.text.startsWith('No contestó') ? 'No contestó' : 'Esperando';
        } else if (lowBattery) {
          tone = 'attention';
          label = 'Batería baja';
        }
        return (
          <View
            key={p.id}
            style={[styles.card, shadow.card, tone === 'urgent' && styles.urgent]}
            testID={`person-card-${p.display_name}`}
          >
            <View style={styles.head}>
              <Avatar
                initials={initialsOf(p.display_name)}
                tint={colors.deepBlue}
                size={52}
                uri={photoUri(family.avatars[`p:${p.id}`])}
              />
              <View style={{ flex: 1 }}>
                <AppText variant="title" numberOfLines={1}>
                  {p.display_name}
                </AppText>
                <AppText variant="caption" color={colors.textMuted}>
                  Persona protegida
                </AppText>
              </View>
              <StatusPill tone={tone} label={label} />
            </View>
            <View style={{ gap: space.xs }}>
              <Line icon="pin" muted={!loc || isStale(loc.recorded_at, now.getTime())}>
                {!seeLoc
                  ? 'Ubicación: sin permiso para verla'
                  : loc
                    ? `${isStale(loc.recorded_at, now.getTime()) ? 'Última posición' : 'Ubicación al día'} · ${describeAge(loc.recorded_at, now.getTime())}`
                    : 'Todavía sin ubicación'}
              </Line>
              <Line icon="check" muted={!today} tone={today?.tone}>
                {today?.text ?? 'Hoy aún no se le ha preguntado «¿Estás bien?»'}
              </Line>
              {late && (
                <Line icon="bell" tone="attention">
                  {`Medicación de las ${shortTime(late.local_time)} sin confirmar`}
                </Line>
              )}
              {loc?.battery_pct != null && (
                <Line
                  icon="battery"
                  muted={!lowBattery}
                  tone={lowBattery ? 'attention' : undefined}
                >
                  {`Batería ${loc.battery_pct} %`}
                </Line>
              )}
            </View>
            <View style={styles.actions}>
              {p.phone ? (
                <View style={{ flex: 1 }}>
                  <Button
                    label="Llamar"
                    onPress={() => void Linking.openURL(`tel:${p.phone ?? ''}`)}
                  />
                </View>
              ) : null}
              {seeLoc && (
                <View style={{ flex: 1 }}>
                  <Button
                    label="Ver en el mapa"
                    kind="secondary"
                    testID={`person-map-${p.display_name}`}
                    onPress={() => onOpenMap(p.id)}
                  />
                </View>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Line({
  icon,
  children,
  muted,
  tone,
}: {
  icon: 'pin' | 'check' | 'battery' | 'bell';
  children: string;
  muted?: boolean;
  tone?: 'ok' | 'attention' | 'urgent';
}) {
  const color =
    tone === 'urgent'
      ? colors.sosText
      : tone === 'attention'
        ? colors.amberText
        : tone === 'ok'
          ? colors.turquoiseText
          : muted
            ? colors.textMuted
            : colors.text;
  return (
    <View style={styles.line}>
      <Icon name={icon} size={18} color={color} />
      <AppText variant="body" color={color} style={{ flex: 1 }}>
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
  },
  urgent: { borderWidth: 2, borderColor: colors.sos },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  actions: { flexDirection: 'row', gap: space.sm },
});

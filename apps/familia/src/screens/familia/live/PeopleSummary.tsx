import { useCallback } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import type { Client } from '../../../backend/api';
import { usePolling } from '../../../backend/usePolling';
import { describeAge, isStale, placeName } from '../../../domain/location';
import {
  addDays,
  homeSlots,
  joinAnd,
  localNow,
  shortTime,
  sinceSlot,
  type DoseRow,
  type HomeSlot,
  type Medication,
} from '../../../domain/medication';
import { initialsOf } from '../../../domain/names';
import { todaySummary, type PromptRow } from '../../../domain/wellbeing';
import { photoUri } from '../../../media/pickPhoto';
import { colors, radius, shadow, space } from '../../../theme/tokens';
import { Button } from '../../../ui/forms';
import { Icon } from '../../../ui/Icon';
import { AppText, Avatar, StatusPill, type Tone } from '../../../ui/primitives';
import type { LocationSample } from './MapaLiveScreen';
import { canSeeLocation, type FamilyData } from './useFamily';
import type { SafeZone } from './ZonesPanel';

type Owned = { protected_person_id: string };
type Feed = {
  latest: LocationSample[];
  zones: SafeZone[];
  prompts: (PromptRow & Owned)[];
  meds: (Medication & Owned)[];
  doses: (DoseRow & Owned)[];
  clocks: (Owned & { time_zone: string })[];
};

/** Más de esto sin posición = «sin señal» (igual que el aviso del servidor). */
const OFFLINE_MS = 60 * 60_000;

/**
 * Inicio (0.8.0, rehecho en 0.10.0): una tarjeta por persona protegida para saber en 3 segundos si
 * está bien: estado, dónde está, la respuesta de hoy al «¿Estás bien?» y las tomas de hoy.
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
    // Desde anteayer (UTC): cubre «ayer» y «hoy» en cualquier zona horaria.
    const day = addDays(new Date().toISOString().slice(0, 10), -2);
    const [latest, zones, prompts, meds, doses, clocks] = await Promise.all([
      seeLoc
        ? client.rpc<LocationSample[]>('latest_locations', {}).catch(() => [])
        : Promise.resolve([] as LocationSample[]),
      seeLoc
        ? client.select<SafeZone>('safe_zones', `workspace_id=eq.${ws}`).catch(() => [])
        : Promise.resolve([] as SafeZone[]),
      client
        .select<PromptRow & Owned>(
          'wellbeing_prompts',
          `workspace_id=eq.${ws}&asked_at=gte.${since}&select=protected_person_id,asked_at,answered_at,answer,missed_at,manual&order=asked_at.desc&limit=50`,
        )
        .catch(() => []),
      client.select<Medication & Owned>(
        'medications',
        `workspace_id=eq.${ws}&deleted_at=is.null&enabled=is.true&select=protected_person_id,id,name,dose,times,days,enabled,paused_until,starts_on,ends_on,updated_at`,
      ),
      client.select<DoseRow & Owned>(
        'medication_doses',
        `workspace_id=eq.${ws}&local_date=gte.${day}&select=protected_person_id,medication_id,name,dose,local_date,local_time,taken_at,missed_at&order=due_at.desc&limit=500`,
      ),
      client.select<Owned & { time_zone: string }>(
        'medication_clocks',
        `workspace_id=eq.${ws}&select=protected_person_id,time_zone`,
      ),
    ]);
    return { latest, zones, prompts, meds, doses, clocks };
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
        const mine = (x: Owned) => x.protected_person_id === p.id;
        const tz = data?.clocks.find(mine)?.time_zone;
        const local = localNow(now, tz);
        const slots = homeSlots(
          data?.meds.filter(mine) ?? [],
          data?.doses.filter(mine) ?? [],
          local,
        );
        const missing = slots.filter((s) => s.status === 'missed').length;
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
        } else if (!data) {
          // Sin datos todavía (o sin conexión al abrir): no se afirma que esté bien.
          tone = 'neutral';
          label = 'Cargando…';
        } else if (!linked) {
          tone = 'neutral';
          label = 'Sin móvil';
        } else if (offline) {
          tone = 'neutral';
          label = 'Sin señal';
        } else if (today?.tone === 'attention') {
          tone = 'attention';
          label = today.text.startsWith('No contestó') ? 'No contestó' : 'Esperando';
          if (missing > 0 && label === 'Esperando') label = missingLabel(missing);
        } else if (missing > 0) {
          tone = 'attention';
          label = missingLabel(missing);
        } else if (lowBattery) {
          tone = 'attention';
          label = 'Batería baja';
        }
        return (
          <View
            key={p.id}
            style={[
              styles.card,
              shadow.card,
              missing > 0 && styles.missing,
              tone === 'urgent' && styles.urgent,
            ]}
            testID={`person-card-${p.display_name}`}
          >
            <View style={styles.head}>
              <Avatar
                initials={initialsOf(p.display_name)}
                tint={colors.deepBlue}
                size={52}
                uri={photoUri(family.avatars[`p:${p.id}`])}
              />
              <AppText variant="title" numberOfLines={2} style={{ flex: 1 }}>
                {p.display_name}
              </AppText>
              <StatusPill tone={tone} label={label} style={{ alignSelf: 'center' }} />
            </View>
            <View style={{ gap: space.xs }}>
              <Line icon="pin" muted={!loc || isStale(loc.recorded_at, now.getTime())}>
                {!seeLoc
                  ? 'Ubicación: sin permiso para verla'
                  : loc
                    ? [
                        isStale(loc.recorded_at, now.getTime())
                          ? 'Última posición'
                          : (placeName(loc, data?.zones.filter(mine) ?? []) ?? 'Ubicación al día'),
                        describeAge(loc.recorded_at, now.getTime()),
                        loc.battery_pct != null && !lowBattery && `batería ${loc.battery_pct} %`,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : 'Todavía sin ubicación'}
              </Line>
              <Line icon="check" muted={!today} tone={today?.tone}>
                {today?.text ?? 'Hoy aún no se le ha preguntado «¿Estás bien?»'}
              </Line>
              {loc && lowBattery && (
                <Line icon="battery" tone="attention">
                  {`Batería baja: ${loc.battery_pct} %`}
                </Line>
              )}
            </View>
            {slots.length > 0 && <Doses slots={slots} local={local} tz={tz} />}
            {missing > 0 && (
              <AppText variant="body" color={colors.textMuted}>
                Puede que la haya tomado sin tocar el móvil. Llama para comprobarlo.
              </AppText>
            )}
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

const missingLabel = (n: number) => (n === 1 ? 'Falta una toma' : `Faltan ${n} tomas`);

/** «Medicación de hoy»: una fila por hora; la que falta, en ámbar. */
function Doses({
  slots,
  local,
  tz,
}: {
  slots: HomeSlot[];
  local: { date: string; time: string };
  tz: string | undefined;
}) {
  const today = slots.filter((s) => s.date === local.date);
  return (
    <View style={styles.doses} testID="home-doses">
      <View style={[styles.doseRow, { minHeight: 0, paddingTop: space.sm }]}>
        <AppText variant="caption" color={colors.textMuted} style={{ flex: 1 }}>
          Medicación de hoy
        </AppText>
        {today.length > 0 && (
          <AppText variant="caption" color={colors.textMuted}>
            {`${today.filter((s) => s.status === 'taken').length} de ${today.length}`}
          </AppText>
        )}
      </View>
      {slots.map((s, k) => {
        const missed = s.status === 'missed';
        const text =
          s.status === 'taken'
            ? s.takenAt
              ? `✓ Tomada\na las ${shortTime(localNow(new Date(s.takenAt), tz).time)}`
              : '✓ Tomada'
            : missed
              ? `Sin confirmar\ndesde hace ${sinceSlot(s.date, s.time, local).text}`
              : s.status === 'waiting'
                ? 'Esperando'
                : 'Más tarde';
        return (
          <View
            key={`${s.date} ${s.time}`}
            style={[styles.doseRow, k > 0 && styles.doseLine, missed && styles.doseMissed]}
            testID={`home-dose-${s.time}`}
          >
            <View style={styles.doseTime}>
              {s.date !== local.date && (
                <AppText variant="caption" color={colors.amberText}>
                  Ayer
                </AppText>
              )}
              <AppText variant="heading">{shortTime(s.time)}</AppText>
            </View>
            <AppText variant="body" style={{ flex: 1 }}>
              {joinAnd(s.names)}
            </AppText>
            <AppText
              variant="caption"
              style={{ textAlign: 'right' }}
              color={
                s.status === 'taken'
                  ? colors.turquoiseText
                  : s.status === 'upcoming'
                    ? colors.textMuted
                    : colors.amberText
              }
            >
              {text}
            </AppText>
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
  icon: 'pin' | 'check' | 'battery';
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
  missing: { borderWidth: 2, borderColor: colors.amber },
  doses: { backgroundColor: colors.ivory, borderRadius: radius.md, overflow: 'hidden' },
  doseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 46,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
  },
  doseLine: { borderTopWidth: 1, borderTopColor: colors.border },
  doseMissed: { backgroundColor: colors.amberSoft },
  doseTime: { width: 54 },
  urgent: { borderWidth: 2, borderColor: colors.sos },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  actions: { flexDirection: 'row', gap: space.sm },
});

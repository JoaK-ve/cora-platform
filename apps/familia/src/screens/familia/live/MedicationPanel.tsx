import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Client } from '../../../backend/api';
import { errorMessage } from '../../../backend/labels';
import {
  addDays,
  isPaused,
  joinAnd,
  localNow,
  medDays,
  medWeek,
  monthName,
  nearDate,
  shortTime,
  todaySlots,
  treatmentOf,
  weekday,
  type DoseRow,
  type DoseStatus,
  type MedDayMark,
  type Medication,
  type TodaySlot,
  type Treatment,
} from '../../../domain/medication';
import { ALL_DAYS, DAY_LONG, DAY_SHORT } from '../../../domain/wellbeing';
import { colors, radius, shadow, space } from '../../../theme/tokens';
import { Button, ErrorText } from '../../../ui/forms';
import { AppText } from '../../../ui/primitives';
import { Toggle } from '../../../ui/Toggle';
import type { MedFormRequest } from './MedicationForm';

const MARK: Record<MedDayMark, { sym: string; bg: string; fg: string; a11y: string }> = {
  ok: { sym: '✓', bg: colors.turquoiseSoft, fg: colors.turquoiseText, a11y: 'todo confirmado' },
  missed: { sym: '✗', bg: colors.amberSoft, fg: colors.amberText, a11y: 'algo sin confirmar' },
  waiting: { sym: '…', bg: colors.amberSoft, fg: colors.amberText, a11y: 'esperando' },
  none: { sym: '–', bg: colors.offlineSoft, fg: colors.textMuted, a11y: 'sin medicación' },
};
const STATUS_COLOR: Record<DoseStatus, string> = {
  taken: colors.turquoiseText,
  waiting: colors.amberText,
  missed: colors.amberText,
  upcoming: colors.textMuted,
};

function statusText(s: TodaySlot, tz: string | undefined): string {
  if (s.status === 'taken')
    return s.takenAt ? `Tomada ${shortTime(localNow(new Date(s.takenAt), tz).time)}` : 'Tomada';
  return { waiting: 'Esperando', missed: 'Sin confirmar', upcoming: 'Pendiente' }[s.status];
}

/**
 * «Medicación» en Cuidado: las tomas de hoy, los últimos 7 días y las pautas, agrupadas en «De por
 * vida», «Tratamientos» y «Terminados» (0.10.0). Las cambia el administrador; el resto las ve. Las
 * horas son las de la persona protegida.
 */
export function MedicationPanel({
  client,
  personId,
  personName,
  canEdit,
  version,
  onOpen,
}: {
  client: Client;
  personId: string;
  personName: string;
  canEdit: boolean;
  /** Cambia al guardar en el formulario: se vuelve a leer sin esperar. */
  version: number;
  onOpen: (request: MedFormRequest) => void;
}) {
  const [meds, setMeds] = useState<Medication[] | null>(null);
  const [doses, setDoses] = useState<DoseRow[]>([]);
  const [tz, setTz] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const since = addDays(new Date().toISOString().slice(0, 10), -8);
    const [m, d, [clock]] = await Promise.all([
      client.select<Medication>(
        'medications',
        `protected_person_id=eq.${personId}&deleted_at=is.null&select=id,name,dose,times,days,enabled,paused_until,starts_on,ends_on,updated_at&order=name.asc`,
      ),
      client.select<DoseRow>(
        'medication_doses',
        `protected_person_id=eq.${personId}&local_date=gte.${since}&select=medication_id,name,dose,local_date,local_time,taken_at,missed_at&order=due_at.desc&limit=1000`,
      ),
      client.select<{ time_zone: string }>(
        'medication_clocks',
        `protected_person_id=eq.${personId}&select=time_zone`,
      ),
    ]);
    setMeds(m);
    setDoses(d);
    setTz(clock?.time_zone);
  }, [client, personId]);
  useEffect(() => {
    const run = () => void load().catch(() => undefined);
    run();
    const id = setInterval(run, 15_000);
    return () => clearInterval(id);
  }, [load, version]);

  const toggle = async (id: string, on: boolean) => {
    setError(null);
    setBusy(true);
    try {
      await client.rpc('set_medication_state', { p_id: id, p_action: on ? 'on' : 'off' });
      await load().catch(() => undefined);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!meds)
    return (
      <AppText variant="bodyRegular" color={colors.textMuted}>
        Cargando…
      </AppText>
    );

  const now = localNow(new Date(), tz);
  const today = todaySlots(meds, doses, now);
  const rows = meds.map((m) => ({ m, t: treatmentOf(m, now.date) }));
  const forever = rows.filter((r) => !r.t);
  const treatments = rows.filter((r) => r.t && r.t.state !== 'ended');
  const ended = rows
    .filter((r): r is { m: Medication; t: Treatment } => r.t?.state === 'ended')
    .sort((a, b) => b.t.ends.localeCompare(a.t.ends));
  const row = ({ m, t }: { m: Medication; t: Treatment | null }, k: number) => (
    <View key={m.id} style={k > 0 && styles.divided}>
      <Toggle
        quiet
        label={m.name}
        detail={[
          m.dose,
          joinAnd(m.times.map(shortTime)),
          isPaused(m, now.date)
            ? `en pausa hasta el ${m.paused_until?.split('-').reverse().slice(0, 2).join('/')}`
            : t && m.days === ALL_DAYS
              ? ''
              : medDays(m.days),
        ]
          .filter(Boolean)
          .join(' · ')}
        value={m.enabled}
        disabled={!canEdit || busy}
        testID={`med-toggle-${m.name}`}
        onChange={(v) => void toggle(m.id, v)}
      />
      {t && (
        <View style={{ gap: space.xs }} testID={`med-progress-${m.name}`}>
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                { width: t.state === 'future' ? 0 : `${(100 * t.day) / t.total}%` },
              ]}
            />
          </View>
          <View style={styles.ends}>
            <AppText variant="caption" color={colors.turquoiseText}>
              {t.state === 'future'
                ? `Empieza el ${nearDate(t.starts, now.date)}`
                : `Día ${t.day} de ${t.total}`}
            </AppText>
            <AppText variant="caption" color={colors.turquoiseText}>
              Termina el {nearDate(t.ends, now.date)}
            </AppText>
          </View>
        </View>
      )}
      {canEdit && (
        <LinkButton
          label="Cambiar"
          a11y={`Cambiar ${m.name}`}
          testID={`med-edit-${m.name}`}
          onPress={() => onOpen({ med: m, repeat: false, today: now.date })}
        />
      )}
    </View>
  );

  return (
    <View style={styles.box} testID={`med-${personName}`}>
      {meds.length === 0 && (
        <View style={[styles.card, shadow.card]}>
          <AppText variant="bodyRegular" color={colors.textMuted}>
            Sin medicinas. Añade una y su móvil le avisará a la hora; si no confirma en 30 minutos,
            os avisamos.
          </AppText>
        </View>
      )}
      {(today.length > 0 || doses.length > 0) && (
        <Card title={today.length > 0 ? 'HOY' : 'ÚLTIMOS 7 DÍAS'}>
          {today.map((s) => (
            <View key={s.time} style={styles.slot} testID={`med-slot-${s.time}`}>
              <AppText variant="heading" style={styles.time}>
                {shortTime(s.time)}
              </AppText>
              <AppText variant="body" style={{ flex: 1 }}>
                {joinAnd(s.names)}
              </AppText>
              <AppText variant="caption" color={STATUS_COLOR[s.status]}>
                {statusText(s, tz)}
              </AppText>
            </View>
          ))}
          {doses.length > 0 && (
            <View style={styles.week}>
              {medWeek(doses, now.date).map((d) => (
                <View
                  key={d.date}
                  style={styles.weekCell}
                  accessible
                  accessibilityLabel={`${DAY_LONG[weekday(d.date)]}: ${MARK[d.mark].a11y}`}
                >
                  <View style={[styles.dot, { backgroundColor: MARK[d.mark].bg }]}>
                    <AppText variant="heading" color={MARK[d.mark].fg}>
                      {MARK[d.mark].sym}
                    </AppText>
                  </View>
                  <AppText variant="caption" color={colors.textMuted}>
                    {DAY_SHORT[weekday(d.date)]}
                  </AppText>
                </View>
              ))}
            </View>
          )}
        </Card>
      )}
      {forever.length > 0 && <Card title="DE POR VIDA">{forever.map(row)}</Card>}
      {treatments.length > 0 && <Card title="TRATAMIENTOS">{treatments.map(row)}</Card>}
      {ended.length > 0 && (
        <Card title="TERMINADOS">
          {ended.map(({ m, t }, k) => (
            <View
              key={m.id}
              style={[styles.ended, k > 0 && styles.divided]}
              testID={`med-ended-${m.name}`}
            >
              <View style={{ flex: 1 }}>
                <AppText variant="heading" color={colors.textMuted}>
                  {m.name}
                </AppText>
                <AppText variant="caption" color={colors.textMuted}>
                  Terminó el {Number(t.ends.slice(8))} de {monthName(t.ends)}
                </AppText>
              </View>
              {canEdit && (
                <LinkButton
                  label="Repetir"
                  a11y={`Repetir ${m.name}`}
                  testID={`med-repeat-${m.name}`}
                  onPress={() => onOpen({ med: m, repeat: true, today: now.date })}
                />
              )}
            </View>
          ))}
        </Card>
      )}
      <ErrorText>{error}</ErrorText>
      {canEdit ? (
        <Button
          label="Añadir medicina"
          kind="secondary"
          testID="med-add"
          onPress={() => onOpen({ med: null, repeat: false, today: now.date })}
        />
      ) : (
        <AppText variant="caption" color={colors.textMuted}>
          La medicación la cambia el administrador de la familia.
        </AppText>
      )}
    </View>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={[styles.card, shadow.card]}>
      <AppText variant="overline" color={colors.textMuted}>
        {title}
      </AppText>
      {children}
    </View>
  );
}

function LinkButton({
  label,
  a11y,
  testID,
  onPress,
}: {
  label: string;
  a11y: string;
  testID: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      testID={testID}
      style={styles.edit}
    >
      <AppText variant="heading" color={colors.turquoiseText}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
  },
  slot: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 32 },
  time: { width: 52 },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  weekCell: { alignItems: 'center', gap: 4 },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  divided: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: space.sm },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.turquoiseSoft, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.turquoise },
  ends: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  ended: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  edit: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});

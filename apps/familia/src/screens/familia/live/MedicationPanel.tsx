import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Client } from '../../../backend/api';
import { errorMessage } from '../../../backend/labels';
import {
  addDays,
  isPaused,
  localNow,
  medWeek,
  parseTimes,
  shortTime,
  todaySlots,
  weekday,
  type DoseRow,
  type DoseStatus,
  type MedDayMark,
  type Medication,
  type TodaySlot,
} from '../../../domain/medication';
import {
  ALL_DAYS,
  DAY_LONG,
  DAY_SHORT,
  daysLabel,
  hasDay,
  toggleDay,
} from '../../../domain/wellbeing';
import { colors, space } from '../../../theme/tokens';
import { Chips } from '../../../ui/Chips';
import { Button, ErrorText, Field } from '../../../ui/forms';
import { AppText } from '../../../ui/primitives';
import { Toggle } from '../../../ui/Toggle';

type Draft = { id: string | null; name: string; dose: string; times: string; days: number };
const EMPTY: Draft = { id: null, name: '', dose: '', times: '', days: ALL_DAYS };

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
 * «Medicación» en Cuidado (0.9.0): las tomas de hoy, los últimos 7 días y las pautas. Las cambia
 * el administrador; el resto las ve. Las horas son las de la persona protegida.
 */
export function MedicationPanel({
  client,
  personId,
  personName,
  canEdit,
}: {
  client: Client;
  personId: string;
  personName: string;
  canEdit: boolean;
}) {
  const [meds, setMeds] = useState<Medication[] | null>(null);
  const [doses, setDoses] = useState<DoseRow[]>([]);
  const [tz, setTz] = useState<string | undefined>(undefined);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const since = addDays(new Date().toISOString().slice(0, 10), -8);
    const [m, d, [clock]] = await Promise.all([
      client.select<Medication>(
        'medications',
        `protected_person_id=eq.${personId}&deleted_at=is.null&select=id,name,dose,times,days,enabled,paused_until,updated_at&order=name.asc`,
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
  }, [load]);

  const run = async (fn: () => Promise<unknown>): Promise<boolean> => {
    setError(null);
    setBusy(true);
    try {
      await fn();
      await load().catch(() => undefined);
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const setState = (id: string, action: 'on' | 'off' | 'pause' | 'delete', until?: string | null) =>
    run(() =>
      client.rpc('set_medication_state', { p_id: id, p_action: action, p_until: until ?? null }),
    );
  const open = (d: Draft | null) => {
    setDraft(d);
    setConfirmDelete(false);
    setError(null);
  };
  const save = async () => {
    if (!draft) return;
    const times = parseTimes(draft.times);
    if (!draft.name.trim()) return setError('Escribe el nombre de la medicina.');
    if (!times)
      return setError('Revisa las horas: por ejemplo «9:00» o «9:00, 21:00» (seis como mucho).');
    if (draft.days === 0) return setError('Elige al menos un día.');
    const current = meds?.find((m) => m.id === draft.id);
    const ok = await run(() =>
      client.rpc('save_medication', {
        p_protected_person_id: personId,
        p_id: draft.id,
        p_name: draft.name.trim(),
        p_dose: draft.dose.trim(),
        p_times: times,
        p_days: draft.days,
        p_enabled: current?.enabled ?? true,
      }),
    );
    if (ok) open(null);
  };

  if (!meds)
    return (
      <AppText variant="bodyRegular" color={colors.textMuted}>
        Cargando…
      </AppText>
    );

  const now = localNow(new Date(), tz);
  const today = todaySlots(meds, doses, now);
  const editing = draft?.id ? meds.find((m) => m.id === draft.id) : undefined;

  if (draft)
    return (
      <View style={styles.box} testID="med-form">
        <AppText variant="heading">{draft.id ? 'Cambiar medicina' : 'Nueva medicina'}</AppText>
        <Field
          label="Nombre (lo verá en su móvil)"
          value={draft.name}
          onChangeText={(v) => setDraft({ ...draft, name: v.slice(0, 60) })}
          placeholder="Pastilla de la tensión"
          autoCapitalize="sentences"
          testID="med-name"
        />
        <Field
          label="Cuánta (si quieres)"
          value={draft.dose}
          onChangeText={(v) => setDraft({ ...draft, dose: v.slice(0, 60) })}
          placeholder="1 pastilla"
          testID="med-dose"
        />
        <Field
          label="Horas, separadas por comas (24 h)"
          value={draft.times}
          onChangeText={(v) => setDraft({ ...draft, times: v })}
          placeholder="9:00, 21:00"
          testID="med-times"
        />
        <Chips
          equal
          items={DAY_SHORT.map((d, i) => ({ key: i, label: d, a11y: DAY_LONG[i] }))}
          selected={(i) => hasDay(draft.days, i)}
          onPick={(i) => setDraft({ ...draft, days: toggleDay(draft.days, i) })}
          testPrefix="med-day"
        />
        <AppText variant="caption" color={colors.textMuted}>
          Copia la pauta de su receta. CORA solo recuerda; no aconseja dosis.
        </AppText>
        <ErrorText>{error}</ErrorText>
        <Button label="Guardar" testID="med-save" disabled={busy} onPress={() => void save()} />
        <Button label="Cancelar" kind="secondary" onPress={() => open(null)} />
        {editing && (
          <>
            <Button
              label={isPaused(editing, now.date) ? 'Quitar pausa' : 'Pausar hasta mañana'}
              kind="secondary"
              testID="med-pause"
              disabled={busy}
              onPress={() =>
                void setState(
                  editing.id,
                  'pause',
                  isPaused(editing, now.date) ? null : addDays(now.date, 1),
                ).then((ok) => ok && open(null))
              }
            />
            <Button
              label={confirmDelete ? 'Sí, borrar esta medicina' : 'Borrar'}
              kind={confirmDelete ? 'urgent' : 'secondary'}
              testID="med-delete"
              disabled={busy}
              onPress={() =>
                confirmDelete
                  ? void setState(editing.id, 'delete').then((ok) => ok && open(null))
                  : setConfirmDelete(true)
              }
            />
          </>
        )}
      </View>
    );

  return (
    <View style={styles.box} testID={`med-${personName}`}>
      {meds.length === 0 && (
        <AppText variant="bodyRegular" color={colors.textMuted}>
          Sin medicinas. Añade una y su móvil le avisará a la hora; si no confirma en 30 minutos, os
          avisamos.
        </AppText>
      )}
      {today.length > 0 && (
        <View style={styles.today}>
          <AppText variant="overline" color={colors.textMuted}>
            HOY
          </AppText>
          {today.map((s) => (
            <View key={s.time} style={styles.slot} testID={`med-slot-${s.time}`}>
              <AppText variant="heading" style={styles.time}>
                {shortTime(s.time)}
              </AppText>
              <AppText variant="body" style={{ flex: 1 }}>
                {s.names.join(', ')}
              </AppText>
              <AppText variant="caption" color={STATUS_COLOR[s.status]}>
                {statusText(s, tz)}
              </AppText>
            </View>
          ))}
        </View>
      )}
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
      {meds.map((m) => (
        <View key={m.id} style={styles.med}>
          <Toggle
            label={m.name}
            detail={[
              m.dose,
              m.times.map(shortTime).join(', '),
              isPaused(m, now.date)
                ? `en pausa hasta el ${m.paused_until?.split('-').reverse().slice(0, 2).join('/')}`
                : daysLabel(m.days),
            ]
              .filter(Boolean)
              .join(' · ')}
            value={m.enabled}
            disabled={!canEdit || busy}
            testID={`med-toggle-${m.name}`}
            onChange={(v) => void setState(m.id, v ? 'on' : 'off')}
          />
          {canEdit && (
            <Pressable
              onPress={() =>
                open({
                  id: m.id,
                  name: m.name,
                  dose: m.dose,
                  times: m.times.map(shortTime).join(', '),
                  days: m.days,
                })
              }
              accessibilityRole="button"
              accessibilityLabel={`Cambiar ${m.name}`}
              testID={`med-edit-${m.name}`}
              style={styles.edit}
            >
              <AppText variant="heading" color={colors.turquoiseText}>
                Cambiar
              </AppText>
            </Pressable>
          )}
        </View>
      ))}
      <ErrorText>{error}</ErrorText>
      {canEdit ? (
        <Button
          label="Añadir medicina"
          kind="secondary"
          testID="med-add"
          onPress={() => open(EMPTY)}
        />
      ) : (
        <AppText variant="caption" color={colors.textMuted}>
          La medicación la cambia el administrador de la familia.
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.md },
  today: { gap: space.sm },
  slot: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 32 },
  time: { width: 52 },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  weekCell: { alignItems: 'center', gap: 4 },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  med: { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: space.sm },
  edit: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});

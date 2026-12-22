import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Client } from '../../../backend/api';
import { errorMessage } from '../../../backend/labels';
import {
  ALL_DAYS,
  DAY_LONG,
  DAY_SHORT,
  daysLabel,
  hasDay,
  lastSevenDays,
  nextAsk,
  toggleDay,
  type DayMark,
  type PromptRow,
} from '../../../domain/wellbeing';
import { colors, radius, space } from '../../../theme/tokens';
import { Chips } from '../../../ui/Chips';
import { Button, ErrorText, Field } from '../../../ui/forms';
import { AppText } from '../../../ui/primitives';
import { Toggle } from '../../../ui/Toggle';

function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

type Settings = {
  enabled: boolean;
  local_time: string;
  time_zone: string;
  response_minutes: number;
  days: number;
  paused_until: string | null;
};

const WAITS = [15, 30, 60];

/** Texto de la última pregunta: qué contestó y cuándo. */
export function lastAnswerLabel(p: PromptRow | undefined): string {
  if (!p) return 'Todavía no se ha preguntado.';
  const asked = timeOf(p.asked_at);
  if (p.answer === 'ok')
    return p.manual && p.answered_at === p.asked_at
      ? `Última: a las ${asked} avisó por su cuenta de que está bien.`
      : `Última: a las ${asked} contestó «Estoy bien» (${timeOf(p.answered_at ?? '')}).`;
  if (p.answer === 'help') return `Última: a las ${asked} contestó «Necesito ayuda».`;
  if (p.missed_at) return `Última: a las ${asked} no contestó.`;
  return `Preguntado a las ${asked}: esperando respuesta.`;
}

function ymdLocal(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const MARK: Record<DayMark, { sym: string; bg: string; fg: string; a11y: string }> = {
  ok: { sym: '✓', bg: colors.turquoiseSoft, fg: colors.turquoiseText, a11y: 'contestó bien' },
  help: { sym: '!', bg: colors.sosSoft, fg: colors.sosText, a11y: 'pidió ayuda' },
  missed: { sym: '✗', bg: colors.amberSoft, fg: colors.amberText, a11y: 'no contestó' },
  waiting: { sym: '…', bg: colors.amberSoft, fg: colors.amberText, a11y: 'esperando' },
  none: { sym: '–', bg: colors.offlineSoft, fg: colors.textMuted, a11y: 'no se preguntó' },
};

/**
 * «¿Estás bien?» (0.7.0; rediseño 0.8.0 en la pestaña Cuidado): interruptor a la vista, hora,
 * espera, días de la semana, pausa, «Preguntar ahora» y los últimos 7 días. Horario, interruptor y
 * pausa: solo el administrador. «Preguntar ahora»: cualquier familiar.
 */
export function WellbeingEditor({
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
  const [settings, setSettings] = useState<Settings | null>(null);
  const [prompts, setPrompts] = useState<PromptRow[]>([]);
  const [editing, setEditing] = useState(false);
  const [time, setTime] = useState('10:00');
  const [wait, setWait] = useState(30);
  const [days, setDays] = useState(ALL_DAYS);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    const since = new Date(Date.now() - 8 * 86_400_000).toISOString();
    const [[s], p] = await Promise.all([
      client.select<Settings>(
        'wellbeing_settings',
        `protected_person_id=eq.${personId}&select=enabled,local_time,time_zone,response_minutes,days,paused_until`,
      ),
      client.select<PromptRow>(
        'wellbeing_prompts',
        `protected_person_id=eq.${personId}&asked_at=gte.${since}&select=asked_at,answered_at,answer,missed_at,manual&order=asked_at.desc&limit=40`,
      ),
    ]);
    setSettings(s ?? null);
    setPrompts(p);
    if (s) {
      setTime(s.local_time.slice(0, 5));
      setWait(s.response_minutes);
      setDays(s.days);
    }
  }, [client, personId]);
  useEffect(() => {
    void load().catch(() => undefined);
    setEditing(false);
    setNote(null);
    setError(null);
  }, [load]);

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setError(null);
    setNote(null);
    try {
      await fn();
      if (ok) setNote(ok);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  const save = (enabled: boolean, v = { time, wait, days }) =>
    run(async () => {
      await client.rpc('save_wellbeing_schedule', {
        p_protected_person_id: personId,
        p_enabled: enabled,
        p_local_time: v.time.trim(),
        p_time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid',
        p_response_minutes: v.wait,
        p_days: v.days,
      });
      setEditing(false);
    });

  const on = settings?.enabled === true;
  const now = new Date();
  const today = ymdLocal(now);
  const paused = !!settings?.paused_until && settings.paused_until >= today;
  const askedToday = prompts.some((p) => !p.manual && ymdLocal(new Date(p.asked_at)) === today);
  const next = settings ? nextAsk(settings, now, askedToday) : null;
  const tomorrow = ymdLocal(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));

  return (
    <View style={styles.box} testID={`wellbeing-${personName}`}>
      <Toggle
        label="«¿Estás bien?» diario"
        detail="Su móvil le pregunta y, si no contesta, os avisamos"
        value={on}
        disabled={!canEdit}
        testID="wellbeing-toggle"
        onChange={(v) => (!v ? void save(false) : settings ? void save(true) : setEditing(true))}
      />
      <AppText
        variant="body"
        color={on ? colors.turquoiseText : colors.textMuted}
        testID="wellbeing-status"
      >
        {on && settings
          ? paused
            ? `En pausa hasta el ${settings.paused_until?.split('-').reverse().slice(0, 2).join('/')} incluido.`
            : next
              ? `Próxima pregunta: ${next}.`
              : 'Encendido, pero sin días elegidos.'
          : `Apagado. A ${personName} no se le preguntará hasta que lo enciendas.`}
      </AppText>

      {on && settings && !editing && (
        <View style={styles.grid}>
          <View style={styles.stat}>
            <AppText variant="overline" color={colors.textMuted}>
              HORA
            </AppText>
            <AppText variant="title">{settings.local_time.slice(0, 5)}</AppText>
          </View>
          <View style={styles.stat}>
            <AppText variant="overline" color={colors.textMuted}>
              SI NO CONTESTA EN
            </AppText>
            <AppText variant="title">{settings.response_minutes} min</AppText>
          </View>
          <AppText variant="caption" color={colors.textMuted} style={{ width: '100%' }}>
            Días: {daysLabel(settings.days)}
          </AppText>
        </View>
      )}

      {canEdit && on && !editing && (
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Button
              label="Cambiar horario"
              kind="secondary"
              testID="wellbeing-edit"
              onPress={() => setEditing(true)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label={paused ? 'Quitar pausa' : 'Pausar hasta mañana'}
              kind="secondary"
              testID="wellbeing-pause"
              onPress={() =>
                void run(() =>
                  client.rpc('pause_wellbeing', {
                    p_protected_person_id: personId,
                    p_until: paused ? null : tomorrow,
                  }),
                )
              }
            />
          </View>
        </View>
      )}

      {canEdit && editing && (
        <View style={{ gap: space.sm }}>
          <Field
            label="Hora (24 h, por ejemplo 10:00)"
            value={time}
            onChangeText={setTime}
            placeholder="10:00"
            testID="wellbeing-time"
          />
          <AppText variant="caption" color={colors.textMuted}>
            Si no contesta en:
          </AppText>
          <Chips
            items={WAITS.map((w) => ({ key: w, label: `${w} min` }))}
            selected={(w) => w === wait}
            onPick={setWait}
            testPrefix="wellbeing-wait"
          />
          <AppText variant="caption" color={colors.textMuted}>
            Días:
          </AppText>
          <Chips
            equal
            items={DAY_SHORT.map((d, i) => ({ key: i, label: d, a11y: DAY_LONG[i] }))}
            selected={(i) => hasDay(days, i)}
            onPick={(i) => setDays((m) => toggleDay(m, i))}
            testPrefix="wellbeing-day"
          />
          <ErrorText>{error}</ErrorText>
          <Button label="Guardar" testID="wellbeing-save" onPress={() => void save(true)} />
          <Button label="Cancelar" kind="secondary" onPress={() => setEditing(false)} />
        </View>
      )}

      {!editing && (
        <Button
          label="Preguntar ahora"
          testID="wellbeing-ask"
          onPress={() =>
            void run(async () => {
              const r = await client.rpc<{ already: boolean }>('ask_wellbeing_now', {
                p_protected_person_id: personId,
              });
              if (r.already) setNote('Ya tiene una pregunta sin contestar en su móvil.');
            }, `Preguntado. Su móvil le avisa ahora.`)
          }
        />
      )}
      {!editing && <ErrorText>{error}</ErrorText>}
      {note ? (
        <AppText variant="caption" color={colors.turquoiseText} testID="wellbeing-note">
          {note}
        </AppText>
      ) : null}

      {(settings || prompts.length > 0) && (
        <View style={styles.week}>
          <AppText variant="overline" color={colors.textMuted}>
            ÚLTIMOS 7 DÍAS
          </AppText>
          <View style={styles.weekRow}>
            {lastSevenDays(prompts, now).map((d, i) => (
              <View
                key={i}
                style={styles.weekCell}
                accessible
                accessibilityLabel={`${d.day}: ${MARK[d.mark].a11y}`}
              >
                <View style={[styles.dot, { backgroundColor: MARK[d.mark].bg }]}>
                  <AppText variant="heading" color={MARK[d.mark].fg}>
                    {MARK[d.mark].sym}
                  </AppText>
                </View>
                <AppText variant="caption" color={colors.textMuted}>
                  {d.day}
                </AppText>
              </View>
            ))}
          </View>
          <AppText variant="caption" color={colors.textMuted}>
            {lastAnswerLabel(prompts[0])}
          </AppText>
        </View>
      )}
      {!canEdit && (
        <AppText variant="caption" color={colors.textMuted}>
          El horario lo cambia el administrador de la familia.
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.md },
  row: { flexDirection: 'row', gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  stat: {
    flex: 1,
    minWidth: 120,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: space.md,
  },
  week: {
    gap: space.sm,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    paddingTop: space.md,
  },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  weekCell: { alignItems: 'center', gap: 4 },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});

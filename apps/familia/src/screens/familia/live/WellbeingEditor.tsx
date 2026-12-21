import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Client } from '../../../backend/api';
import { errorMessage } from '../../../backend/labels';

function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}
import { colors, radius, space } from '../../../theme/tokens';
import { Button, ErrorText, Field } from '../../../ui/forms';
import { AppText } from '../../../ui/primitives';

type Settings = {
  enabled: boolean;
  local_time: string;
  time_zone: string;
  response_minutes: number;
};
type Prompt = {
  asked_at: string;
  answered_at: string | null;
  answer: 'ok' | 'help' | null;
  missed_at: string | null;
};

const WAITS = [15, 30, 60];

/** Texto de la última pregunta: qué contestó y cuándo. */
export function lastAnswerLabel(p: Prompt | undefined): string {
  if (!p) return 'Todavía no se ha preguntado.';
  const asked = timeOf(p.asked_at);
  if (p.answer === 'ok')
    return `Última: a las ${asked} contestó «Estoy bien» (${timeOf(p.answered_at ?? '')}).`;
  if (p.answer === 'help') return `Última: a las ${asked} contestó «Necesito ayuda».`;
  if (p.missed_at) return `Última: a las ${asked} no contestó.`;
  return `Preguntado a las ${asked}: esperando respuesta.`;
}

/**
 * «¿Estás bien?» diario (0.7.0): a una hora fija el móvil de la persona protegida pregunta; si no
 * contesta en el tiempo elegido, la familia recibe un aviso. Lo configura el administrador.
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
  const [last, setLast] = useState<Prompt | undefined>();
  const [editing, setEditing] = useState(false);
  const [time, setTime] = useState('10:00');
  const [wait, setWait] = useState(30);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [s] = await client.select<Settings>(
      'wellbeing_settings',
      `protected_person_id=eq.${personId}&select=enabled,local_time,time_zone,response_minutes`,
    );
    const [p] = await client.select<Prompt>(
      'wellbeing_prompts',
      `protected_person_id=eq.${personId}&select=asked_at,answered_at,answer,missed_at&order=asked_at.desc&limit=1`,
    );
    setSettings(s ?? null);
    setLast(p);
    if (s) {
      setTime(s.local_time.slice(0, 5));
      setWait(s.response_minutes);
    }
  }, [client, personId]);
  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const save = async (enabled: boolean) => {
    setError(null);
    try {
      await client.rpc('save_wellbeing', {
        p_protected_person_id: personId,
        p_enabled: enabled,
        p_local_time: time.trim(),
        p_time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid',
        p_response_minutes: wait,
      });
      setEditing(false);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const on = settings?.enabled === true;
  return (
    <View style={styles.box} testID={`wellbeing-${personName}`}>
      <AppText variant="heading">«¿Estás bien?» diario</AppText>
      <AppText variant="body" color={colors.textMuted} testID="wellbeing-status">
        {on
          ? `Cada día a las ${settings.local_time.slice(0, 5)}. Si no contesta en ${settings.response_minutes} min, os avisamos.`
          : `Desactivado. Su móvil puede preguntarle cada día si está bien.`}
      </AppText>
      {settings && (
        <AppText variant="caption" color={colors.textMuted}>
          {lastAnswerLabel(last)}
        </AppText>
      )}
      {canEdit && !editing && (
        <View style={styles.row}>
          {/* 0.7.1: activar/desactivar a la vista (antes «Desactivar» estaba dentro de «Cambiar hora»). */}
          <Pressable
            onPress={() => (on ? void save(false) : settings ? void save(true) : setEditing(true))}
            style={[styles.switch, on && styles.switchOn]}
            accessibilityRole="switch"
            accessibilityState={{ checked: on }}
            testID="wellbeing-toggle"
          >
            <AppText variant="heading" color={on ? colors.surface : colors.text}>
              {on ? 'Activado' : 'Desactivado'}
            </AppText>
          </Pressable>
          {on && (
            <Button
              label="Cambiar hora"
              kind="secondary"
              testID="wellbeing-edit"
              onPress={() => setEditing(true)}
            />
          )}
        </View>
      )}
      <ErrorText>{!editing ? error : null}</ErrorText>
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
          <View style={styles.row}>
            {WAITS.map((w) => (
              <Pressable
                key={w}
                onPress={() => setWait(w)}
                style={[styles.chip, wait === w && styles.chipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: wait === w }}
                testID={`wellbeing-wait-${w}`}
              >
                <AppText variant="caption" color={wait === w ? colors.surface : colors.text}>
                  {w} min
                </AppText>
              </Pressable>
            ))}
          </View>
          <ErrorText>{error}</ErrorText>
          <Button label="Guardar" testID="wellbeing-save" onPress={() => void save(true)} />
          <Button label="Cancelar" kind="secondary" onPress={() => setEditing(false)} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    paddingTop: space.md,
    marginTop: space.sm,
  },
  row: { flexDirection: 'row', gap: space.sm, alignItems: 'center', flexWrap: 'wrap' },
  switch: {
    paddingHorizontal: space.lg,
    paddingVertical: space.sm + 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surface,
  },
  switchOn: { backgroundColor: colors.turquoise, borderColor: colors.turquoise },
  chip: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    minHeight: 40,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.deepBlue, borderColor: colors.deepBlue },
});

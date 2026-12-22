import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Client } from '../../../backend/api';
import { errorMessage } from '../../../backend/labels';
import { colors, radius, space } from '../../../theme/tokens';
import { ErrorText } from '../../../ui/forms';
import { AppText } from '../../../ui/primitives';
import { Toggle } from '../../../ui/Toggle';

type Topic = 'wellbeing' | 'medication' | 'zones' | 'device';
const TOPICS: { key: Topic; label: string; detail: string }[] = [
  { key: 'wellbeing', label: 'Sin respuesta a «¿Estás bien?»', detail: 'Y cuando contesta tarde' },
  {
    key: 'medication',
    label: 'Medicación sin confirmar',
    detail: 'Y cuando la confirma tarde',
  },
  { key: 'zones', label: 'Entra o sale de una zona', detail: 'Casa, centro de día…' },
  { key: 'device', label: 'Su móvil', detail: 'Batería baja, sin señal y cuando vuelve' },
];

/**
 * «Mis notificaciones» (0.8.0): cada familiar apaga para sí los avisos informativos. El SOS y
 * «Necesito ayuda» siempre llegan.
 */
export function MyNotices({ client, workspaceId }: { client: Client; workspaceId: string }) {
  const [prefs, setPrefs] = useState<Record<Topic, boolean>>({
    wellbeing: true,
    medication: true,
    zones: true,
    device: true,
  });
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const rows = await client.select<{ topic: Topic; enabled: boolean }>(
      'notice_prefs',
      `workspace_id=eq.${workspaceId}&select=topic,enabled`,
    );
    setPrefs((p) => {
      const next = { ...p };
      for (const r of rows) next[r.topic] = r.enabled;
      return next;
    });
  }, [client, workspaceId]);
  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  const set = async (topic: Topic, enabled: boolean) => {
    setError(null);
    setPrefs((p) => ({ ...p, [topic]: enabled }));
    try {
      await client.rpc('set_notice_pref', {
        p_workspace_id: workspaceId,
        p_topic: topic,
        p_enabled: enabled,
      });
    } catch (e) {
      setPrefs((p) => ({ ...p, [topic]: !enabled }));
      setError(errorMessage(e));
    }
  };

  return (
    <View style={styles.card} testID="my-notices">
      <AppText variant="overline" color={colors.textMuted}>
        MIS NOTIFICACIONES
      </AppText>
      <AppText variant="caption" color={colors.textMuted}>
        Solo cambian lo que te llega a ti, no a los demás.
      </AppText>
      <View style={styles.sos}>
        <View style={{ flex: 1 }}>
          <AppText variant="heading">SOS y «Necesito ayuda»</AppText>
          <AppText variant="caption" color={colors.textMuted}>
            Pantalla roja y sonido aunque esté en silencio
          </AppText>
        </View>
        <AppText variant="caption" color={colors.sosText}>
          Siempre
        </AppText>
      </View>
      {TOPICS.map((t) => (
        <Toggle
          key={t.key}
          label={t.label}
          detail={t.detail}
          value={prefs[t.key]}
          testID={`notice-${t.key}`}
          onChange={(v) => void set(t.key, v)}
        />
      ))}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
  },
  sos: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52 },
});

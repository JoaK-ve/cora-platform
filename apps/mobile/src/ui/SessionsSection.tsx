import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import CoraDiagnostics, { type StoredSession } from '../../modules/cora-diagnostics';
import { formatDuration } from '../domain/captureHealth';
import { describeSessionOutcome } from '../domain/sos';
import { Button, Note, Section, toneColor } from './components';
import { colors } from './theme';
import { useOnAppActive } from './useAppActive';

/** Sesiones guardadas: permiten ver tras un cierre del proceso o un reinicio qué pasó (PT-13, PT-14). */
export function SessionsSection() {
  const [sessions, setSessions] = useState<StoredSession[] | null>(null);
  const refresh = useCallback(() => {
    CoraDiagnostics.getRecentSessions(5)
      .then(setSessions)
      .catch(() => setSessions([]));
  }, []);
  useOnAppActive(refresh);

  return (
    <Section title="Sesiones de captura guardadas">
      {sessions === null && <Note>Leyendo…</Note>}
      {sessions?.length === 0 && <Note>Todavía no hay sesiones.</Note>}
      {sessions?.map((s) => {
        const outcome = describeSessionOutcome(s.outcome);
        return (
          <View key={s.id} style={styles.item}>
            <Text style={[styles.outcome, { color: toneColor(outcome.tone) }]}>
              {outcome.label}
            </Text>
            <Text style={styles.meta}>
              Intervalo {s.intervalMs / 1000} s · duración conocida{' '}
              {formatDuration(s.knownDurationMs)} · capturas {s.receivedSamples}/{s.expectedSamples}
              {s.receivedPercent === null ? '' : ` (${s.receivedPercent.toFixed(0)} %)`} · huecos{' '}
              {s.gapCount} · máx. {formatDuration(s.maxGapMs)}
            </Text>
          </View>
        );
      })}
      <Button title="Actualizar" variant="secondary" onPress={refresh} />
      <Note>
        Solo metadatos técnicos: tiempos relativos, precisión redondeada y proveedor. Sin
        coordenadas.
      </Note>
    </Section>
  );
}

const styles = StyleSheet.create({
  item: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
    gap: 2,
  },
  outcome: { fontWeight: '700' },
  meta: { color: colors.muted, fontSize: 12 },
});

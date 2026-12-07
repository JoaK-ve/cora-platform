import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import CoraDiagnostics, { type StoredSession } from '../../modules/cora-diagnostics';
import { formatDuration } from '../domain/captureHealth';
import { describeStopMoment, describeTimeBasis } from '../domain/sessions';
import { describeSessionOutcome } from '../domain/sos';
import { Button, Note, Section, toneColor } from './components';
import { colors } from './theme';
import { useOnAppActive } from './useAppActive';

/**
 * Sesiones guardadas: permiten ver tras un cierre del proceso o un reinicio qué pasó (PT-13, PT-14).
 * `refreshKey` cambia con el estado de la captura: la lista se vuelve a leer en cada cambio (P-4).
 */
export function SessionsSection({ refreshKey }: { refreshKey: string }) {
  const [sessions, setSessions] = useState<StoredSession[] | null>(null);
  // Momento de la lectura: «parada hace N» sigue avanzando entre lecturas (la pantalla se
  // vuelve a pintar cada segundo con el estado de la captura).
  const [fetchedAt, setFetchedAt] = useState(0);
  const refresh = useCallback(() => {
    CoraDiagnostics.getRecentSessions(5)
      .then((list) => {
        setFetchedAt(Date.now());
        setSessions(list);
      })
      .catch(() => setSessions([]));
  }, []);
  useOnAppActive(refresh);
  useEffect(() => {
    refresh();
  }, [refreshKey, refresh]);

  return (
    <Section title="Sesiones de captura guardadas">
      {sessions === null && <Note>Leyendo…</Note>}
      {sessions?.length === 0 && <Note>Todavía no hay sesiones.</Note>}
      {sessions?.map((s) => {
        const outcome = describeSessionOutcome(s.outcome);
        const stopMoment = describeStopMoment(
          s.outcome,
          s.stoppedAgoMs === null ? null : s.stoppedAgoMs + Math.max(0, Date.now() - fetchedAt),
        );
        return (
          <View key={s.id} style={styles.item}>
            <Text style={[styles.outcome, { color: toneColor(outcome.tone) }]}>
              {outcome.label}
              {stopMoment ? ` · ${stopMoment}` : ''}
            </Text>
            <Text style={styles.meta}>
              Intervalo {s.intervalMs / 1000} s · duración conocida{' '}
              {formatDuration(s.knownDurationMs)} · capturas {s.receivedSamples}/{s.expectedSamples}
              {s.receivedPercent === null ? '' : ` (${s.receivedPercent.toFixed(0)} %)`} (
              {describeTimeBasis(s.timeBasis)}) · huecos {s.gapCount} · máx.{' '}
              {formatDuration(s.maxGapMs)}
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

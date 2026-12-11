import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import CoraDiagnostics, { type SosEvent, type SosSummary } from '../../modules/cora-diagnostics';
import { formatDuration } from '../domain/captureHealth';
import { ANTIGUO_TEXT, describePayload, describeSosState } from '../domain/sos';
import { Button, Note, Row, Section, toneColor } from './components';
import { colors } from './theme';
import { useOnAppActive } from './useAppActive';

const MAX_SHOWN = 30;

export function SosSection() {
  const [events, setEvents] = useState<SosEvent[] | null>(null);
  const [summary, setSummary] = useState<SosSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    Promise.all([CoraDiagnostics.listSosEvents(), CoraDiagnostics.getSosSummary()])
      .then(([list, sum]) => {
        setEvents(list);
        setSummary(sum);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  useOnAppActive(refresh);

  const create = (simulated: boolean) => {
    setBusy(true);
    setError(null);
    CoraDiagnostics.createTestSos(simulated)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => {
        setBusy(false);
        refresh();
      });
  };

  return (
    <Section title="Cola SOS de prueba (local)">
      <Note tone="warn">
        Envío al servidor DESACTIVADO: {summary?.transmissionBlockedReason ?? 'A-08 pendiente'}. Los
        eventos se guardan en el teléfono y quedan pendientes. Nadie recibe ningún aviso.
      </Note>
      {summary && (
        <>
          <Row label="Eventos guardados" value={String(summary.total)} />
          <Row
            label="Por estado"
            value={
              Object.entries(summary.byState)
                .filter(([, n]) => n > 0)
                .map(([s, n]) => `${s} ${n}`)
                .join(' · ') || '—'
            }
          />
          <Row
            label="Antiguos (> 24 h pendientes)"
            value={String(summary.antiguos)}
            tone={summary.antiguos ? 'warn' : 'muted'}
          />
          <Row label="Clave Android Keystore" value={summary.keyProtection} />
        </>
      )}
      <Button title="Crear SOS de prueba" onPress={() => create(false)} disabled={busy} />
      <Button
        title="Crear SOS de prueba con ubicación simulada"
        variant="secondary"
        onPress={() => create(true)}
        disabled={busy}
      />
      <Note>
        El SOS normal solo guarda si había captura, su precisión redondeada y su antigüedad. El
        simulado usa un punto ficticio en mar abierto. Nunca se guardan coordenadas reales.
      </Note>
      {error && <Note tone="error">{error}</Note>}
      {events?.slice(0, MAX_SHOWN).map((e) => (
        <SosRow key={e.id} event={e} />
      ))}
      {events && events.length > MAX_SHOWN && (
        <Note>
          Se muestran los {MAX_SHOWN} más recientes de {events.length}. Ninguno se ha borrado.
        </Note>
      )}
    </Section>
  );
}

function SosRow({ event }: { event: SosEvent }) {
  const state = describeSosState(event.state);
  return (
    <View style={styles.event}>
      <View style={styles.eventHeader}>
        <Text style={styles.eventId}>SOS {event.id.slice(0, 8)} · PRUEBA</Text>
        <Text style={[styles.eventState, { color: toneColor(state.tone) }]}>{state.label}</Text>
      </View>
      {event.antiguo && <Text style={styles.antiguo}>{ANTIGUO_TEXT}</Text>}
      <Text style={styles.meta}>
        Creado {new Date(event.createdAtDeviceMs).toLocaleString('es-ES')}
        {event.ageMs === null ? '' : ` · hace ${formatDuration(event.ageMs)}`} · intentos{' '}
        {event.attempts} · cambios {event.stateChanges}
      </Text>
      <Text style={styles.meta}>{describePayload(event)}</Text>
      {event.lastErrorCode && <Text style={styles.meta}>Último error: {event.lastErrorCode}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  event: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    marginTop: 6,
    gap: 2,
  },
  eventHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  eventId: { fontWeight: '700', color: colors.text },
  eventState: { fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  antiguo: { color: colors.warn, fontWeight: '700', fontSize: 12 },
  meta: { color: colors.muted, fontSize: 12 },
});

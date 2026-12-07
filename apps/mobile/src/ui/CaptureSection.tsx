import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import CoraDiagnostics, { type CaptureStatus } from '../../modules/cora-diagnostics';
import {
  deriveCaptureHealth,
  describeHealth,
  describeStopReason,
  formatAgo,
  formatDuration,
} from '../domain/captureHealth';
import { describeTimeBasis } from '../domain/sessions';
import { Button, Note, Row, Section } from './components';
import { colors } from './theme';

const INTERVALS = [10, 30, 60] as const;

const providerText: Record<string, string> = {
  FUSED: 'Fused (combinado)',
  GPS: 'GPS',
  NETWORK: 'Red',
  OTHER: 'Otro',
};

export function CaptureSection({
  status,
  canStart,
  onChanged,
}: {
  status: CaptureStatus | null;
  canStart: boolean;
  onChanged: () => void;
}) {
  const [interval, setIntervalSeconds] = useState<number>(30);
  const [error, setError] = useState<string | null>(null);

  if (!status) {
    return (
      <Section title="Captura de ubicación">
        <Note>Consultando el módulo nativo…</Note>
      </Section>
    );
  }

  const health = deriveCaptureHealth(status);
  const view = describeHealth(health);
  const stopped = status.state === 'DETENIDO';
  const session = status.session;
  const stopReason = stopped ? describeStopReason(status.lastStopReason) : null;

  const start = () => {
    setError(null);
    CoraDiagnostics.startCapture(interval)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(onChanged);
  };
  const stop = () => {
    setError(null);
    CoraDiagnostics.stopCapture()
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(onChanged);
  };

  return (
    <Section title="Captura de ubicación (servicio en primer plano)">
      <Row label="Estado real" value={view.title} tone={view.tone} />
      <Note tone={view.tone === 'ok' ? 'muted' : view.tone}>{view.detail}</Note>
      {stopReason && <Note tone="warn">{stopReason}</Note>}
      {status.lastError && <Note tone="error">Último error: {status.lastError}</Note>}
      {status.persistenceError && (
        <Note tone="error">Error al guardar métricas: {status.persistenceError}</Note>
      )}
      <Row
        label="Servicio registrado en Android"
        value={status.serviceRegisteredWithSystem ? 'Sí' : 'No'}
        tone={status.serviceRegisteredWithSystem ? 'ok' : 'muted'}
      />
      <Row
        label="Ubicación del sistema"
        value={status.locationServicesEnabled ? 'Encendida' : 'Apagada'}
        tone={status.locationServicesEnabled ? 'ok' : 'error'}
      />
      <Row
        label="Notificaciones de la app"
        value={status.notificationsEnabled ? 'Permitidas' : 'Bloqueadas'}
        tone={status.notificationsEnabled ? 'ok' : 'warn'}
      />

      {session && (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>{stopped ? 'Última sesión' : 'Sesión actual'}</Text>
          <Row label="Intervalo" value={`${session.intervalMs / 1000} s`} />
          <Row label="Duración" value={formatDuration(session.elapsedMs)} />
          <Row
            label="Permiso al iniciar"
            value={session.permissionLevelAtStart === 'PRECISA' ? 'Precisa' : 'Aproximada'}
          />
          <Row
            label="Capturas recibidas / esperadas"
            value={`${session.receivedSamples} / ${session.expectedSamples}${
              session.receivedPercent === null ? '' : ` (${session.receivedPercent.toFixed(0)} %)`
            } · ${describeTimeBasis(session.timeBasis)}`}
            tone={
              session.receivedPercent === null
                ? 'muted'
                : session.receivedPercent >= 90
                  ? 'ok'
                  : 'warn'
            }
          />
          <Row
            label="Huecos (> 2 × intervalo)"
            value={String(session.gapCount)}
            tone={session.gapCount ? 'warn' : 'ok'}
          />
          <Row label="Hueco máximo" value={formatDuration(session.maxGapMs)} />
          {session.lastSample ? (
            <>
              <Row label="Última captura" value={formatAgo(session.lastSample.agoMs)} />
              <Row
                label="Precisión (redondeada)"
                value={
                  session.lastSample.accuracyBucketM === null
                    ? 'desconocida'
                    : `≤ ${session.lastSample.accuracyBucketM} m`
                }
              />
              <Row
                label="Proveedor"
                value={providerText[session.lastSample.provider] ?? session.lastSample.provider}
              />
              <Row
                label="Origen"
                value={
                  session.lastSample.source === 'REAL'
                    ? 'GPS real (sin coordenadas)'
                    : 'Ubicación simulada'
                }
              />
            </>
          ) : (
            <Row label="Última captura" value="ninguna" tone="muted" />
          )}
        </View>
      )}

      {stopped && (
        <>
          <Text style={styles.label}>Intervalo de captura</Text>
          <View style={styles.intervals}>
            {INTERVALS.map((s) => (
              <Pressable
                key={s}
                accessibilityRole="radio"
                accessibilityState={{ selected: interval === s }}
                onPress={() => setIntervalSeconds(s)}
                style={[styles.chip, interval === s && styles.chipSelected]}
              >
                <Text style={[styles.chipText, interval === s && styles.chipTextSelected]}>
                  {s} s
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
      {error && <Note tone="error">{error}</Note>}
      {stopped ? (
        <Button title="Iniciar captura" onPress={start} disabled={!canStart} />
      ) : (
        <Button title="Detener captura" variant="danger" onPress={stop} />
      )}
      {stopped && !canStart && (
        <Note tone="warn">Concede ubicación y notificaciones para iniciar.</Note>
      )}
      <Note>
        Modo A: la captura sigue con la app minimizada o la pantalla apagada solo mientras el
        servicio está activo. Si Android cierra la app o el teléfono se reinicia, la captura no se
        reanuda sola: vuelve a abrir la app e iníciala.
      </Note>
    </Section>
  );
}

const styles = StyleSheet.create({
  block: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    marginTop: 4,
    gap: 6,
  },
  blockTitle: { fontWeight: '700', color: colors.text },
  label: { color: colors.muted, marginTop: 6 },
  intervals: { flexDirection: 'row', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: colors.info,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  chipSelected: { backgroundColor: colors.info },
  chipText: { color: colors.info, fontWeight: '600' },
  chipTextSelected: { color: '#FFFFFF' },
});

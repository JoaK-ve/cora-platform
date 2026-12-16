import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import CoraDiagnostics, { type NativeEnvironment } from '../../modules/cora-diagnostics';
import { summarizePermissions, type PermissionSnapshot } from '../domain/permissions';
import { sessionsRefreshKey } from '../domain/sessions';
import { readPermissions } from '../platform/androidPermissions';
import { CaptureSection } from './CaptureSection';
import { Note, Row, Section } from './components';
import { PermissionsSection } from './PermissionsSection';
import { SessionsSection } from './SessionsSection';
import { SosSection } from './SosSection';
import { colors } from './theme';
import { useOnAppActive } from './useAppActive';
import { useCaptureStatus } from './useCaptureStatus';

export function DiagnosticScreen() {
  const [permissions, setPermissions] = useState<PermissionSnapshot | null>(null);
  const [env, setEnv] = useState<NativeEnvironment | null>(null);
  const { status, refresh: refreshCapture } = useCaptureStatus();

  const refreshAll = useCallback(() => {
    void readPermissions().then(setPermissions);
    setEnv(CoraDiagnostics.getEnvironment());
    refreshCapture();
  }, [refreshCapture]);
  useOnAppActive(refreshAll);

  const canStart = useMemo(
    () => (permissions ? summarizePermissions(permissions).canStartCapture : false),
    [permissions],
  );

  return (
    <View style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <View style={styles.banner}>
        <Text style={styles.bannerTitle}>CORA · PRUEBA TÉCNICA</Text>
        <Text style={styles.bannerText}>
          App de diagnóstico. No es una app de emergencias y no avisa a nadie.
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Section title="Dispositivo">
          {env ? (
            <>
              <Row label="Fabricante / modelo" value={`${env.manufacturer} ${env.model}`} />
              <Row label="Android" value={`${env.androidRelease} (API ${env.sdkInt})`} />
              <Row label="Compilación" value={env.buildDisplay} />
              <Row label="Versión de la app" value={env.appVersion} />
              <Row
                label="Contador de arranques"
                value={env.bootCount === null ? '?' : String(env.bootCount)}
              />
              <Row
                label="Exención de batería (A-06, manual)"
                value={env.ignoringBatteryOptimizations ? 'Sí' : 'No'}
                tone={env.ignoringBatteryOptimizations ? 'info' : 'muted'}
              />
            </>
          ) : (
            <Note>Leyendo…</Note>
          )}
        </Section>

        <PermissionsSection snapshot={permissions} onChanged={refreshAll} />

        <CaptureSection status={status} canStart={canStart} onChanged={refreshAll} />

        <SessionsSection refreshKey={sessionsRefreshKey(status)} />

        <SosSection />

        <Note>
          Privacidad (A-04): esta app nunca muestra, guarda ni transmite coordenadas reales. De cada
          captura solo conserva el tiempo relativo, la precisión redondeada, el proveedor y si es
          real o simulada.
        </Note>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  banner: {
    backgroundColor: colors.testBanner,
    paddingHorizontal: 16,
    paddingTop: (StatusBar.currentHeight ?? 0) + 10,
    paddingBottom: 10,
  },
  bannerTitle: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  bannerText: { color: '#FFE9E0', fontSize: 13 },
  content: { padding: 12, paddingBottom: 40 },
});

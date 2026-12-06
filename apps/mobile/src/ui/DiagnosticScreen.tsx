import { useCallback, useState } from 'react';
import { ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import type { PermissionSnapshot } from '../domain/permissions';
import { readPermissions } from '../platform/androidPermissions';
import { readDeviceInfo } from '../platform/deviceInfo';
import { Note, Row, Section } from './components';
import { PermissionsSection } from './PermissionsSection';
import { colors } from './theme';
import { useOnAppActive } from './useAppActive';

const device = readDeviceInfo();

export function DiagnosticScreen() {
  const [permissions, setPermissions] = useState<PermissionSnapshot | null>(null);

  const refreshPermissions = useCallback(() => {
    void readPermissions().then(setPermissions);
  }, []);
  useOnAppActive(refreshPermissions);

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
          <Row label="Fabricante" value={device.manufacturer} />
          <Row label="Modelo" value={device.model} />
          <Row label="Android" value={`${device.androidRelease} (API ${device.apiLevel ?? '?'})`} />
          <Row label="Versión de la app" value={device.appVersion} />
        </Section>

        <PermissionsSection snapshot={permissions} onChanged={refreshPermissions} />

        <Section title="Captura de ubicación">
          <Note>Pendiente: se implementa en la Entrega 2 (módulo nativo Kotlin).</Note>
        </Section>

        <Section title="Cola SOS de prueba">
          <Note>Pendiente: se implementa en la Entrega 3 (Room + Android Keystore).</Note>
        </Section>

        <Note>
          Privacidad (A-04): esta app nunca muestra, guarda ni transmite coordenadas reales.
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

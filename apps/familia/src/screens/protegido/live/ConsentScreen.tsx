import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Client } from '../../../backend/api';
import { errorMessage } from '../../../backend/labels';
import { colors, radius, shadow, space, type } from '../../../theme/tokens';
import { Button, ErrorText } from '../../../ui/forms';
import { AppText } from '../../../ui/primitives';

/** Versión del texto. Si el texto cambia, se sube (v2…) y se vuelve a pedir la aceptación. */
export const CONSENT_VERSION = 'v1';

const POINTS = [
  'Tu familia verá dónde estás en un mapa, también con el teléfono en el bolsillo o la app cerrada.',
  'También verá la batería del teléfono y los avisos SOS que envíes.',
  'Solo lo ven las personas de tu familia en CORA a las que el administrador se lo permita.',
  'Las posiciones se borran a los 7 días. Los avisos SOS cerrados, al año.',
  'Puedes retirarlo cuando quieras desde esta app. El botón SOS seguirá funcionando.',
  'CORA avisa a tu familia, pero no llama al 112. En una emergencia grave, llama al 112.',
];

/**
 * Consentimiento de la persona protegida (DP-05). Se guarda en el servidor con fecha y versión del
 * texto. «Solo el SOS» deja constancia de que no quiere compartir la ubicación.
 */
export function ConsentScreen({
  client,
  deviceId,
  onDone,
}: {
  client: Client;
  deviceId: string;
  onDone: (accepted: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (accepted: boolean) => {
    setBusy(true);
    setError(null);
    try {
      if (accepted) {
        await client.rpc('accept_consent', {
          p_device_id: deviceId,
          p_text_version: CONSENT_VERSION,
        });
      } else {
        await client.rpc('withdraw_consent', { p_device_id: deviceId });
      }
      onDone(accepted);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, shadow.card]} testID="consent-screen">
          <AppText style={type.large.title}>Antes de empezar</AppText>
          <AppText variant="bodyRegular" color={colors.textMuted} style={type.large.body}>
            CORA te ayuda a pedir ayuda a tu familia. Para eso:
          </AppText>
          {POINTS.map((p) => (
            <AppText key={p} variant="bodyRegular" style={type.large.body}>
              • {p}
            </AppText>
          ))}
          <ErrorText>{error}</ErrorText>
          <Button
            label="Acepto"
            disabled={busy}
            testID="consent-accept"
            onPress={() => void run(true)}
          />
          <Button
            label="Solo el SOS, sin compartir mi ubicación"
            kind="secondary"
            disabled={busy}
            testID="consent-decline"
            onPress={() => void run(false)}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ivory },
  content: { padding: space.lg, paddingBottom: space.xxl },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
  },
});

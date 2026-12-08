import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { sendOtp, verifyOtp, type Client } from '../../../backend/api';
import { errorMessage } from '../../../backend/labels';
import { colors, radius, space } from '../../../theme/tokens';
import { Button, ErrorText, Field } from '../../../ui/forms';
import { AppText, DemoBadge, Wordmark } from '../../../ui/primitives';

/** Acceso de familiares con código de 6 cifras por correo (en local se lee en Mailpit). */
export function LoginScreen({ client, onDone }: { client: Client; onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Wordmark size={20} />
        <DemoBadge label="DEMO LOCAL" />
      </View>
      <View style={styles.card}>
        <AppText variant="title">CORA Familia</AppText>
        <AppText variant="bodyRegular" color={colors.textMuted}>
          {sent
            ? `Te hemos enviado un código de 6 cifras a ${email}. En la demo local, ábrelo en Mailpit (http://127.0.0.1:54324).`
            : 'Entra con tu correo. No hay contraseñas: recibirás un código de un solo uso.'}
        </AppText>
        {!sent ? (
          <>
            <Field
              label="Correo electrónico"
              value={email}
              onChangeText={setEmail}
              placeholder="familiar@ejemplo.test"
              keyboardType="email-address"
              testID="email"
            />
            <Button
              label="Enviar código"
              disabled={busy || !email.includes('@')}
              onPress={() =>
                void run(async () => {
                  await sendOtp(email.trim());
                  setSent(true);
                })
              }
              testID="send-code"
            />
          </>
        ) : (
          <>
            <Field
              label="Código"
              value={code}
              onChangeText={setCode}
              placeholder="000000"
              keyboardType="number-pad"
              large
              testID="otp"
            />
            <Button
              label="Entrar"
              disabled={busy || code.trim().length !== 6}
              onPress={() =>
                void run(async () => {
                  client.setSession(await verifyOtp(email.trim(), code.trim()));
                  onDone();
                })
              }
              testID="verify"
            />
            <Button label="Usar otro correo" kind="secondary" onPress={() => setSent(false)} />
          </>
        )}
        <ErrorText>{error}</ErrorText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ivory, padding: space.xl, gap: space.xl },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.xl,
    gap: space.md,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
});

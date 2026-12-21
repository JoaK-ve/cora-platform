import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, reserveSignup, sendOtp, verifyOtp, type Client } from '../../../backend/api';
import { writeJson } from '../../../backend/storage';
import { errorMessage } from '../../../backend/labels';
import { colors, radius, space } from '../../../theme/tokens';
import { Button, ErrorText, Field } from '../../../ui/forms';
import { AppText, Wordmark } from '../../../ui/primitives';

/** Código con el que se autorizó un correo nuevo: lo usa la pantalla siguiente (DP-02). */
export const PENDING_SIGNUP_KEY = 'cora.signup.pending';

/**
 * Acceso de familiares con código de 6 cifras por correo. Desde 0.5.0 (DP-02) un correo nuevo solo
 * recibe el código si antes se da una invitación de la familia o un código de alta.
 */
export function LoginScreen({ client, onDone }: { client: Client; onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  const [signupCode, setSignupCode] = useState('');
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
      </View>
      <View style={styles.card}>
        <AppText variant="title">CORA Familia</AppText>
        <AppText variant="bodyRegular" color={colors.textMuted}>
          {sent
            ? `Te hemos enviado un código de 6 cifras a ${email}. Mira también en spam.`
            : needsCode
              ? 'Este correo aún no tiene cuenta. Escribe el código que te dieron: la invitación de tu familia o el código de alta.'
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
            {needsCode && (
              <Field
                label="Código de invitación o de alta"
                value={signupCode}
                onChangeText={(v) => setSignupCode(v.toUpperCase())}
                placeholder="XXXX-XXXX"
                autoCapitalize="characters"
                testID="signup-code"
              />
            )}
            <Button
              label="Enviar código"
              disabled={
                busy ||
                !email.includes('@') ||
                (needsCode && signupCode.replace(/[^0-9A-Z]/g, '').length !== 8)
              }
              onPress={() =>
                void run(async () => {
                  if (needsCode) {
                    const kind = await reserveSignup(email.trim(), signupCode.trim());
                    writeJson(PENDING_SIGNUP_KEY, { kind, code: signupCode.trim() });
                  }
                  try {
                    await sendOtp(email.trim());
                  } catch (e) {
                    if (e instanceof ApiError && e.code === 'signup_requires_code' && !needsCode) {
                      setNeedsCode(true);
                      return;
                    }
                    throw e;
                  }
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
            <Button
              label="Usar otro correo"
              kind="secondary"
              onPress={() => {
                setSent(false);
                setNeedsCode(false);
              }}
            />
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

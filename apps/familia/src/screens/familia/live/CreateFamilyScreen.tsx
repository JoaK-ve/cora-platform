import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, type Client, type SignupKind } from '../../../backend/api';
import { readJson, removeKey } from '../../../backend/storage';
import { PENDING_SIGNUP_KEY } from './LoginScreen';
import { errorMessage } from '../../../backend/labels';
import { colors, radius, space } from '../../../theme/tokens';
import { Button, ErrorText, Field } from '../../../ui/forms';
import { AppText, Wordmark } from '../../../ui/primitives';

export function CreateFamilyScreen({
  client,
  onDone,
  onLogout,
}: {
  client: Client;
  onDone: () => void;
  onLogout: () => void;
}) {
  // Código con el que se autorizó el correo al entrar (DP-02): invitación o alta.
  const [pending] = useState(() =>
    readJson<{ kind: SignupKind; code: string }>(PENDING_SIGNUP_KEY),
  );
  const [family, setFamily] = useState('');
  // Nombre en blanco y obligatorio (0.5.0): antes venía «Familiar A» y se guardaba tal cual.
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'create' | 'join'>(
    pending?.kind === 'invite' ? 'join' : 'create',
  );
  const [code, setCode] = useState(pending?.kind === 'invite' ? pending.code : '');
  const [alta, setAlta] = useState(pending?.kind === 'alta' ? pending.code : '');

  if (mode === 'join')
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.header}>
          <Wordmark size={20} />
        </View>
        <View style={styles.card}>
          <AppText variant="title">Unirme a una familia</AppText>
          <AppText variant="bodyRegular" color={colors.textMuted}>
            Escribe el código que te ha dado el administrador de la familia. Solo sirve una vez.
          </AppText>
          <Field
            label="Código de invitación"
            value={code}
            onChangeText={(v) => setCode(v.toUpperCase())}
            placeholder="XXXX-XXXX"
            autoCapitalize="characters"
            testID="invite-input"
          />
          <Field
            label="Tu nombre (así te verá la familia)"
            value={name}
            onChangeText={setName}
            placeholder="Por ejemplo, Ana"
            autoCapitalize="words"
            testID="join-name"
          />
          <Button
            label="Unirme"
            disabled={busy || code.replace(/[^0-9A-Z]/g, '').length !== 8 || !name.trim()}
            testID="join-family"
            onPress={async () => {
              setBusy(true);
              setError(null);
              try {
                const r = await client.rpc<{ error?: string }>('redeem_member_invite', {
                  p_code: code.trim(),
                  p_display_name: name.trim(),
                });
                if (r?.error) setError(errorMessage(new ApiError(400, r.error)));
                else {
                  removeKey(PENDING_SIGNUP_KEY);
                  onDone();
                }
              } catch (e) {
                setError(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          />
          <Button label="Volver" kind="secondary" onPress={() => setMode('create')} />
          <ErrorText>{error}</ErrorText>
        </View>
      </SafeAreaView>
    );

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Wordmark size={20} />
      </View>
      <View style={styles.card}>
        <AppText variant="title">Crea tu familia</AppText>
        <AppText variant="bodyRegular" color={colors.textMuted}>
          Serás el administrador: podrás añadir a la persona protegida y vincular su teléfono. Para
          una familia nueva hace falta un código de alta; si te han invitado, toca «Tengo un código
          de invitación».
        </AppText>
        <Field
          label="Nombre de la familia"
          value={family}
          onChangeText={setFamily}
          placeholder="Por ejemplo, Casa de mamá"
          autoCapitalize="sentences"
          testID="family-name"
        />
        <Field
          label="Tu nombre (así te verá la familia)"
          value={name}
          onChangeText={setName}
          placeholder="Por ejemplo, Ana"
          autoCapitalize="words"
          testID="admin-name"
        />
        <Field
          label="Código de alta (te lo da CORA)"
          value={alta}
          onChangeText={(v) => setAlta(v.toUpperCase())}
          placeholder="XXXX-XXXX"
          autoCapitalize="characters"
          testID="alta-code"
        />
        <Button
          label="Crear familia"
          disabled={busy || !family.trim() || !name.trim()}
          testID="create-family"
          onPress={async () => {
            setBusy(true);
            setError(null);
            try {
              if (alta.trim()) {
                const r = await client.rpc<{ kind?: string; error?: string }>('reserve_signup', {
                  p_email: null,
                  p_code: alta.trim(),
                });
                if (r?.kind !== 'alta') throw new ApiError(400, r?.error ?? 'invalid_code');
              }
              await client.rpc('create_workspace', {
                p_name: family.trim(),
                p_admin_display_name: name.trim(),
              });
              removeKey(PENDING_SIGNUP_KEY);
              onDone();
            } catch (e) {
              setError(errorMessage(e));
            } finally {
              setBusy(false);
            }
          }}
        />
        <Button
          label="Tengo un código de invitación"
          kind="secondary"
          testID="have-invite"
          onPress={() => {
            setError(null);
            setMode('join');
          }}
        />
        <Button label="Cerrar sesión" kind="secondary" onPress={onLogout} />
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

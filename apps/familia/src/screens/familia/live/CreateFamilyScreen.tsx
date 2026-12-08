import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Client } from '../../../backend/api';
import { errorMessage } from '../../../backend/labels';
import { colors, radius, space } from '../../../theme/tokens';
import { Button, ErrorText, Field } from '../../../ui/forms';
import { AppText, DemoBadge, Wordmark } from '../../../ui/primitives';

export function CreateFamilyScreen({
  client,
  onDone,
  onLogout,
}: {
  client: Client;
  onDone: () => void;
  onLogout: () => void;
}) {
  const [family, setFamily] = useState('Familia de prueba');
  const [name, setName] = useState('Familiar A');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Wordmark size={20} />
        <DemoBadge label="DEMO LOCAL" />
      </View>
      <View style={styles.card}>
        <AppText variant="title">Crea tu familia</AppText>
        <AppText variant="bodyRegular" color={colors.textMuted}>
          Serás el administrador: podrás añadir a la persona protegida y vincular su teléfono. Usa
          nombres ficticios.
        </AppText>
        <Field
          label="Nombre de la familia"
          value={family}
          onChangeText={setFamily}
          autoCapitalize="sentences"
          testID="family-name"
        />
        <Field
          label="Tu nombre visible"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          testID="admin-name"
        />
        <Button
          label="Crear familia"
          disabled={busy || !family.trim() || !name.trim()}
          testID="create-family"
          onPress={async () => {
            setBusy(true);
            setError(null);
            try {
              await client.rpc('create_workspace', {
                p_name: family.trim(),
                p_admin_display_name: name.trim(),
              });
              onDone();
            } catch (e) {
              setError(errorMessage(e));
            } finally {
              setBusy(false);
            }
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

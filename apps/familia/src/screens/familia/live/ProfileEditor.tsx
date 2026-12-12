import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { errorMessage } from '../../../backend/labels';
import { initialsOf, telUri } from '../../../domain/names';
import { avatarUri, pickPhoto } from '../../../media/pickPhoto';
import { colors, radius, space } from '../../../theme/tokens';
import { Button, ErrorText, Field } from '../../../ui/forms';
import { AppText, Avatar } from '../../../ui/primitives';

export type ProfileValues = { name: string; relation: string; phone: string };

/**
 * Perfil de una persona (0.5.0): foto o iniciales, nombre, parentesco y teléfono. Con `editable`,
 * botón «Editar» que abre los campos y la foto. Con teléfono, botón «Llamar».
 */
export function ProfileEditor({
  testPrefix,
  values,
  photo,
  showRelation,
  editable,
  editLabel = 'Editar perfil',
  tint = colors.turquoise,
  onSave,
  onPhoto,
}: {
  testPrefix: string;
  values: ProfileValues;
  photo?: string;
  showRelation: boolean;
  editable: boolean;
  editLabel?: string;
  tint?: string;
  onSave: (v: ProfileValues) => Promise<void>;
  onPhoto: (b64: string | null) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ProfileValues>(values);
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
    <View style={{ gap: space.sm }}>
      <View style={styles.row}>
        <Avatar
          initials={initialsOf(values.name)}
          tint={tint}
          size={56}
          uri={photo ? avatarUri(photo) : undefined}
          testID={`${testPrefix}-avatar${photo ? '-photo' : ''}`}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="title" testID={`${testPrefix}-name`}>
            {values.name}
          </AppText>
          {(showRelation && values.relation) || values.phone ? (
            <AppText variant="caption" color={colors.textMuted}>
              {[showRelation ? values.relation : '', values.phone].filter(Boolean).join(' · ')}
            </AppText>
          ) : null}
        </View>
      </View>
      {!editing && (
        <View style={styles.row}>
          {values.phone ? (
            <Button
              label="Llamar"
              kind="secondary"
              testID={`${testPrefix}-call`}
              onPress={() => void Linking.openURL(telUri(values.phone))}
            />
          ) : null}
          {editable && (
            <Button
              label={editLabel}
              kind="secondary"
              testID={`${testPrefix}-edit`}
              onPress={() => {
                setDraft(values);
                setEditing(true);
              }}
            />
          )}
        </View>
      )}
      {editing && (
        <View style={styles.editor}>
          <Field
            label="Nombre (así lo ve la familia)"
            value={draft.name}
            onChangeText={(name) => setDraft({ ...draft, name })}
            autoCapitalize="words"
            testID={`${testPrefix}-input-name`}
          />
          {showRelation && (
            <Field
              label="Parentesco (opcional)"
              value={draft.relation}
              onChangeText={(relation) => setDraft({ ...draft, relation })}
              placeholder="Por ejemplo, Hija"
              autoCapitalize="sentences"
              testID={`${testPrefix}-input-relation`}
            />
          )}
          <Field
            label="Teléfono (opcional, para el botón «Llamar»)"
            value={draft.phone}
            onChangeText={(phone) => setDraft({ ...draft, phone })}
            placeholder="+34 600 00 00 00"
            keyboardType="phone-pad"
            testID={`${testPrefix}-input-phone`}
          />
          <View style={styles.row}>
            <Button
              label={photo ? 'Cambiar foto' : 'Poner foto'}
              kind="secondary"
              disabled={busy}
              testID={`${testPrefix}-photo`}
              onPress={() =>
                void run(async () => {
                  const b64 = await pickPhoto();
                  if (b64) await onPhoto(b64);
                })
              }
            />
            {photo ? (
              <Button
                label="Quitar foto"
                kind="secondary"
                disabled={busy}
                testID={`${testPrefix}-photo-remove`}
                onPress={() => void run(() => onPhoto(null))}
              />
            ) : null}
          </View>
          <Button
            label="Guardar"
            disabled={busy || !draft.name.trim()}
            testID={`${testPrefix}-save`}
            onPress={() =>
              void run(async () => {
                await onSave({
                  name: draft.name.trim(),
                  relation: draft.relation.trim(),
                  phone: draft.phone.trim(),
                });
                setEditing(false);
              })
            }
          />
          <Button label="Cancelar" kind="secondary" onPress={() => setEditing(false)} />
        </View>
      )}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  editor: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.ivory,
  },
});

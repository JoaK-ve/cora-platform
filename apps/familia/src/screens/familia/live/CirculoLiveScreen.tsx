import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Client } from '../../../backend/api';
import { errorMessage, statusLabel, timeOf } from '../../../backend/labels';
import { colors, radius, space } from '../../../theme/tokens';
import { Button, ErrorText, Field } from '../../../ui/forms';
import { AppText } from '../../../ui/primitives';
import { canSeeLocation, type FamilyData } from './useFamily';
import { versionLabel } from '../../../version';
import { AlarmDiagnostics } from '../../../push/FullScreenBanner';

function dateTimeOf(iso: string): string {
  return new Date(iso).toLocaleString('es-ES', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Consentimiento (DP-05) del teléfono más reciente de la persona protegida. */
function ConsentLine({ consent }: { consent: FamilyData['consents'][number] | undefined }) {
  const text = !consent
    ? 'Consentimiento: pendiente (su teléfono aún no tiene la versión 0.4.0)'
    : consent.withdrawn_at
      ? `Consentimiento retirado el ${dateTimeOf(consent.withdrawn_at)}: no se guarda su ubicación`
      : `Consentimiento aceptado el ${dateTimeOf(consent.accepted_at)} (texto ${consent.text_version})`;
  return (
    <AppText
      variant="caption"
      color={consent?.withdrawn_at ? colors.sosText : colors.textMuted}
      testID="consent-status"
    >
      {text}
    </AppText>
  );
}

const roleLabel = { admin: 'Administrador', caregiver: 'Familiar', protected: 'Persona protegida' };

export function CirculoLiveScreen({
  client,
  family,
  refresh,
  onLogout,
  onSwitchProfile,
}: {
  client: Client;
  family: FamilyData;
  refresh: () => Promise<void>;
  onLogout: () => void;
  onSwitchProfile?: () => void;
}) {
  const [newPerson, setNewPerson] = useState('Persona protegida');
  const [code, setCode] = useState<{ personId: string; code: string; expiresAt: string } | null>(
    null,
  );
  const [invite, setInvite] = useState<{ code: string; expiresAt: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = family.me?.role === 'admin';

  const act = async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    }
    await refresh();
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <AppText variant="display">{family.workspace?.name ?? 'Familia'}</AppText>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <ErrorText>{error}</ErrorText>
        <View style={styles.card}>
          <AppText variant="overline" color={colors.textMuted}>
            MIEMBROS
          </AppText>
          {family.members.map((m) => (
            <View key={m.id} style={{ gap: 2 }}>
              <View style={styles.row}>
                <AppText variant="heading" style={{ flex: 1 }}>
                  {m.display_name}
                  {m.user_id === family.me?.user_id ? ' (tú)' : ''}
                </AppText>
                <AppText variant="caption" color={colors.textMuted}>
                  {roleLabel[m.role]}
                </AppText>
              </View>
              {m.role === 'caregiver' && (isAdmin || m.id === family.me?.id) && (
                <View style={styles.row}>
                  <AppText
                    variant="caption"
                    color={colors.textMuted}
                    style={{ flex: 1 }}
                    testID={`location-permission-${m.display_name}`}
                  >
                    {canSeeLocation(family, m.id) ? 'Ve la ubicación' : 'No ve la ubicación'}
                  </AppText>
                  {isAdmin && (
                    <Button
                      label={canSeeLocation(family, m.id) ? 'Quitar ubicación' : 'Dar ubicación'}
                      kind="secondary"
                      testID={`toggle-location-${m.display_name}`}
                      onPress={() =>
                        void act(
                          async () =>
                            void (await client.rpc('set_member_location', {
                              p_member_id: m.id,
                              p_allowed: !canSeeLocation(family, m.id),
                            })),
                        )
                      }
                    />
                  )}
                </View>
              )}
            </View>
          ))}
        </View>

        {isAdmin && (
          <View style={styles.card}>
            <AppText variant="overline" color={colors.textMuted}>
              INVITAR A UN FAMILIAR
            </AppText>
            <AppText variant="bodyRegular" color={colors.textMuted}>
              La otra persona instala CORA Familia, entra con su correo, toca «Tengo un código» y lo
              escribe. Recibirá los SOS igual que tú y verá la ubicación (se la puedes quitar abajo,
              en Miembros).
            </AppText>
            {invite && (
              <View style={styles.codeBox} testID="invite-code">
                <AppText variant="caption" color={colors.textMuted}>
                  Código de invitación (un solo uso, caduca el {dateTimeOf(invite.expiresAt)})
                </AppText>
                <AppText variant="display" style={styles.code} testID="invite-code-value">
                  {invite.code}
                </AppText>
              </View>
            )}
            <Button
              label={invite ? 'Generar otro código' : 'Invitar a un familiar'}
              kind="secondary"
              testID="invite-member"
              onPress={() =>
                void act(async () => {
                  const r = await client.rpc<{ code: string; expires_at: string }>(
                    'create_member_invite',
                    { p_workspace_id: family.workspace?.id },
                  );
                  setInvite({ code: r.code, expiresAt: r.expires_at });
                })
              }
            />
          </View>
        )}

        {family.protectedPeople.map((p) => {
          const devices = family.devices.filter((d) => d.protected_person_id === p.id);
          return (
            <View key={p.id} style={styles.card}>
              <AppText variant="overline" color={colors.textMuted}>
                PERSONA PROTEGIDA
              </AppText>
              <AppText variant="title">{p.display_name}</AppText>
              <PersonStatus
                linked={devices.some((d) => !d.revoked_at)}
                last={family.recentSos.find((e) => e.protected_person_id === p.id) ?? null}
                family={family}
              />
              <ConsentLine consent={family.consents.find((c) => c.protected_person_id === p.id)} />
              {devices.length === 0 && (
                <AppText variant="bodyRegular" color={colors.textMuted}>
                  Sin teléfono vinculado.
                </AppText>
              )}
              {devices.map((d) => (
                <View key={d.id} style={styles.row}>
                  <AppText
                    variant="body"
                    style={{ flex: 1 }}
                    color={d.revoked_at ? colors.textSubtle : colors.text}
                  >
                    {d.label ?? 'Teléfono'} ·{' '}
                    {d.revoked_at ? 'revocado' : `vinculado ${timeOf(d.paired_at)}`}
                  </AppText>
                  {isAdmin && !d.revoked_at && (
                    <Button
                      label="Revocar"
                      kind="secondary"
                      onPress={() =>
                        void act(
                          async () =>
                            void (await client.rpc('revoke_device', { p_device_id: d.id })),
                        )
                      }
                    />
                  )}
                </View>
              ))}
              {code?.personId === p.id && (
                <View style={styles.codeBox} testID="pairing-code">
                  <AppText variant="caption" color={colors.textMuted}>
                    Código para vincular su teléfono (un solo uso, caduca a las{' '}
                    {timeOf(code.expiresAt)})
                  </AppText>
                  <AppText variant="display" style={styles.code} testID="pairing-code-value">
                    {code.code}
                  </AppText>
                </View>
              )}
              {isAdmin && (
                <Button
                  label="Generar código de vinculación"
                  testID="generate-code"
                  onPress={() =>
                    void act(async () => {
                      const r = await client.rpc<{ code: string; expires_at: string }>(
                        'create_pairing_code',
                        {
                          p_protected_person_id: p.id,
                        },
                      );
                      setCode({ personId: p.id, code: r.code, expiresAt: r.expires_at });
                    })
                  }
                />
              )}
            </View>
          );
        })}

        {isAdmin && (
          <View style={styles.card}>
            <AppText variant="overline" color={colors.textMuted}>
              AÑADIR PERSONA PROTEGIDA
            </AppText>
            <Field
              label="Nombre (por ejemplo, Mamá)"
              value={newPerson}
              onChangeText={setNewPerson}
              autoCapitalize="words"
              testID="person-name"
            />
            <Button
              label="Añadir"
              kind="secondary"
              disabled={!newPerson.trim()}
              testID="add-person"
              onPress={() =>
                void act(async () => {
                  await client.rpc('create_protected_person', {
                    p_workspace_id: family.workspace?.id,
                    p_display_name: newPerson.trim(),
                  });
                })
              }
            />
          </View>
        )}
        <Button label="Cerrar sesión" kind="secondary" onPress={onLogout} />
        <AlarmDiagnostics />
        <AppText
          variant="caption"
          color={colors.textSubtle}
          style={{ textAlign: 'center' }}
          testID="app-version"
        >
          {versionLabel()}
        </AppText>
        {onSwitchProfile && (
          <Button label="Cambiar de experiencia" kind="secondary" onPress={onSwitchProfile} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Estado del protegido: teléfono vinculado y su última alerta. */
function PersonStatus({
  linked,
  last,
  family,
}: {
  linked: boolean;
  last: FamilyData['recentSos'][number] | null;
  family: FamilyData;
}) {
  const st = last ? statusLabel(last, family.members) : null;
  return (
    <View style={{ gap: 2 }} testID="person-status">
      <AppText variant="body" color={linked ? colors.turquoiseText : colors.textMuted}>
        {linked ? '● Teléfono vinculado' : '○ Sin teléfono activo'}
      </AppText>
      <AppText variant="body" color={colors.textMuted}>
        {last && st
          ? `Última alerta: ${st.text} · ${timeOf(last.received_at)}`
          : 'Sin alertas registradas'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ivory },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
  },
  content: { padding: space.lg, gap: space.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 36 },
  codeBox: {
    backgroundColor: colors.turquoiseSoft,
    borderRadius: radius.md,
    padding: space.md,
    alignItems: 'center',
    gap: space.xs,
  },
  code: { letterSpacing: 6, color: colors.deepBlue },
});

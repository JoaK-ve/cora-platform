import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Client } from '../../../backend/api';
import { errorMessage, statusLabel, timeOf } from '../../../backend/labels';
import { colors, radius, space } from '../../../theme/tokens';
import { Button, ErrorText, Field } from '../../../ui/forms';
import { DemoDialog } from '../../../ui/DemoDialog';
import { AppText, Avatar } from '../../../ui/primitives';
import { initialsOf } from '../../../domain/names';
import { photoUri } from '../../../media/pickPhoto';
import { ProfileEditor } from './ProfileEditor';
import { MyNotices } from './MyNotices';
import { canSeeLocation, type FamilyData } from './useFamily';
import { versionLabel } from '../../../version';
import { AlarmDiagnostics } from '../../../push/FullScreenBanner';
import { PhoneSetupGuide } from '../../../push/PhoneSetupGuide';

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
  const [newPerson, setNewPerson] = useState('');
  const [code, setCode] = useState<{ personId: string; code: string; expiresAt: string } | null>(
    null,
  );
  const [invite, setInvite] = useState<{ code: string; expiresAt: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [owner, setOwner] = useState(false);
  const [alta, setAlta] = useState<{ code: string; expiresAt: string } | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const isAdmin = family.me?.role === 'admin';

  // Propietario de la plataforma (DP-02): puede generar códigos de alta para familias nuevas.
  useEffect(() => {
    client
      .rpc<boolean>('is_platform_admin', {})
      .then((v) => setOwner(v === true))
      .catch(() => setOwner(false));
  }, [client]);

  const saveMember =
    (memberId: string) => async (v: { name: string; relation: string; phone: string }) => {
      await client.rpc('update_member_profile', {
        p_member_id: memberId,
        p_display_name: v.name,
        p_relation: v.relation || null,
        p_phone: v.phone || null,
      });
      await refresh();
    };
  const savePhoto = (kind: 'member' | 'protected', id: string) => async (b64: string | null) => {
    await client.rpc('set_avatar', { p_kind: kind, p_id: id, p_image_b64: b64 });
    await refresh();
  };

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
        {family.me && (
          <View style={styles.card} testID="my-profile">
            <AppText variant="overline" color={colors.textMuted}>
              MI PERFIL
            </AppText>
            <ProfileEditor
              testPrefix="me"
              values={{
                name: family.me.display_name,
                relation: family.me.relation ?? '',
                phone: family.me.phone ?? '',
              }}
              photo={family.avatars[`m:${family.me.id}`]}
              showRelation
              editable
              editLabel="Editar mi perfil"
              onSave={saveMember(family.me.id)}
              onPhoto={savePhoto('member', family.me.id)}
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
              <ProfileEditor
                testPrefix={`protected-${p.display_name}`}
                values={{ name: p.display_name, relation: '', phone: p.phone ?? '' }}
                photo={family.avatars[`p:${p.id}`]}
                showRelation={false}
                editable={isAdmin}
                tint={colors.sos}
                onSave={async (v) => {
                  await client.rpc('update_protected_profile', {
                    p_protected_person_id: p.id,
                    p_display_name: v.name,
                    p_phone: v.phone || null,
                  });
                  await refresh();
                }}
                onPhoto={savePhoto('protected', p.id)}
              />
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
        <View style={styles.card}>
          <AppText variant="overline" color={colors.textMuted}>
            FAMILIARES
          </AppText>
          {family.members.map((m) => (
            <View key={m.id} style={{ gap: 2 }}>
              <View style={styles.row}>
                <Avatar
                  initials={initialsOf(m.display_name)}
                  tint={colors.deepBlue}
                  size={36}
                  uri={photoUri(family.avatars[`m:${m.id}`])}
                />
                <View style={{ flex: 1 }}>
                  <AppText variant="heading" testID={`member-${m.display_name}`}>
                    {m.display_name}
                    {m.user_id === family.me?.user_id ? ' (tú)' : ''}
                  </AppText>
                  {m.relation ? (
                    <AppText variant="caption" color={colors.textMuted}>
                      {m.relation}
                    </AppText>
                  ) : null}
                </View>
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

        {family.workspace && <MyNotices client={client} workspaceId={family.workspace.id} />}
        {owner && (
          <View style={styles.card} testID="alta-card">
            <AppText variant="overline" color={colors.textMuted}>
              CÓDIGO DE ALTA (FAMILIAS NUEVAS)
            </AppText>
            <AppText variant="bodyRegular" color={colors.textMuted}>
              Solo lo ves tú. Dáselo a quien vaya a crear una familia nueva en CORA: lo escribe al
              entrar con su correo. Sirve una vez y caduca a los 7 días.
            </AppText>
            {alta && (
              <View style={styles.codeBox}>
                <AppText variant="caption" color={colors.textMuted}>
                  Código de alta (caduca el {dateTimeOf(alta.expiresAt)})
                </AppText>
                <AppText variant="display" style={styles.code} testID="alta-code-value">
                  {alta.code}
                </AppText>
              </View>
            )}
            <Button
              label={alta ? 'Generar otro código de alta' : 'Crear código de alta'}
              kind="secondary"
              testID="create-alta"
              onPress={() =>
                void act(async () => {
                  const r = await client.rpc<{ code: string; expires_at: string }>(
                    'create_signup_code',
                    {},
                  );
                  setAlta({ code: r.code, expiresAt: r.expires_at });
                })
              }
            />
          </View>
        )}
        {owner && <ServerHealthCard client={client} />}
        <Button
          label="Cerrar sesión"
          kind="secondary"
          testID="logout"
          onPress={() => setConfirmLogout(true)}
        />
        <DemoDialog
          content={
            confirmLogout
              ? {
                  real: true,
                  tone: 'urgent',
                  title: '¿Cerrar sesión?',
                  body: 'Este móvil dejará de recibir los SOS y los demás avisos de tu familia hasta que vuelvas a entrar.',
                  confirmLabel: 'Sí, cerrar',
                  onConfirm: onLogout,
                }
              : null
          }
          onClose={() => setConfirmLogout(false)}
        />
        <PhoneSetupGuide app="familia" showDone />
        <AlarmDiagnostics personId={family.protectedPeople[0]?.id ?? null} />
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

type ServerHealth = {
  checked_at: string | null;
  ok: boolean | null;
  problems: string[];
  checks_24h: number;
  purge_last_ok: string | null;
  oldest_location: string | null;
};

/**
 * Estado del servidor (solo el administrador de la plataforma): la vigilancia interna de Supabase
 * revisa cada 5 minutos que los avisos salen y que el borrado de ubicaciones a los 7 días se hace.
 */
function ServerHealthCard({ client }: { client: Client }) {
  const [h, setH] = useState<ServerHealth | null>(null);
  useEffect(() => {
    client
      .rpc<ServerHealth>('server_health', {})
      .then(setH)
      .catch(() => setH(null));
  }, [client]);
  if (!h) return null;
  const days = h.oldest_location
    ? Math.floor((Date.now() - Date.parse(h.oldest_location)) / 86_400_000)
    : null;
  return (
    <View style={styles.card} testID="server-health">
      <AppText variant="overline" color={colors.textMuted}>
        ESTADO DEL SERVIDOR
      </AppText>
      <AppText variant="bodyRegular" color={h.ok === false ? colors.sosText : colors.turquoiseText}>
        {h.checked_at == null
          ? 'La vigilancia aún no se ha ejecutado'
          : h.ok
            ? `Todo en orden · revisado a las ${timeOf(h.checked_at)}`
            : `Problema: ${h.problems.join(' · ')}`}
      </AppText>
      <AppText variant="caption" color={colors.textMuted}>
        Revisiones en 24 h: {h.checks_24h} (una cada 5 min = 288) · Borrado de ubicaciones:{' '}
        {h.purge_last_ok ? `último ${dateTimeOf(h.purge_last_ok)}` : 'aún no ha tocado'} · Ubicación
        más antigua: {days == null ? 'ninguna' : `${days} días`}
      </AppText>
    </View>
  );
}

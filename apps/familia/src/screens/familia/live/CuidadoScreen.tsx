import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Client } from '../../../backend/api';
import { errorMessage } from '../../../backend/labels';
import { colors, radius, shadow, space } from '../../../theme/tokens';
import { Chips } from '../../../ui/Chips';
import { Button, ErrorText } from '../../../ui/forms';
import { AppText } from '../../../ui/primitives';
import { Toggle } from '../../../ui/Toggle';
import { canManage, canSeeLocation, type FamilyData } from './useFamily';
import { MedicationForm, type MedFormRequest } from './MedicationForm';
import { MedicationPanel } from './MedicationPanel';
import { WellbeingEditor } from './WellbeingEditor';
import type { SafeZone } from './ZonesPanel';

type PersonNotices = { protected_person_id: string; battery: boolean; offline: boolean };

/**
 * Pestaña «Cuidado» (0.8.0): todo lo que CORA vigila y pregunta, por persona protegida.
 * Avisos programados («¿Estás bien?»), zonas seguras y avisos automáticos (batería, sin señal).
 */
export function CuidadoScreen({
  client,
  family,
  onOpenMap,
  onFullScreen,
}: {
  client: Client;
  family: FamilyData;
  onOpenMap: (personId: string) => void;
  /** El formulario de medicación ocupa toda la pantalla: la barra de pestañas se quita. */
  onFullScreen: (on: boolean) => void;
}) {
  const people = family.protectedPeople;
  const [personId, setPersonId] = useState<string | null>(people[0]?.id ?? null);
  const person = people.find((p) => p.id === personId) ?? people[0];
  const manage = canManage(family);
  const [form, setForm] = useState<{ personId: string; request: MedFormRequest } | null>(null);
  const [medVersion, setMedVersion] = useState(0);
  const closeForm = useCallback((changed: boolean) => {
    setForm(null);
    if (changed) setMedVersion((v) => v + 1);
  }, []);
  const open = form !== null;
  useEffect(() => {
    onFullScreen(open);
    return () => onFullScreen(false);
  }, [open, onFullScreen]);

  return (
    <View style={styles.root}>
      <SafeAreaView
        style={{ flex: 1 }}
        edges={['top']}
        importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}
      >
        <ScrollView contentContainerStyle={styles.content}>
          <AppText variant="display">Cuidado</AppText>
          <AppText variant="body" color={colors.textMuted}>
            Lo que CORA vigila y pregunta por ti.
          </AppText>
          {people.length === 0 && (
            <View style={styles.card}>
              <AppText variant="bodyRegular" color={colors.textMuted}>
                Todavía no hay ninguna persona protegida. Añádela en la pestaña Familia.
              </AppText>
            </View>
          )}
          {people.length > 1 && (
            <Chips
              items={people.map((p) => ({ key: p.id, label: p.display_name }))}
              selected={(id) => id === person?.id}
              onPick={setPersonId}
              testPrefix="care-person"
            />
          )}
          {person && (
            <>
              <AppText variant="overline" color={colors.textMuted} style={styles.section}>
                AVISOS PROGRAMADOS
              </AppText>
              <View style={[styles.card, shadow.card]}>
                <WellbeingEditor
                  key={person.id}
                  client={client}
                  personId={person.id}
                  personName={person.display_name}
                  canEdit={manage}
                />
              </View>

              <AppText variant="overline" color={colors.textMuted} style={styles.section}>
                MEDICACIÓN
              </AppText>
              <MedicationPanel
                key={`med-${person.id}`}
                client={client}
                personId={person.id}
                personName={person.display_name}
                canEdit={manage}
                version={medVersion}
                onOpen={(request) => setForm({ personId: person.id, request })}
              />

              <AppText variant="overline" color={colors.textMuted} style={styles.section}>
                ZONAS SEGURAS
              </AppText>
              <ZonesSummary
                client={client}
                personId={person.id}
                visible={canSeeLocation(family)}
                onOpenMap={() => onOpenMap(person.id)}
              />

              <AppText variant="overline" color={colors.textMuted} style={styles.section}>
                AVISOS AUTOMÁTICOS
              </AppText>
              <AutoNotices
                key={`auto-${person.id}`}
                client={client}
                personId={person.id}
                canEdit={manage}
              />
            </>
          )}
        </ScrollView>
      </SafeAreaView>
      {form && (
        <MedicationForm
          client={client}
          personId={form.personId}
          request={form.request}
          onClose={closeForm}
        />
      )}
    </View>
  );
}

function ZonesSummary({
  client,
  personId,
  visible,
  onOpenMap,
}: {
  client: Client;
  personId: string;
  visible: boolean;
  onOpenMap: () => void;
}) {
  const [zones, setZones] = useState<SafeZone[] | null>(null);
  useEffect(() => {
    if (!visible) return;
    client
      .select<SafeZone>('safe_zones', `protected_person_id=eq.${personId}&order=created_at.asc`)
      .then(setZones)
      .catch(() => setZones([]));
  }, [client, personId, visible]);
  if (!visible)
    return (
      <View style={styles.card}>
        <AppText variant="bodyRegular" color={colors.textMuted}>
          Para ver las zonas necesitas permiso de ubicación. Pídeselo al administrador.
        </AppText>
      </View>
    );
  const when = (z: SafeZone) =>
    z.notify_enter && z.notify_exit
      ? 'avisa al llegar y al salir'
      : z.notify_enter
        ? 'avisa al llegar'
        : z.notify_exit
          ? 'avisa al salir'
          : 'sin avisos';
  return (
    <View style={[styles.card, shadow.card]} testID="care-zones">
      {zones?.length === 0 && (
        <AppText variant="bodyRegular" color={colors.textMuted}>
          Sin zonas. Crea «Casa» y te avisamos cuando llegue o salga.
        </AppText>
      )}
      {zones?.map((z) => (
        <View key={z.id} style={styles.line}>
          <AppText variant="heading">{z.name}</AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {z.radius_m} m · {when(z)}
          </AppText>
        </View>
      ))}
      <Button label="Gestionar zonas en el mapa" kind="secondary" onPress={onOpenMap} />
    </View>
  );
}

function AutoNotices({
  client,
  personId,
  canEdit,
}: {
  client: Client;
  personId: string;
  canEdit: boolean;
}) {
  const [v, setV] = useState<PersonNotices>({
    protected_person_id: personId,
    battery: true,
    offline: true,
  });
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const [row] = await client.select<PersonNotices>(
      'person_notice_settings',
      `protected_person_id=eq.${personId}&select=protected_person_id,battery,offline`,
    );
    if (row) setV(row);
  }, [client, personId]);
  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);
  const save = async (next: PersonNotices) => {
    setError(null);
    const prev = v;
    setV(next);
    try {
      await client.rpc('save_person_notices', {
        p_protected_person_id: personId,
        p_battery: next.battery,
        p_offline: next.offline,
      });
    } catch (e) {
      setV(prev);
      setError(errorMessage(e));
    }
  };
  return (
    <View style={[styles.card, shadow.card]} testID="care-auto">
      <Toggle
        label="Batería baja"
        detail="Cuando baja del 20 %"
        value={v.battery}
        disabled={!canEdit}
        testID="care-battery"
        onChange={(b) => void save({ ...v, battery: b })}
      />
      <Toggle
        label="Sin señal"
        detail="Si su móvil no da señales en 60 min"
        value={v.offline}
        disabled={!canEdit}
        testID="care-offline"
        onChange={(b) => void save({ ...v, offline: b })}
      />
      <View style={styles.line}>
        <View style={styles.sosRow}>
          <AppText variant="heading" style={{ flex: 1 }}>
            SOS
          </AppText>
          <AppText variant="caption" color={colors.sosText}>
            Siempre activo
          </AppText>
        </View>
        <AppText variant="caption" color={colors.textMuted}>
          El SOS no se puede apagar.
        </AppText>
      </View>
      <ErrorText>{error}</ErrorText>
      {!canEdit && (
        <AppText variant="caption" color={colors.textMuted}>
          Los cambia el administrador. Para dejar de recibirlos tú, ve a Familia → Mis
          notificaciones.
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ivory },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxxl },
  section: { marginTop: space.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
  },
  line: { gap: 2, paddingVertical: space.xs },
  sosRow: { flexDirection: 'row', alignItems: 'center' },
});

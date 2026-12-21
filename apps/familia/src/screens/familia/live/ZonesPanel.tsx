import * as Location from 'expo-location';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { Client } from '../../../backend/api';
import { errorMessage } from '../../../backend/labels';
import { colors, radius, shadow, space } from '../../../theme/tokens';
import { Button, ErrorText, Field } from '../../../ui/forms';
import { AppText } from '../../../ui/primitives';

export type SafeZone = {
  id: string;
  protected_person_id: string;
  name: string;
  lat: number;
  lon: number;
  radius_m: number;
  notify_enter: boolean;
  notify_exit: boolean;
};

const RADII = [100, 250, 500];

/**
 * Zonas seguras de una persona (0.7.0): casa, iglesia, mercado… Se crean en el punto donde está
 * ahora la persona o donde está este móvil. Al entrar o salir, aviso a quien ve su ubicación.
 */
export function ZonesPanel({
  client,
  personId,
  personName,
  personPos,
  zones,
  onClose,
  onChanged,
}: {
  client: Client;
  personId: string;
  personName: string;
  personPos: { lat: number; lon: number } | null;
  zones: SafeZone[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [name, setName] = useState('');
  const [radiusM, setRadiusM] = useState(250);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (pos: { lat: number; lon: number } | null) => {
    setError(null);
    if (!name.trim()) return setError('Ponle un nombre a la zona (por ejemplo, Casa).');
    if (!pos) return setError('Todavía no hay ubicación para ese punto.');
    setBusy(true);
    try {
      await client.rpc('save_safe_zone', {
        p_zone_id: null,
        p_protected_person_id: personId,
        p_name: name.trim(),
        p_lat: pos.lat,
        p_lon: pos.lon,
        p_radius_m: radiusM,
        p_notify_enter: true,
        p_notify_exit: true,
      });
      setName('');
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const here = async () => {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      setError('Para usar tu posición, permite la ubicación a CORA Familia.');
      return null;
    }
    const l = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return { lat: l.coords.latitude, lon: l.coords.longitude };
  };

  return (
    <View style={[styles.panel, shadow.floating]} testID="zones-panel">
      <View style={styles.row}>
        <AppText variant="heading" style={{ flex: 1 }}>
          Zonas seguras de {personName}
        </AppText>
        <Pressable onPress={onClose} accessibilityRole="button" testID="zones-close" hitSlop={12}>
          <AppText variant="heading" color={colors.textMuted}>
            ✕
          </AppText>
        </Pressable>
      </View>
      <AppText variant="caption" color={colors.textMuted}>
        Te avisamos cuando llegue o salga de cada zona.
      </AppText>
      <ScrollView style={{ maxHeight: 140 }}>
        {zones.length === 0 && (
          <AppText variant="body" color={colors.textMuted}>
            Aún no hay zonas.
          </AppText>
        )}
        {zones.map((z) => (
          <View key={z.id} style={styles.zone} testID={`zone-${z.name}`}>
            <AppText variant="body" style={{ flex: 1 }}>
              {z.name} · {z.radius_m} m
            </AppText>
            <Pressable
              onPress={() =>
                void client
                  .rpc('delete_safe_zone', { p_zone_id: z.id })
                  .then(onChanged)
                  .catch((e: unknown) => setError(errorMessage(e)))
              }
              accessibilityRole="button"
              accessibilityLabel={`Borrar ${z.name}`}
              hitSlop={12}
            >
              <AppText variant="caption" color={colors.sosText}>
                Borrar
              </AppText>
            </Pressable>
          </View>
        ))}
      </ScrollView>
      <Field
        label="Nueva zona"
        value={name}
        onChangeText={setName}
        placeholder="Casa, iglesia, mercado…"
        testID="zone-name"
      />
      <View style={styles.row}>
        {RADII.map((r) => (
          <Pressable
            key={r}
            onPress={() => setRadiusM(r)}
            style={[styles.chip, radiusM === r && styles.chipOn]}
            accessibilityRole="button"
            accessibilityState={{ selected: radiusM === r }}
            testID={`zone-radius-${r}`}
          >
            <AppText variant="caption" color={radiusM === r ? colors.surface : colors.text}>
              {r} m
            </AppText>
          </Pressable>
        ))}
      </View>
      <ErrorText>{error}</ErrorText>
      <Button
        label={`Aquí, donde está ${personName}`}
        disabled={busy || !personPos}
        testID="zone-save-person"
        onPress={() => void save(personPos)}
      />
      <Button
        label="Donde estoy yo"
        kind="secondary"
        disabled={busy}
        testID="zone-save-me"
        onPress={() =>
          void here()
            .then((p) => p && save(p))
            .catch((e: unknown) => setError(errorMessage(e)))
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  zone: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  chip: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.divider,
    minHeight: 40,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.deepBlue, borderColor: colors.deepBlue },
});

import { useCallback, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Client } from '../../../backend/api';
import { usePolling } from '../../../backend/usePolling';
import { describeAge, isStale } from '../../../domain/location';
import { LiveMap } from '../../../map/LiveMap';
import type { MapData } from '../../../map/mapHtml';
import { colors, radius, shadow, space } from '../../../theme/tokens';
import { Button } from '../../../ui/forms';
import { Icon } from '../../../ui/Icon';
import { AppText, Avatar } from '../../../ui/primitives';
import { initialsOf } from '../../../domain/names';
import { photoUri } from '../../../media/pickPhoto';
import { canSeeLocation, type FamilyData } from './useFamily';

export type LocationSample = {
  protected_person_id: string;
  lat: number;
  lon: number;
  accuracy_m: number | null;
  battery_pct: number | null;
  recorded_at: string;
};

type Feed = { latest: LocationSample[]; trail: LocationSample[] };

/** Mapa con la ubicación real de las personas protegidas y su recorrido de las últimas 24 h. */
export function MapaLiveScreen({ client, family }: { client: Client; family: FamilyData }) {
  const [focus, setFocus] = useState<string | null>(family.protectedPeople[0]?.id ?? null);
  const load = useCallback(async (): Promise<Feed> => {
    const latest = await client.rpc<LocationSample[]>('latest_locations', {});
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    const trail = focus
      ? await client.select<LocationSample>(
          'location_samples',
          `select=protected_person_id,lat,lon,accuracy_m,battery_pct,recorded_at&protected_person_id=eq.${focus}&recorded_at=gte.${since}&order=recorded_at.asc&limit=1000`,
        )
      : [];
    return { latest, trail };
  }, [client, focus]);
  const { data, error } = usePolling(load, 15_000);

  const now = Date.now();
  const activeSos = new Set(
    family.recentSos
      .filter((e) => e.status === 'received' || e.status === 'accepted')
      .map((e) => e.protected_person_id),
  );
  const people = family.protectedPeople.map((p) => ({
    person: p,
    loc: data?.latest.find((l) => l.protected_person_id === p.id) ?? null,
  }));

  const mapData: MapData = {
    focus,
    trail: (data?.trail ?? []).map((l) => [l.lat, l.lon]),
    people: people.flatMap(({ person, loc }) =>
      loc
        ? [
            {
              id: person.id,
              name: person.display_name,
              lat: loc.lat,
              lon: loc.lon,
              accuracy: loc.accuracy_m,
              ago: describeAge(loc.recorded_at, now),
              stale: isStale(loc.recorded_at, now),
              sos: activeSos.has(person.id),
            },
          ]
        : [],
    ),
  };

  return (
    <View style={styles.root}>
      <LiveMap data={mapData} />
      <SafeAreaView edges={['top']} style={styles.overlay} pointerEvents="box-none">
        {error ? (
          <View style={[styles.banner, shadow.card]}>
            <AppText variant="caption" color={colors.amberText}>
              Sin conexión: mostrando la última posición conocida.
            </AppText>
          </View>
        ) : null}
        {!canSeeLocation(family) ? (
          <View style={[styles.banner, shadow.card]} testID="no-location-permission">
            <AppText variant="caption" color={colors.amberText}>
              No tienes permiso para ver la ubicación. Pídeselo al administrador de la familia.
            </AppText>
          </View>
        ) : null}
        <View style={{ flex: 1 }} pointerEvents="none" />
        {people.map(({ person, loc }) => (
          <Pressable
            key={person.id}
            onPress={() => setFocus(person.id)}
            style={[styles.card, shadow.floating, focus === person.id && styles.cardFocus]}
            testID={`map-person-${person.id}`}
          >
            <View style={styles.row}>
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: activeSos.has(person.id)
                      ? colors.sos
                      : loc && !isStale(loc.recorded_at, now)
                        ? colors.turquoise
                        : colors.offline,
                  },
                ]}
              />
              <Avatar
                initials={initialsOf(person.display_name)}
                tint={colors.sos}
                size={32}
                uri={photoUri(family.avatars[`p:${person.id}`])}
              />
              <AppText variant="heading" style={{ flex: 1 }}>
                {person.display_name}
              </AppText>
              {loc?.battery_pct != null && (
                <View style={styles.row}>
                  <Icon name="battery" size={18} color={colors.textMuted} />
                  <AppText variant="caption" color={colors.textMuted}>
                    {loc.battery_pct}%
                  </AppText>
                </View>
              )}
            </View>
            <AppText variant="body" color={colors.textMuted}>
              {loc
                ? `${isStale(loc.recorded_at, now) ? 'Última posición conocida' : 'Ubicación actual'} · ${describeAge(loc.recorded_at, now)}${loc.accuracy_m ? ` · ±${Math.round(loc.accuracy_m)} m` : ''}`
                : 'Todavía no hay ubicación. Abre CORA Protegido en su teléfono y permite la ubicación «todo el tiempo».'}
            </AppText>
            {loc && (
              <Button
                label="Cómo llegar"
                kind={activeSos.has(person.id) ? 'urgent' : 'secondary'}
                onPress={() =>
                  void Linking.openURL(
                    `https://www.google.com/maps/dir/?api=1&destination=${loc.lat},${loc.lon}`,
                  )
                }
              />
            )}
          </Pressable>
        ))}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ivory },
  overlay: { ...StyleSheet.absoluteFill, padding: space.lg, gap: space.sm },
  banner: { backgroundColor: colors.amberSoft, borderRadius: radius.md, padding: space.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  cardFocus: { borderColor: colors.turquoise },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 12, height: 12, borderRadius: 6 },
});

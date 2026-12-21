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
import { type SafeZone, ZonesPanel } from './ZonesPanel';

export type LocationSample = {
  protected_person_id: string;
  lat: number;
  lon: number;
  accuracy_m: number | null;
  battery_pct: number | null;
  recorded_at: string;
};

type Feed = { latest: LocationSample[]; trail: LocationSample[]; zones: SafeZone[] };

/** Mapa con la ubicación real de las personas protegidas y su recorrido de las últimas 24 h. */
export function MapaLiveScreen({
  client,
  family,
  initialFocus,
}: {
  client: Client;
  family: FamilyData;
  /** 0.8.0: «Ver en el mapa» desde Inicio o «Gestionar zonas» desde Cuidado. */
  initialFocus?: string | null;
}) {
  const [focus, setFocus] = useState<string | null>(
    initialFocus ?? family.protectedPeople[0]?.id ?? null,
  );
  const load = useCallback(async (): Promise<Feed> => {
    const latest = await client.rpc<LocationSample[]>('latest_locations', {});
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    const trail = focus
      ? await client.select<LocationSample>(
          'location_samples',
          `select=protected_person_id,lat,lon,accuracy_m,battery_pct,recorded_at&protected_person_id=eq.${focus}&recorded_at=gte.${since}&order=recorded_at.asc&limit=1000`,
        )
      : [];
    const zones = await client
      .select<SafeZone>('safe_zones', 'order=created_at.asc')
      .catch(() => [] as SafeZone[]);
    return { latest, trail, zones };
  }, [client, focus]);
  const { data, error, refresh } = usePolling(load, 15_000);
  const [zonesOpen, setZonesOpen] = useState(false);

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
    zones: (data?.zones ?? [])
      .filter((z) => z.protected_person_id === focus)
      .map((z) => ({ name: z.name, lat: z.lat, lon: z.lon, radius: z.radius_m })),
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
        {zonesOpen && focus && (
          <ZonesPanel
            client={client}
            personId={focus}
            personName={family.protectedPeople.find((p) => p.id === focus)?.display_name ?? ''}
            personPos={(() => {
              const l = data?.latest.find((x) => x.protected_person_id === focus);
              return l ? { lat: l.lat, lon: l.lon } : null;
            })()}
            zones={(data?.zones ?? []).filter((z) => z.protected_person_id === focus)}
            onClose={() => setZonesOpen(false)}
            onChanged={() => void refresh()}
          />
        )}
        {!zonesOpen &&
          people.map(({ person, loc }) => (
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
              {canSeeLocation(family) && (
                <Button
                  label={(() => {
                    const n = (data?.zones ?? []).filter(
                      (z) => z.protected_person_id === person.id,
                    );
                    return n.length
                      ? `Zonas seguras (${n.map((z) => z.name).join(', ')})`
                      : 'Zonas seguras';
                  })()}
                  kind="secondary"
                  testID={`zones-open-${person.display_name}`}
                  onPress={() => {
                    setFocus(person.id);
                    setZonesOpen(true);
                  }}
                />
              )}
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

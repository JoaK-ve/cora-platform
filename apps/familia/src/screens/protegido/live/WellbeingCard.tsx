import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Client } from '../../../backend/api';
import { describeAge, isStale } from '../../../domain/location';
import { LiveMap } from '../../../map/LiveMap';
import { colors, radius, shadow, space, type } from '../../../theme/tokens';
import { Button } from '../../../ui/forms';
import { AppText } from '../../../ui/primitives';

type Pending = { prompt_id: string; asked_at: string; deadline_at: string } | null;

/**
 * «¿Estás bien?» (0.7.0): si la familia lo tiene activado y hoy toca, aparece arriba con dos
 * botones grandes. «Necesito ayuda» responde y abre la cuenta atrás del SOS.
 */
export function WellbeingCard({
  client,
  deviceId,
  onHelp,
}: {
  client: Client;
  deviceId: string;
  onHelp: () => void;
}) {
  const [pending, setPending] = useState<Pending>(null);
  const [thanks, setThanks] = useState(false);
  const check = useCallback(async () => {
    const p = await client.rpc<Pending>('pending_wellbeing', { p_device_id: deviceId });
    setPending(p ?? null);
  }, [client, deviceId]);
  useEffect(() => {
    void check().catch(() => undefined);
    const id = setInterval(() => void check().catch(() => undefined), 30_000);
    return () => clearInterval(id);
  }, [check]);

  const answer = async (a: 'ok' | 'help') => {
    if (!pending) return;
    await client
      .rpc('answer_wellbeing', {
        p_device_id: deviceId,
        p_prompt_id: pending.prompt_id,
        p_answer: a,
      })
      .catch(() => undefined);
    setPending(null);
    if (a === 'ok') {
      setThanks(true);
      setTimeout(() => setThanks(false), 8000);
    } else onHelp();
  };

  if (thanks)
    return (
      <View style={[styles.card, styles.ok, shadow.card]} testID="wellbeing-thanks">
        <AppText style={type.large.label} color={colors.turquoiseText}>
          Gracias. Se lo hemos dicho a tu familia.
        </AppText>
      </View>
    );
  if (!pending) return null;
  return (
    <View style={[styles.card, shadow.card]} testID="wellbeing-card">
      <AppText style={type.large.title}>¿Estás bien?</AppText>
      <AppText variant="bodyRegular" color={colors.textMuted}>
        Tu familia quiere saber cómo estás hoy.
      </AppText>
      <Button
        label="Sí, estoy bien"
        kind="ok"
        testID="wellbeing-ok"
        onPress={() => void answer('ok')}
      />
      <Button
        label="Necesito ayuda"
        kind="urgent"
        testID="wellbeing-help"
        onPress={() => void answer('help')}
      />
    </View>
  );
}

type Sample = { lat: number; lon: number; accuracy_m: number | null; recorded_at: string };

/** «Mi ubicación» (0.7.0): lo mismo que ve la familia, con la precisión. */
export function MyLocationCard({ client, name }: { client: Client; name: string }) {
  const [open, setOpen] = useState(false);
  const [loc, setLoc] = useState<Sample | null>(null);
  useEffect(() => {
    if (!open) return;
    const load = () =>
      void client
        .rpc<Sample[]>('latest_locations', {})
        .then((r) => setLoc(r[0] ?? null))
        .catch(() => undefined);
    load();
    const id = setInterval(load, 30_000);
    return () => clearInterval(id);
  }, [client, open]);
  const now = Date.now();
  return (
    <View style={[styles.card, shadow.card]} testID="my-location">
      <Button
        label={open ? 'Ocultar mi ubicación' : 'Ver mi ubicación'}
        kind="secondary"
        testID="my-location-toggle"
        onPress={() => setOpen((o) => !o)}
      />
      {open && (
        <>
          <AppText variant="body" color={colors.textMuted} testID="my-location-text">
            {loc
              ? `${isStale(loc.recorded_at, now) ? 'Última posición enviada' : 'Tu familia te ve aquí'} · ${describeAge(loc.recorded_at, now)}${loc.accuracy_m ? ` · precisión ±${Math.round(loc.accuracy_m)} m` : ''}`
              : 'Todavía no se ha enviado ninguna posición.'}
          </AppText>
          {loc && (
            <View style={styles.map}>
              <LiveMap
                data={{
                  focus: 'me',
                  compact: true,
                  trail: [],
                  people: [
                    {
                      id: 'me',
                      name,
                      lat: loc.lat,
                      lon: loc.lon,
                      accuracy: loc.accuracy_m,
                      ago: describeAge(loc.recorded_at, now),
                      stale: isStale(loc.recorded_at, now),
                      sos: false,
                    },
                  ],
                }}
              />
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
  },
  ok: { backgroundColor: colors.turquoiseSoft },
  map: { height: 240, borderRadius: radius.md, overflow: 'hidden' },
});

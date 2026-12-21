import { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import type { Client } from '../../../backend/api';
import { describeAge, isStale } from '../../../domain/location';
import { LiveMap } from '../../../map/LiveMap';
import { dismissWellbeing, onWellbeingPush } from '../../../push/protegidoPush';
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
  hideIdle,
}: {
  client: Client;
  deviceId: string;
  onHelp: () => void;
  /** 0.8.0: con un SOS en curso no se enseña «Estoy bien» (manda el estado del SOS). */
  hideIdle?: boolean;
}) {
  const [pending, setPending] = useState<Pending>(null);
  const [thanks, setThanks] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  // 0.8.0: «Estoy bien» siempre a mano, aunque no haya pregunta (cuenta como respuesta del día).
  const [lastOk, setLastOk] = useState<string | null>(null);
  const check = useCallback(async () => {
    const p = await client.rpc<Pending>('pending_wellbeing', { p_device_id: deviceId });
    setPending(p ?? null);
    if (!p) void dismissWellbeing();
  }, [client, deviceId]);
  useEffect(() => {
    const run = () => void check().catch(() => undefined);
    run();
    // 0.7.1: se comprueba al momento al volver a la app y al llegar o tocar el aviso (antes solo
    // cada 30 s, y al abrir desde el aviso a veces no había botones).
    const id = setInterval(run, 15_000);
    const app = AppState.addEventListener('change', (st) => st === 'active' && run());
    const off = onWellbeingPush(run);
    return () => {
      clearInterval(id);
      app.remove();
      off();
    };
  }, [check]);

  const answer = async (a: 'ok' | 'help') => {
    if (!pending || sending) return;
    setSending(true);
    setFailed(false);
    try {
      await client.rpc('answer_wellbeing', {
        p_device_id: deviceId,
        p_prompt_id: pending.prompt_id,
        p_answer: a,
      });
    } catch {
      // Sin conexión: los botones se quedan para reintentar (antes decía «Gracias» igualmente).
      setSending(false);
      setFailed(true);
      if (a === 'help') onHelp();
      return;
    }
    setSending(false);
    setPending(null);
    void dismissWellbeing();
    if (a === 'ok') {
      setLastOk(new Date().toISOString());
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
  const checkin = async () => {
    if (sending) return;
    setSending(true);
    setFailed(false);
    try {
      await client.rpc('checkin_wellbeing', { p_device_id: deviceId });
    } catch {
      setSending(false);
      setFailed(true);
      return;
    }
    setSending(false);
    setPending(null);
    void dismissWellbeing();
    setLastOk(new Date().toISOString());
    setThanks(true);
    setTimeout(() => setThanks(false), 8000);
  };

  if (!pending && hideIdle) return null;
  if (!pending)
    return (
      <View style={[styles.card, styles.calm]} testID="wellbeing-always">
        <AppText variant="body" color={colors.turquoiseText}>
          {lastOk
            ? `Hoy a las ${new Date(lastOk).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })} dijiste «Estoy bien».`
            : '¿Todo bien? Díselo a tu familia cuando quieras.'}
        </AppText>
        <Button
          label={lastOk ? 'Volver a avisar que estoy bien' : 'Estoy bien'}
          kind="secondary"
          testID="wellbeing-checkin"
          disabled={sending}
          onPress={() => void checkin()}
        />
        {failed && (
          <AppText variant="body" color={colors.sosText}>
            No se pudo enviar. Revisa la conexión y vuelve a pulsar.
          </AppText>
        )}
      </View>
    );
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
        disabled={sending}
        onPress={() => void answer('ok')}
      />
      <Button
        label="Necesito ayuda"
        kind="urgent"
        testID="wellbeing-help"
        disabled={sending}
        onPress={() => void answer('help')}
      />
      {failed && (
        <AppText variant="body" color={colors.sosText} testID="wellbeing-failed">
          No se pudo enviar. Revisa la conexión y vuelve a pulsar.
        </AppText>
      )}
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
  calm: { backgroundColor: colors.turquoiseSoft, gap: space.sm },
  map: { height: 240, borderRadius: radius.md, overflow: 'hidden' },
});

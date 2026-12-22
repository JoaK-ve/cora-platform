import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { randomUUID } from 'expo-crypto';
import { AppState, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, Client, pairDevice, type Pairing } from '../../../backend/api';
import { errorMessage, firstName, nameOf } from '../../../backend/labels';
import { readJson, removeKey, writeJson } from '../../../backend/storage';
import { CONSENT_VERSION, ConsentScreen } from './ConsentScreen';
import {
  getTrackingStatus,
  reportNow,
  setSosMode,
  startTracking,
  stopTracking,
  type TrackingStatus,
} from '../../../location/tracking';
import {
  type Member,
  type ProtectedPerson,
  type SimLocation,
  type SosEvent,
  type SosUpdate,
} from '../../../backend/types';
import { usePolling } from '../../../backend/usePolling';
import { colors, radius, shadow, space, type } from '../../../theme/tokens';
import { DemoDialog, type DemoDialogContent } from '../../../ui/DemoDialog';
import { Button, ErrorText, Field } from '../../../ui/forms';
import { Icon } from '../../../ui/Icon';
import { AppText, Wordmark } from '../../../ui/primitives';
import { SosButton } from '../../../ui/SosButton';
import { PhoneSetupGuide } from '../../../push/PhoneSetupGuide';
import { MyLocationCard, WellbeingCard } from './WellbeingCard';
import { MedicationCard, medDiag } from './MedicationCard';
import { clearMedications } from '../../../meds/medSync';
import { registerProtegidoPush } from '../../../push/protegidoPush';
import { isSosLink } from '../../../widget/sos';
import { SosCountdown } from '../../../widget/SosCountdown';
import { hasWidget, pinWidget, updateWidget, widgetDiag } from '../../../widget/widget';
import { APP_VERSION, versionLabel } from '../../../version';

const PAIRING_KEY = 'cora.demo.pairing';
/** Consentimiento (DP-05) guardado en el teléfono: versión aceptada o «solo SOS». */
const CONSENT_KEY = 'cora.consent';
type ConsentState = { version: string; accepted: boolean };
const PENDING_KEY = 'cora.demo.pendingSos';
/** El usuario confirmó que ya puso el widget a mano (lanzadores que no avisan a la app). */
const WIDGET_DONE_KEY = 'cora.widgetDone';
/**
 * Código de lugar que exige `create_sos` (heredado de la demo). La posición real viaja aparte, con
 * `report_locations`, y la familia la ve en el mapa.
 */
const SIM_LOCATION: SimLocation = 'SIM-01';

type Pending = { key: string; createdAt: string; source?: 'widget' | 'button' };

/** El enlace con el que arrancó la app solo cuenta una vez (no al volver a montar Home). */
let initialLinkHandled = false;

/** CORA Protegido conectado al backend (Supabase en la nube). */
export function ProtegidoLiveApp({ onSwitchProfile }: { onSwitchProfile?: () => void }) {
  const client = useMemo(() => new Client('protegido'), []);
  const [pairing, setPairing] = useState<Pairing | null>(() =>
    client.session ? readJson<Pairing>(PAIRING_KEY) : null,
  );

  const [consent, setConsent] = useState<ConsentState | null>(() =>
    readJson<ConsentState>(CONSENT_KEY),
  );

  const unpair = useCallback(() => {
    void stopTracking();
    clearMedications();
    client.setSession(null);
    removeKey(PAIRING_KEY);
    removeKey(PENDING_KEY);
    removeKey(CONSENT_KEY);
    setConsent(null);
    setPairing(null);
  }, [client]);

  if (!pairing || !client.session) {
    return (
      <PairingScreen
        onPaired={(p, s) => {
          client.setSession(s);
          writeJson(PAIRING_KEY, p);
          setPairing(p);
        }}
        onSwitchProfile={onSwitchProfile}
      />
    );
  }
  if (!consent || (consent.accepted && consent.version !== CONSENT_VERSION)) {
    return (
      <ConsentScreen
        client={client}
        deviceId={pairing.device_id}
        onDone={(accepted) => {
          const c = { version: CONSENT_VERSION, accepted };
          writeJson(CONSENT_KEY, c);
          if (!accepted) void stopTracking();
          setConsent(c);
        }}
      />
    );
  }
  return (
    <Home
      client={client}
      pairing={pairing}
      shareLocation={consent.accepted}
      onWithdraw={async () => {
        await client.rpc('withdraw_consent', { p_device_id: pairing.device_id });
        await stopTracking();
        const c = { version: CONSENT_VERSION, accepted: false };
        writeJson(CONSENT_KEY, c);
        setConsent(c);
      }}
      onReconsent={() => {
        removeKey(CONSENT_KEY);
        setConsent(null);
      }}
      onUnpaired={unpair}
      onSwitchProfile={onSwitchProfile}
    />
  );
}

function PairingScreen({
  onPaired,
  onSwitchProfile,
}: {
  onPaired: (p: Pairing, s: NonNullable<Client['session']>) => void;
  onSwitchProfile?: () => void;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <SafeAreaView style={styles.root}>
      <Header onSwitchProfile={onSwitchProfile} />
      <View style={[styles.card, shadow.card, { marginTop: space.xxl }]}>
        <AppText style={type.large.title}>Vincular este teléfono</AppText>
        <AppText variant="bodyRegular" color={colors.textMuted} style={type.large.body}>
          Escribe el código que te ha dado tu familia. Solo sirve una vez.
        </AppText>
        <Field
          label="Código"
          value={code}
          onChangeText={(v) => setCode(v.toUpperCase())}
          placeholder="XXXX-XXXX"
          autoCapitalize="characters"
          large
          testID="pairing-input"
        />
        <Button
          label="Vincular"
          disabled={busy || code.replace(/[^0-9A-Z]/g, '').length !== 8}
          testID="pair"
          onPress={async () => {
            setBusy(true);
            setError(null);
            try {
              const r = await pairDevice(
                code.trim(),
                Platform.OS === 'android' ? 'Teléfono Android' : 'Navegador de demo',
              );
              onPaired(r.pairing, r.session);
            } catch (e) {
              setError(errorMessage(e));
            } finally {
              setBusy(false);
            }
          }}
        />
        <ErrorText>{error}</ErrorText>
      </View>
    </SafeAreaView>
  );
}

type View_ = {
  event: SosEvent | null;
  updates: SosUpdate[];
  members: Member[];
  me: ProtectedPerson | null;
};

function Home({
  client,
  pairing,
  shareLocation,
  onWithdraw,
  onReconsent,
  onUnpaired,
  onSwitchProfile,
}: {
  client: Client;
  pairing: Pairing;
  shareLocation: boolean;
  onWithdraw: () => Promise<void>;
  onReconsent: () => void;
  onUnpaired: () => void;
  onSwitchProfile?: () => void;
}) {
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const load = useCallback(async (): Promise<View_> => {
    const [events, members, people] = await Promise.all([
      client.select<SosEvent>(
        'sos_events',
        `protected_person_id=eq.${pairing.protected_person_id}&order=received_at.desc&limit=1`,
      ),
      client.select<Member>('workspace_members', `workspace_id=eq.${pairing.workspace_id}`),
      client.select<ProtectedPerson>('protected_people', `id=eq.${pairing.protected_person_id}`),
    ]);
    const event = events[0] ?? null;
    const updates = event
      ? await client.select<SosUpdate>(
          'sos_event_updates',
          `sos_event_id=eq.${event.id}&order=created_at.asc`,
        )
      : [];
    return { event, updates, members, me: people[0] ?? null };
  }, [client, pairing]);
  const { data, error, refresh } = usePolling(load, 2000);
  const [pending, setPending] = useState<Pending | null>(() => readJson<Pending>(PENDING_KEY));
  const [sendError, setSendError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DemoDialogContent | null>(null);
  const sending = useRef(false);
  const [tracking, setTracking] = useState<TrackingStatus | null>(null);
  const [countdown, setCountdown] = useState(false);

  // Ubicación: al abrir, se pide permiso (la primera vez) y se arranca el seguimiento.
  useEffect(() => {
    let alive = true;
    if (!shareLocation) {
      // Consentimiento retirado o «solo SOS»: no se comparte la ubicación.
      void stopTracking();
      return () => {
        alive = false;
      };
    }
    void startTracking()
      .then((t) => alive && setTracking(t))
      .then(() => reportNow());
    const id = setInterval(
      () => void getTrackingStatus().then((t) => alive && setTracking(t)),
      30_000,
    );
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [shareLocation]);

  // Versión de la app en el servidor: desde 0.6.0 la familia recibe «sin noticias del móvil» si
  // deja de enviar posiciones (este teléfono las manda cada 5 min aunque no se mueva).
  useEffect(() => {
    void client
      .rpc('device_hello', { p_device_id: pairing.device_id, p_app_version: APP_VERSION })
      .catch(() => undefined);
  }, [client, pairing.device_id]);
  // 0.7.1: token de avisos de Google para que el «¿Estás bien?» llegue a su hora.
  useEffect(() => {
    void registerProtegidoPush(client);
  }, [client]);

  // Un dispositivo revocado (o sesión perdida) vuelve a la pantalla de vinculación.
  useEffect(() => {
    if (
      error instanceof ApiError &&
      (error.status === 401 || error.status === 403 || error.code === 'no_session')
    )
      onUnpaired();
    if (data && !data.me) onUnpaired();
  }, [error, data, onUnpaired]);

  // Cola de envío: la pulsación se guarda con su clave de idempotencia y se reintenta hasta que el
  // servidor responde. Reintentar nunca duplica la alerta.
  const flush = useCallback(async () => {
    const p = readJson<Pending>(PENDING_KEY);
    if (!p || sending.current) return;
    sending.current = true;
    try {
      const res = await client.rpc<{ alert_id?: string }>('create_sos', {
        p_device_id: pairing.device_id,
        p_idempotency_key: p.key,
        p_sim_location_code: SIM_LOCATION,
        p_created_at_device: p.createdAt,
      });
      // Para los tiempos del SOS: de dónde salió (widget o botón). No bloquea ni reintenta.
      if (res?.alert_id && p.source)
        void client
          .rpc('set_sos_source', {
            p_device_id: pairing.device_id,
            p_alert_id: res.alert_id,
            p_source: p.source,
          })
          .catch(() => undefined);
      removeKey(PENDING_KEY);
      setPending(null);
      setSendError(null);
      await refresh();
    } catch (e) {
      if (e instanceof ApiError && e.status >= 400 && e.status < 500) {
        removeKey(PENDING_KEY);
        setPending(null);
        setSendError('No se ha podido avisar. Llama directamente a tu familia.');
      } else {
        setSendError('Sin conexión. Se reintentará automáticamente.');
      }
    } finally {
      sending.current = false;
    }
  }, [client, pairing, refresh]);

  useEffect(() => {
    void flush();
    const id = setInterval(() => void flush(), 3000);
    return () => clearInterval(id);
  }, [flush]);

  const sosSource = useRef<'widget' | 'button'>('button');
  const sendSos = useCallback(() => {
    const p: Pending = {
      key: randomUUID(),
      createdAt: new Date().toISOString(),
      source: sosSource.current,
    };
    writeJson(PENDING_KEY, p);
    setPending(p);
    setDialog(null);
    setCountdown(false);
    void flush();
    // 0.8.2: el SOS no espera al GPS; detrás va la posición fresca y el modo SOS (cada 30 s).
    void setSosMode(true);
    void reportNow(true);
    void updateWidget({ lastSosAt: p.createdAt });
  }, [flush]);

  // Widget de la pantalla de inicio: su toque abre la app con cora-protegido://sos y aquí se
  // muestra la cuenta atrás de 5 s (con «Cancelar»).
  useEffect(() => {
    if (!initialLinkHandled) {
      initialLinkHandled = true;
      void Linking.getInitialURL().then((url) => {
        if (!isSosLink(url)) return;
        sosSource.current = 'widget';
        setCountdown(true);
      });
    }
    const sub = Linking.addEventListener('url', ({ url }) => {
      if (!isSosLink(url)) return;
      sosSource.current = 'widget';
      setCountdown(true);
    });
    return () => sub.remove();
  }, []);
  const cancelCountdown = useCallback(() => setCountdown(false), []);

  // Botón para poner el widget SOS en la pantalla de inicio sin buscarlo en los menús.
  const [widgetPlaced, setWidgetPlaced] = useState(true);
  const [widgetDismissed, setWidgetDismissed] = useState(
    () => readJson<boolean>(WIDGET_DONE_KEY) === true,
  );
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const check = () => {
      void hasWidget().then(setWidgetPlaced);
      void updateWidget({});
    };
    check();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && check());
    const link = Linking.addEventListener('url', check);
    // Tras pedir al lanzador que lo coloque, se vuelve a mirar un rato (la confirmación es suya).
    const id = setInterval(check, 5000);
    return () => {
      sub.remove();
      link.remove();
      clearInterval(id);
    };
  }, []);

  // Línea de estado del widget: ubicación y último SOS.
  useEffect(() => {
    if (!tracking) return;
    const location =
      tracking.permission === 'background'
        ? 'on'
        : tracking.permission === 'foreground'
          ? 'partial'
          : 'off';
    void updateWidget({ location });
  }, [tracking]);
  const lastReceived = data?.event?.received_at ?? null;
  useEffect(() => {
    if (lastReceived) void updateWidget({ lastSosAt: lastReceived });
  }, [lastReceived]);

  const event = data?.event ?? null;
  const active = event && (event.status === 'received' || event.status === 'accepted');
  const escalated = data?.updates.some((u) => u.event_type === 'escalated_first');
  const seenByFamily = data?.updates.some((u) => u.event_type === 'seen') ?? false;
  const connected = !error;

  // Modo SOS del seguimiento: cada 30 s mientras haya un aviso en camino o una alerta abierta.
  const sosOpen = !!pending || !!active;
  const loaded = data !== undefined && data !== null;
  useEffect(() => {
    if (!sosOpen) {
      if (loaded) void setSosMode(false);
      return;
    }
    void setSosMode(true);
    // Se renueva mientras siga abierta (si no, caduca sola a los 30 min).
    const id = setInterval(() => void setSosMode(true), 5 * 60_000);
    return () => clearInterval(id);
  }, [sosOpen, loaded]);

  let state: { title: string; detail: string; tone: 'urgent' | 'attention' | 'ok' } | null = null;
  if (pending)
    state = {
      title: 'Enviando aviso…',
      detail: sendError ?? 'Conectando con tu familia',
      tone: 'attention',
    };
  else if (event?.status === 'received')
    state = escalated
      ? {
          title: 'Nadie ha confirmado todavía',
          detail: 'Hemos vuelto a avisar a tu familia. Si puedes, llámales.',
          tone: 'urgent',
        }
      : {
          title: seenByFamily ? 'Tu familia ha recibido el aviso' : 'Aviso enviado a tu familia',
          detail: 'Esperando a que alguien confirme',
          tone: 'urgent',
        };
  else if (event?.status === 'accepted')
    state = {
      title: `${firstName(nameOf(data?.members ?? [], event.accepted_by))} está en ello`,
      detail: 'Tu familia ya sabe que necesitas ayuda',
      tone: 'attention',
    };
  else if (
    event?.status === 'resolved' &&
    Date.now() - new Date(event.resolved_at ?? 0).getTime() < 10 * 60_000
  )
    state = {
      title: 'Alerta resuelta',
      detail: 'Tu familia la ha marcado como atendida',
      tone: 'ok',
    };
  else if (
    event?.status === 'cancelled' &&
    Date.now() - new Date(event.cancelled_at ?? 0).getTime() < 10 * 60_000
  )
    state = { title: 'Aviso cancelado', detail: 'Has indicado que estás bien', tone: 'ok' };

  const toneBg = { urgent: colors.sosSoft, attention: colors.amberSoft, ok: colors.turquoiseSoft };
  const toneFg = { urgent: colors.sosText, attention: colors.amberText, ok: colors.turquoiseText };

  return (
    <SafeAreaView style={styles.root}>
      <Header
        onSwitchProfile={onSwitchProfile}
        onPinWidget={
          widgetPlaced || widgetDismissed
            ? undefined
            : async () => {
                const ok = await pinWidget();
                if (!ok)
                  setDialog({
                    title: 'Botón SOS en la pantalla de inicio',
                    body: 'Junta dos dedos sobre la pantalla de inicio, toca «Widgets», busca CORA Protegido y elige «SOS de CORA». Cuando esté puesto, toca «Ya lo he puesto».',
                    confirmLabel: 'Ya lo he puesto',
                    onConfirm: () => {
                      writeJson(WIDGET_DONE_KEY, true);
                      setWidgetDismissed(true);
                      setDialog(null);
                    },
                    real: true,
                  });
              }
        }
      />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        testID="protegido-scroll"
      >
        <View style={styles.greeting}>
          <AppText variant="bodyRegular" color={colors.textMuted} style={type.large.body}>
            Hola,
          </AppText>
          <AppText style={type.large.title}>{data?.me?.display_name ?? '…'}</AppText>
        </View>

        <MedicationCard client={client} deviceId={pairing.device_id} />

        <WellbeingCard
          client={client}
          deviceId={pairing.device_id}
          hideIdle={!!state}
          onHelp={() => {
            sosSource.current = 'button';
            setCountdown(true);
          }}
        />

        <View style={[styles.card, shadow.card]}>
          <Line
            icon="signal"
            title={connected ? 'Conectado' : 'Sin conexión'}
            detail={connected ? 'Con tu familia, por internet' : 'Se reintentará automáticamente'}
            ok={connected}
          />
          <View style={styles.divider} />
          <Pressable
            onPress={() => (shareLocation ? void startTracking().then(setTracking) : onReconsent())}
            accessibilityRole="button"
            testID="location-status"
          >
            <Line
              icon="pin"
              {...(shareLocation
                ? locationLine(tracking)
                : {
                    title: 'No compartes tu ubicación',
                    detail: 'Toca aquí si quieres compartirla con tu familia',
                    ok: false,
                  })}
            />
          </Pressable>
        </View>
        {shareLocation && <MyLocationCard client={client} name={data?.me?.display_name ?? ''} />}

        {state && (
          <View
            style={[styles.state, { backgroundColor: toneBg[state.tone] }]}
            accessibilityLiveRegion="polite"
            testID="sos-state"
          >
            <AppText style={[type.large.label, { color: toneFg[state.tone] }]}>
              {state.title}
            </AppText>
            <AppText variant="body" color={toneFg[state.tone]}>
              {state.detail}
              {event && active && event.press_count > 1
                ? ` · ${event.press_count} pulsaciones`
                : ''}
            </AppText>
            <SosSteps
              reached={
                pending
                  ? 0
                  : event?.status === 'resolved'
                    ? 4
                    : event?.status === 'accepted'
                      ? 3
                      : seenByFamily
                        ? 2
                        : event?.status === 'received'
                          ? 1
                          : -1
              }
              color={toneFg[state.tone]}
            />
            {event?.status === 'received' && !pending && (
              <Button
                label="Cancelar: estoy bien"
                kind="secondary"
                testID="cancel-sos"
                onPress={async () => {
                  try {
                    await client.rpc('cancel_sos', { p_alert_id: event.id });
                  } catch (e) {
                    setSendError(errorMessage(e));
                  }
                  await refresh();
                }}
              />
            )}
          </View>
        )}

        {/* 0.5.0: un toque y cuenta atrás de 5 s cancelable, igual que el widget (pedido por JoaK). */}
        <SosButton
          tap
          compact={Boolean(active || pending)}
          onComplete={() => {
            sosSource.current = 'button';
            setCountdown(true);
          }}
          accessibilityLabel="SOS. Toca para avisar a tu familia; tendrás 5 segundos para cancelar."
        />
        <View style={{ paddingBottom: space.xl }}>
          <AppText variant="caption" color={colors.textSubtle} style={{ textAlign: 'center' }}>
            CORA avisa a tu familia. En una emergencia grave, llama al 112.
          </AppText>
          {Platform.OS === 'android' && <PhoneSetupGuide app="protegido" showDone />}
          {shareLocation && !confirmWithdraw && (
            <Button
              label="Dejar de compartir mi ubicación"
              kind="secondary"
              testID="consent-withdraw"
              onPress={() => setConfirmWithdraw(true)}
            />
          )}
          {shareLocation && confirmWithdraw && (
            <View style={{ gap: space.sm }}>
              <AppText variant="bodyRegular" style={{ textAlign: 'center' }}>
                Tu familia dejará de ver dónde estás. El botón SOS seguirá funcionando.
              </AppText>
              <Button
                label="Sí, dejar de compartirla"
                testID="consent-withdraw-confirm"
                onPress={() =>
                  void onWithdraw()
                    .catch((e: unknown) => setSendError(errorMessage(e)))
                    .finally(() => setConfirmWithdraw(false))
                }
              />
              <Button
                label="No, seguir compartiéndola"
                kind="secondary"
                onPress={() => setConfirmWithdraw(false)}
              />
            </View>
          )}
          <AppText
            variant="caption"
            color={colors.textSubtle}
            style={{ textAlign: 'center', marginTop: space.xs }}
            testID="app-version"
          >
            {versionLabel()}
          </AppText>
          {Platform.OS === 'android' && (
            <AppText
              variant="caption"
              color={colors.textSubtle}
              style={{ textAlign: 'center' }}
              testID="widget-diag"
            >
              Widget: {widgetDiag()}
            </AppText>
          )}
          {Platform.OS === 'android' && (
            <AppText
              variant="caption"
              color={colors.textSubtle}
              style={{ textAlign: 'center' }}
              testID="med-diag"
            >
              Medicación: {medDiag()}
            </AppText>
          )}
        </View>
      </ScrollView>
      <DemoDialog content={dialog} onClose={() => setDialog(null)} />
      <SosCountdown visible={countdown} onSend={sendSos} onCancel={cancelCountdown} />
    </SafeAreaView>
  );
}

function locationLine(t: TrackingStatus | null): { title: string; detail: string; ok: boolean } {
  if (!t) return { title: 'Ubicación', detail: 'Comprobando…', ok: false };
  const last = t.lastSentAt
    ? ` · enviada ${new Date(t.lastSentAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`
    : '';
  if (t.permission === 'none')
    return {
      title: 'Ubicación desactivada',
      detail: 'Toca aquí para compartirla con tu familia',
      ok: false,
    };
  if (t.permission === 'foreground')
    return {
      title: 'Ubicación solo con CORA abierta',
      detail: `Toca y elige «Permitir todo el tiempo»${last}`,
      ok: false,
    };
  return {
    title: 'Ubicación compartida',
    detail: `Tu familia sabe dónde estás${last}`,
    ok: t.running,
  };
}

function Header({
  onSwitchProfile,
  onPinWidget,
}: {
  onSwitchProfile?: () => void;
  onPinWidget?: () => void;
}) {
  return (
    <View style={styles.header}>
      <Wordmark size={20} />
      <View style={{ flex: 1 }} />
      {onPinWidget && (
        <Pressable
          onPress={onPinWidget}
          style={styles.pinBtn}
          accessibilityRole="button"
          accessibilityLabel="Poner el botón SOS en la pantalla de inicio"
          testID="pin-widget"
        >
          <AppText variant="caption" color={colors.sosText}>
            + SOS en inicio
          </AppText>
        </Pressable>
      )}
      {onSwitchProfile && (
        <Pressable
          onPress={onSwitchProfile}
          style={styles.headerBtn}
          accessibilityRole="button"
          accessibilityLabel="Cambiar de experiencia"
        >
          <Icon name="swap" size={20} color={colors.textMuted} />
        </Pressable>
      )}
    </View>
  );
}

const STEPS = ['Enviada', 'Recibida', 'Aceptada', 'Resuelta'] as const;

/** Progreso visible de la alerta: enviada → recibida por la familia → aceptada → resuelta. */
function SosSteps({ reached, color }: { reached: number; color: string }) {
  if (reached < 0) return null;
  return (
    <View style={styles.steps} testID={`sos-steps-${reached}`}>
      {STEPS.map((label, i) => {
        const done = i < reached;
        return (
          <View
            key={label}
            style={styles.step}
            accessibilityLabel={`${label}: ${done ? 'sí' : 'todavía no'}`}
          >
            <View
              style={[
                styles.stepDot,
                { borderColor: color, backgroundColor: done ? color : 'transparent' },
              ]}
            >
              {done && <Icon name="check" size={14} color={colors.surface} strokeWidth={3} />}
            </View>
            <AppText variant="caption" color={color} style={{ opacity: done ? 1 : 0.6 }}>
              {label}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

function Line({
  icon,
  title,
  detail,
  ok,
}: {
  icon: 'signal' | 'pin';
  title: string;
  detail: string;
  ok: boolean;
}) {
  return (
    <View style={styles.line}>
      <View style={styles.lineIcon}>
        <Icon name={icon} size={22} color={colors.turquoiseText} strokeWidth={2.4} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText style={[type.large.label, { color: colors.text }]}>{title}</AppText>
        <AppText variant="body" color={colors.textMuted}>
          {detail}
        </AppText>
      </View>
      <View style={[styles.dot, { backgroundColor: ok ? colors.turquoise : colors.offline }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  pinBtn: {
    minHeight: 44,
    paddingHorizontal: space.md,
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.sosSoft,
  },
  root: { flex: 1, backgroundColor: colors.ivory, paddingHorizontal: space.xl },
  scroll: { flexGrow: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingTop: space.sm,
    minHeight: 48,
  },
  headerBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  greeting: { marginTop: space.lg, gap: 2 },
  card: {
    marginTop: space.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  lineIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.turquoiseSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 14, height: 14, borderRadius: 7 },
  divider: { height: 1, backgroundColor: colors.divider },
  state: { marginTop: space.lg, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  steps: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: space.xs },
  step: { alignItems: 'center', gap: 4, flex: 1 },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

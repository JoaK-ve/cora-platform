import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { CoraAlarm } from '../../modules/cora-alarm';
import { readJson, writeJson } from '../backend/storage';
import { brandOf, type Brand } from '../domain/brand';
import { getTrackingStatus, startTracking } from '../location/tracking';
import { colors, radius, space } from '../theme/tokens';
import { Button } from '../ui/forms';
import { AppText } from '../ui/primitives';

type App = 'familia' | 'protegido';

type Item = {
  id: string;
  title: string;
  hint: string;
  /** null = el teléfono no deja comprobarlo: lo confirma la persona con «Ya está». */
  ok: boolean | null;
  open: () => void;
};

const manualKey = (id: string) => `cora.setup.${id}`;

/**
 * Guía de ajustes del móvil (0.6.0): detecta la marca y enseña, con su estado, cada ajuste que
 * puede retrasar o parar CORA, con un botón que abre la pantalla exacta. Lo que Android deja leer
 * sale con ✓ / ✗ real; lo que no (inicio automático, permisos propios de Xiaomi) lo marca la
 * persona con «Ya está». Sirve igual para Honor, Xiaomi, Samsung, OPPO… (no se trabaja por marca).
 */
export function PhoneSetupGuide({
  app,
  showDone,
  title = 'Ajustes del móvil',
}: {
  app: App;
  /** true: lista completa con lo que ya está bien (diagnóstico). false: solo lo pendiente. */
  showDone: boolean;
  title?: string;
}) {
  // 0.8.0: memorizado. Con una marca desconocida brandOf devuelve un objeto nuevo en cada render y
  // el efecto de abajo se repetía sin fin (CPU y batería; se vio en la web).
  const manufacturer = CoraAlarm.manufacturer();
  const brand = useMemo(() => brandOf(manufacturer), [manufacturer]);
  const [items, setItems] = useState<Item[]>([]);
  const refresh = useCallback(async () => setItems(await buildItems(app, brand)), [app, brand]);
  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void refresh());
    return () => sub.remove();
  }, [refresh]);
  if (!CoraAlarm.available) return null;
  const pending = items.filter((i) => i.ok !== true);
  const visible = showDone ? items : pending;
  if (visible.length === 0) return null;
  return (
    <View
      style={[styles.box, pending.length > 0 && !showDone && styles.urgent]}
      testID="phone-setup"
    >
      <AppText variant="heading">{title}</AppText>
      <AppText variant="caption" color={colors.textMuted} testID="phone-setup-summary">
        {brand.label} · {items.length - pending.length} de {items.length} listos
        {pending.length > 0 ? ' · lo pendiente puede retrasar los avisos' : ''}
      </AppText>
      {visible.map((i) => (
        <View key={i.id} style={styles.item} testID={`setup-${i.id}`}>
          <AppText variant="body">
            {i.ok === true ? '✓' : i.ok === false ? '✗' : '?'} {i.title}
          </AppText>
          {i.ok !== true && (
            <>
              <AppText variant="caption" color={colors.textMuted}>
                {i.hint}
              </AppText>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Button label="Abrir" kind="secondary" onPress={i.open} />
                </View>
                {i.ok === null && (
                  <View style={{ flex: 1 }}>
                    <Button
                      label="Ya está"
                      kind="secondary"
                      onPress={() => {
                        writeJson(manualKey(i.id), true);
                        void refresh();
                      }}
                    />
                  </View>
                )}
              </View>
            </>
          )}
        </View>
      ))}
    </View>
  );
}

const manual = (id: string): boolean | null => (readJson<boolean>(manualKey(id)) ? true : null);

async function buildItems(app: App, brand: Brand): Promise<Item[]> {
  const items: Item[] = [];
  const appName = app === 'familia' ? 'CORA Familia' : 'CORA Protegido';

  const n = await Notifications.getPermissionsAsync().catch(() => null);
  items.push({
    id: 'notifications',
    title: 'Avisos permitidos',
    hint:
      app === 'familia'
        ? `Sin este permiso no llega ningún SOS. Toca «Abrir» y activa las notificaciones de ${appName}.`
        : `Para que te lleguen el «¿Estás bien?» de tu familia y la medicación. Toca «Abrir» y activa las notificaciones de ${appName}.`,
    ok: n ? n.granted : null,
    open: () =>
      void Notifications.requestPermissionsAsync().then((r) => {
        if (!r.granted) CoraAlarm.openAppSettings();
      }),
  });

  if (app === 'protegido') {
    const t = await getTrackingStatus().catch(() => null);
    items.push({
      id: 'location',
      title: 'Ubicación «todo el tiempo»',
      hint: 'Así tu familia sabe dónde estás aunque CORA esté cerrada. Toca «Abrir» y elige «Permitir todo el tiempo».',
      ok: t ? t.permission === 'background' : null,
      open: () =>
        void startTracking().then((s) => {
          if (s.permission !== 'background') CoraAlarm.openAppSettings();
        }),
    });
  }

  items.push({
    id: 'battery',
    title: 'Sin ahorro de batería para CORA',
    hint: brand.batteryHint,
    ok: CoraAlarm.ignoresBatteryOptimizations(),
    open: () => CoraAlarm.requestIgnoreBatteryOptimizations(),
  });

  if (brand.autostart) {
    items.push({
      id: 'autostart',
      title: 'Inicio automático',
      hint: brand.autostartHint.replace('{app}', appName),
      ok: manual('autostart'),
      open: () => void CoraAlarm.openAutostartSettings(),
    });
  }

  if (CoraAlarm.available) {
    items.push({
      id: 'fullscreen',
      title: app === 'familia' ? 'SOS a pantalla completa' : 'Medicación a pantalla completa',
      hint:
        app === 'familia'
          ? 'Para que el SOS se vea como una llamada aunque el móvil esté bloqueado.'
          : 'Para que el aviso de la medicación se vea grande aunque el móvil esté bloqueado.',
      ok: CoraAlarm.canFullScreen(),
      open: () => CoraAlarm.openFullScreenSettings(),
    });
    items.push({
      id: 'overlay',
      title: 'Mostrar sobre otras apps',
      hint: `Activa «Mostrar sobre otras apps» para ${appName}: ${app === 'familia' ? 'la pantalla roja' : 'la pantalla de la medicación'} se abre al instante.`,
      ok: CoraAlarm.canOverlay(),
      open: () => CoraAlarm.openOverlaySettings(),
    });
  }

  if (brand.id === 'xiaomi') {
    items.push({
      id: 'miui',
      title: 'Permisos propios de Xiaomi',
      hint:
        app === 'familia'
          ? 'Activa «Mostrar en pantalla de bloqueo», «Ventanas emergentes» y «Mostrar ventanas emergentes mientras se ejecuta en segundo plano». Sin ellos la pantalla roja tarda o no sale.'
          : 'Activa «Mostrar en pantalla de bloqueo» y «Ventanas emergentes mientras se ejecuta en segundo plano».',
      ok: manual('miui'),
      open: () => void CoraAlarm.openMiuiPermissions(),
    });
  }
  return items;
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
  },
  urgent: { backgroundColor: colors.sosSoft },
  item: { gap: 4, paddingTop: space.xs },
  row: { flexDirection: 'row', gap: space.sm },
});

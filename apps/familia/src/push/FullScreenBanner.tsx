import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { CoraAlarm } from '../../modules/cora-alarm';
import { readJson, writeJson } from '../backend/storage';
import { colors, radius, space } from '../theme/tokens';
import { Button } from '../ui/forms';
import { AppText } from '../ui/primitives';

const AUTOSTART_KEY = 'cora.autostartDone';
const needsAutostart = () =>
  /honor|huawei|xiaomi|redmi|poco|oppo|realme|oneplus|vivo|iqoo/.test(CoraAlarm.manufacturer()) &&
  !readJson<boolean>(AUTOSTART_KEY);

const check = () => ({
  fullScreen: CoraAlarm.canFullScreen(),
  battery: CoraAlarm.ignoresBatteryOptimizations(),
  autostart: !needsAutostart(),
  overlay: CoraAlarm.canOverlay(),
});

/**
 * Avisos en CORA Familia cuando Android puede retrasar u ocultar el SOS: ahorro de batería (Doze
 * retrasa los avisos con el móvil bloqueado) o pantalla completa no permitida (Android 14+).
 */
export function FullScreenBanner() {
  const [state, setState] = useState(check);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setState(check());
    });
    return () => sub.remove();
  }, []);
  if (!CoraAlarm.available) return null;
  return (
    <>
      {!state.battery && (
        <View style={styles.box} testID="battery-banner">
          <AppText variant="heading" color={colors.sosText}>
            Que el SOS llegue al instante
          </AppText>
          <AppText variant="caption" color={colors.sosText}>
            Con el móvil bloqueado, el ahorro de batería puede retrasar los avisos. Toca y elige
            «Permitir».
          </AppText>
          <Button label="Permitir" onPress={() => CoraAlarm.requestIgnoreBatteryOptimizations()} />
        </View>
      )}
      {!state.autostart && (
        <View style={styles.box} testID="autostart-banner">
          <AppText variant="heading" color={colors.sosText}>
            Permite que CORA se inicie sola
          </AppText>
          <AppText variant="caption" color={colors.sosText}>
            Toca «Abrir», busca CORA Familia y activa el inicio automático (en Honor: quita
            «Gestionar automáticamente» y deja las tres opciones activadas). El teléfono no deja que
            lo haga la app.
          </AppText>
          <Button label="Abrir" onPress={() => CoraAlarm.openAutostartSettings()} />
          <Button
            label="Ya está"
            kind="secondary"
            onPress={() => {
              writeJson(AUTOSTART_KEY, true);
              setState(check());
            }}
          />
        </View>
      )}
      {!state.overlay && (
        <View style={styles.box} testID="overlay-banner">
          <AppText variant="heading" color={colors.sosText}>
            Que el SOS se abra en rojo
          </AppText>
          <AppText variant="caption" color={colors.sosText}>
            Toca «Abrir» y activa «Mostrar sobre otras apps» para CORA Familia. Así la alarma se
            abre a pantalla completa aunque el móvil esté bloqueado.
          </AppText>
          <Button label="Abrir" onPress={() => CoraAlarm.openOverlaySettings()} />
        </View>
      )}
      {!state.fullScreen && (
        <View style={styles.box} testID="fullscreen-banner">
          <AppText variant="heading" color={colors.sosText}>
            Activa el SOS a pantalla completa
          </AppText>
          <AppText variant="caption" color={colors.sosText}>
            Así el aviso se verá como una llamada aunque el móvil esté bloqueado.
          </AppText>
          <Button label="Activar" onPress={() => CoraAlarm.openFullScreenSettings()} />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  diag: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
  },
  box: {
    backgroundColor: colors.sosSoft,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
  },
});

/** Diagnóstico visible de la alarma (Familia → Círculo) y botón para probarla sin un SOS real. */
export function AlarmDiagnostics() {
  const [, tick] = useState(0);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 2000);
    return () => clearInterval(id);
  }, []);
  if (!CoraAlarm.available) return null;
  const yes = (v: boolean) => (v ? 'sí' : 'NO');
  return (
    <View style={styles.diag} testID="alarm-diag">
      <AppText variant="heading">Diagnóstico de la alarma</AppText>
      <AppText variant="caption" color={colors.textMuted}>
        Pantalla completa permitida: {yes(CoraAlarm.canFullScreen())} · Mostrar sobre otras apps:{' '}
        {yes(CoraAlarm.canOverlay())} · Sin ahorro de batería:{' '}
        {yes(CoraAlarm.ignoresBatteryOptimizations())}
      </AppText>
      <AppText variant="caption" color={colors.textMuted} testID="alarm-log">
        Último intento: {CoraAlarm.alarmLog()}
      </AppText>
      <Button
        label={armed ? 'Bloquea el móvil: suena en 10 s' : 'Probar alarma (10 s)'}
        kind="secondary"
        testID="test-alarm"
        onPress={() => {
          CoraAlarm.testAlarm(10);
          setArmed(true);
          setTimeout(() => setArmed(false), 12_000);
        }}
      />
    </View>
  );
}

import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { CoraAlarm } from '../../modules/cora-alarm';
import { readJson, writeJson } from '../backend/storage';
import { colors, radius, space } from '../theme/tokens';
import { Button } from '../ui/forms';
import { AppText } from '../ui/primitives';

const AUTOSTART_KEY = 'cora.autostartDone';
const needsAutostart = () =>
  /honor|huawei/.test(CoraAlarm.manufacturer()) && !readJson<boolean>(AUTOSTART_KEY);

const check = () => ({
  fullScreen: CoraAlarm.canFullScreen(),
  battery: CoraAlarm.ignoresBatteryOptimizations(),
  autostart: !needsAutostart(),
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
            Último paso en Honor
          </AppText>
          <AppText variant="caption" color={colors.sosText}>
            Toca «Abrir», busca CORA Familia, quita «Gestionar automáticamente» y deja las tres
            opciones activadas. Honor no deja que lo haga la app.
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
  box: {
    backgroundColor: colors.sosSoft,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
  },
});

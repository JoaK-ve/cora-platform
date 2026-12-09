import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { CoraAlarm } from '../../modules/cora-alarm';
import { colors, radius, space } from '../theme/tokens';
import { Button } from '../ui/forms';
import { AppText } from '../ui/primitives';

const check = () => ({
  fullScreen: CoraAlarm.canFullScreen(),
  battery: CoraAlarm.ignoresBatteryOptimizations(),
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

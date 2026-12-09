import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { CoraAlarm } from '../../modules/cora-alarm';
import { colors, radius, space } from '../theme/tokens';
import { Button } from '../ui/forms';
import { AppText } from '../ui/primitives';

/** Aviso en CORA Familia si Android no deja mostrar el SOS a pantalla completa (Android 14+). */
export function FullScreenBanner() {
  const [allowed, setAllowed] = useState(() => CoraAlarm.canFullScreen());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setAllowed(CoraAlarm.canFullScreen());
    });
    return () => sub.remove();
  }, []);
  if (!CoraAlarm.available || allowed) return null;
  return (
    <View style={styles.box} testID="fullscreen-banner">
      <AppText variant="heading" color={colors.sosText}>
        Activa el SOS a pantalla completa
      </AppText>
      <AppText variant="caption" color={colors.sosText}>
        Así el aviso se verá como una llamada aunque el móvil esté bloqueado.
      </AppText>
      <Button label="Activar" onPress={() => CoraAlarm.openFullScreenSettings()} />
    </View>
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

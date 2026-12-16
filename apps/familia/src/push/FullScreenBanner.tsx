import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CoraAlarm } from '../../modules/cora-alarm';
import { colors, radius, space } from '../theme/tokens';
import { Button } from '../ui/forms';
import { AppText } from '../ui/primitives';

const styles = StyleSheet.create({
  diag: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
  },
});

/**
 * Diagnóstico visible de la alarma (Familia → Círculo) y botón para probarla sin un SOS real (con
 * la foto de la persona protegida si la hay). Los ajustes del móvil están en PhoneSetupGuide.
 */
export function AlarmDiagnostics({ personId }: { personId?: string | null }) {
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
          CoraAlarm.testAlarm(10, personId);
          setArmed(true);
          setTimeout(() => setArmed(false), 12_000);
        }}
      />
    </View>
  );
}

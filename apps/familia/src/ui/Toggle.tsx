import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, space } from '../theme/tokens';
import { AppText } from './primitives';

/**
 * Interruptor encendido/apagado (0.8.0) con el estado escrito al lado: «Activado» o «Desactivado».
 * Toda la fila es el área táctil (≥ 48 px).
 */
export function Toggle({
  value,
  onChange,
  label,
  detail,
  disabled,
  quiet,
  testID,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
  label: string;
  detail?: string;
  disabled?: boolean;
  /** Sin la palabra al lado (listas con varios interruptores); el lector de pantalla la dice igual. */
  quiet?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={() => !disabled && onChange(!value)}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
      accessibilityRole="switch"
      // Android junta la fila en un solo elemento accesible: el estado va en la etiqueta para que
      // TalkBack (y las pruebas E2E) lo lean.
      accessibilityLabel={`${label}: ${value ? 'Activado' : 'Desactivado'}`}
      accessibilityState={{ checked: value, disabled }}
      testID={testID}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="heading">{label}</AppText>
        {detail ? (
          <AppText variant="caption" color={colors.textMuted}>
            {detail}
          </AppText>
        ) : null}
      </View>
      {!quiet && (
        <AppText variant="caption" color={value ? colors.turquoiseText : colors.textMuted}>
          {value ? 'Activado' : 'Desactivado'}
        </AppText>
      )}
      <View style={[styles.track, value && styles.trackOn, disabled && { opacity: 0.5 }]}>
        <View style={[styles.knob, value && styles.knobOn]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52 },
  track: {
    width: 52,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: '#C3CBD1',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  trackOn: { backgroundColor: colors.turquoiseText },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.surface },
  knobOn: { alignSelf: 'flex-end' },
});

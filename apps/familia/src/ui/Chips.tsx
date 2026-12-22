import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, space } from '../theme/tokens';
import { AppText } from './primitives';

/** Fila de opciones (persona, minutos, días). `multi`: varias a la vez. */
export function Chips<K extends string | number>({
  items,
  selected,
  onPick,
  testPrefix,
  equal,
}: {
  items: { key: K; label: string; a11y?: string }[];
  selected: (key: K) => boolean;
  onPick: (key: K) => void;
  testPrefix?: string;
  /** Todas del mismo ancho (días de la semana). */
  equal?: boolean;
}) {
  return (
    <View style={styles.row}>
      {items.map((it) => {
        const on = selected(it.key);
        return (
          <Pressable
            key={String(it.key)}
            onPress={() => onPick(it.key)}
            style={[styles.chip, equal && styles.equal, on && styles.on]}
            accessibilityRole="button"
            accessibilityLabel={it.a11y ?? it.label}
            accessibilityState={{ selected: on }}
            testID={testPrefix ? `${testPrefix}-${it.key}` : undefined}
          >
            <AppText variant="heading" color={on ? colors.surface : colors.text}>
              {it.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  chip: {
    minHeight: 44,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  equal: { flex: 1, minWidth: 38, paddingHorizontal: 0, borderRadius: radius.sm },
  on: { backgroundColor: colors.deepBlue, borderColor: colors.deepBlue },
});

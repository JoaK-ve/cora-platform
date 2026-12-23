import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { longDate, monthGrid, monthName, shiftMonth } from '../domain/medication';
import { DAY_SHORT } from '../domain/wellbeing';
import { colors, radius } from '../theme/tokens';
import { Button } from './forms';
import { Icon } from './Icon';
import { AppText } from './primitives';
import { Sheet } from './Sheet';

/** Calendario de un mes (0.10.0). Tocar un día lo elige y cierra. Fechas «YYYY-MM-DD». */
export function DateSheet({
  title,
  value,
  min,
  max,
  onClose,
  onPick,
}: {
  title: string;
  value: string;
  min: string;
  max: string;
  onClose: () => void;
  onPick: (date: string) => void;
}) {
  const [month, setMonth] = useState(value);
  const arrow = (dir: 1 | -1) => {
    const off =
      dir === 1 ? month.slice(0, 7) >= max.slice(0, 7) : month.slice(0, 7) <= min.slice(0, 7);
    return (
      <Pressable
        onPress={() => setMonth(shiftMonth(month, dir))}
        disabled={off}
        style={[styles.arrow, off && { opacity: 0.25 }]}
        accessibilityRole="button"
        accessibilityLabel={dir === 1 ? 'Mes siguiente' : 'Mes anterior'}
        testID={dir === 1 ? 'cal-next' : 'cal-prev'}
      >
        <Icon name={dir === 1 ? 'chevron-right' : 'chevron-left'} />
      </Pressable>
    );
  };
  return (
    <Sheet title={title} onClose={onClose} testID="date-sheet">
      <View style={styles.head}>
        {arrow(-1)}
        <AppText variant="heading">{`${monthName(month)} ${month.slice(0, 4)}`}</AppText>
        {arrow(1)}
      </View>
      <View>
        <View style={styles.week}>
          {DAY_SHORT.map((d) => (
            <AppText key={d} variant="caption" color={colors.textMuted} style={styles.dayName}>
              {d}
            </AppText>
          ))}
        </View>
        {monthGrid(month).map((w, i) => (
          <View key={i} style={styles.week}>
            {w.map((d, k) => {
              if (!d) return <View key={k} style={styles.cell} />;
              const on = d === value;
              const off = d < min || d > max;
              return (
                <Pressable
                  key={d}
                  onPress={() => onPick(d)}
                  disabled={off}
                  style={styles.cell}
                  accessibilityRole="button"
                  accessibilityLabel={longDate(d)}
                  accessibilityState={{ selected: on, disabled: off }}
                  testID={`cal-${d}`}
                >
                  <View style={[styles.day, on && { backgroundColor: colors.deepBlue }]}>
                    <AppText
                      variant="heading"
                      color={on ? colors.surface : off ? colors.border : colors.text}
                    >
                      {Number(d.slice(8))}
                    </AppText>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <Button label="Cancelar" kind="secondary" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 48, height: 44, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row' },
  dayName: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  day: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

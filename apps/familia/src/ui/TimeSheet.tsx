import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import { shortTime, spokenTime } from '../domain/medication';
import { colors, font, radius, space } from '../theme/tokens';
import { Button } from './forms';
import { AppText } from './primitives';
import { Sheet } from './Sheet';

const FACE = 264;
const OUTER = 109;
const INNER = 71;
const DOT = 38;
const pad = (n: number) => String(n).padStart(2, '0');

type Mark = { value: number; label: string; angle: number; r: number };
/** Fuera, de 1 a 12; dentro, de 13 a 00: como un reloj de 24 horas. */
const HOURS: Mark[] = Array.from({ length: 24 }, (_, h) => {
  const outer = h >= 1 && h <= 12;
  return {
    value: h,
    label: h === 0 ? '00' : String(h),
    angle: (h % 12) * 30,
    r: outer ? OUTER : INNER,
  };
});
const MINUTES: Mark[] = Array.from({ length: 12 }, (_, i) => ({
  value: i * 5,
  label: pad(i * 5),
  angle: i * 30,
  r: OUTER,
}));

const point = (angle: number, r: number) => {
  const a = ((angle - 90) * Math.PI) / 180;
  return { x: FACE / 2 + r * Math.cos(a), y: FACE / 2 + r * Math.sin(a) };
};

/** Reloj para elegir una hora (0.10.0): se toca la hora y pasa solo a los minutos. */
export function TimeSheet({
  initial,
  confirmLabel,
  onClose,
  onPick,
}: {
  /** «HH:MM». */
  initial: string;
  confirmLabel: string;
  onClose: () => void;
  onPick: (time: string) => void;
}) {
  const [h, setH] = useState(Number(initial.slice(0, 2)));
  const [m, setM] = useState(Number(initial.slice(3, 5)));
  const [step, setStep] = useState<'h' | 'm'>('h');
  const time = `${pad(h)}:${pad(m)}`;
  const marks = step === 'h' ? HOURS : MINUTES;
  const value = step === 'h' ? h : m;
  const hand =
    step === 'h'
      ? point((h % 12) * 30, HOURS[h]?.r ?? OUTER)
      : // Un minuto que no acaba en 0 o 5 (pautas antiguas) también se ve en la aguja.
        point(m * 6, OUTER);
  const box = (part: 'h' | 'm', n: number, a11y: string) => (
    <Pressable
      onPress={() => setStep(part)}
      style={[styles.box, step === part && styles.boxOn]}
      accessibilityRole="button"
      accessibilityLabel={`${a11y}: ${n}`}
      accessibilityState={{ selected: step === part }}
      testID={part === 'h' ? 'time-hour' : 'time-minute'}
    >
      <AppText style={styles.big} color={step === part ? colors.turquoiseText : colors.text}>
        {part === 'h' ? shortTime(time).split(':')[0] : pad(n)}
      </AppText>
    </Pressable>
  );
  return (
    <Sheet title="¿A qué hora?" onClose={onClose} testID="time-sheet">
      <View style={styles.digits}>
        {box('h', h, 'Hora')}
        <AppText style={styles.big}>:</AppText>
        {box('m', m, 'Minutos')}
      </View>
      <View style={styles.face}>
        <Svg width={FACE} height={FACE} style={StyleSheet.absoluteFill}>
          <Line
            x1={FACE / 2}
            y1={FACE / 2}
            x2={hand.x}
            y2={hand.y}
            stroke={colors.turquoise}
            strokeWidth={2.5}
          />
          <Circle cx={FACE / 2} cy={FACE / 2} r={4} fill={colors.turquoise} />
          <Circle cx={hand.x} cy={hand.y} r={DOT / 2} fill={colors.turquoise} />
        </Svg>
        {marks.map((k) => {
          const c = point(k.angle, k.r);
          const on = k.value === value;
          return (
            <Pressable
              key={`${step}-${k.value}`}
              onPress={() => {
                if (step === 'h') {
                  setH(k.value);
                  setStep('m');
                } else setM(k.value);
              }}
              style={[styles.mark, { left: c.x - DOT / 2, top: c.y - DOT / 2 }]}
              accessibilityRole="button"
              accessibilityLabel={step === 'h' ? `${k.value} horas` : `${k.value} minutos`}
              accessibilityState={{ selected: on }}
              testID={`${step === 'h' ? 'time-h' : 'time-m'}-${k.value}`}
            >
              <AppText
                variant={k.r === OUTER ? 'heading' : 'body'}
                color={on || k.r === OUTER ? colors.text : colors.textMuted}
              >
                {k.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <AppText variant="body" color={colors.textMuted} style={{ textAlign: 'center' }}>
        {spokenTime(time)}
      </AppText>
      <View style={styles.actions}>
        <View style={{ flex: 1 }}>
          <Button label="Cancelar" kind="secondary" onPress={onClose} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label={confirmLabel} testID="time-ok" onPress={() => onPick(time)} />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  digits: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.sm },
  box: {
    minWidth: 84,
    alignItems: 'center',
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    backgroundColor: colors.ivory,
  },
  boxOn: { backgroundColor: colors.turquoiseSoft },
  big: { fontFamily: font.extrabold, fontSize: 44, lineHeight: 54 },
  face: {
    width: FACE,
    height: FACE,
    borderRadius: FACE / 2,
    backgroundColor: colors.ivory,
    alignSelf: 'center',
  },
  mark: {
    position: 'absolute',
    width: DOT,
    height: DOT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { flexDirection: 'row', gap: space.sm },
});

import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, font, radius, space } from '../theme/tokens';
import { AppText } from './primitives';

/** Tiempo de pulsación para activar el SOS: evita activaciones accidentales sin esconder el botón. */
export const SOS_HOLD_MS = 3000;
const TICK_MS = 50;

/** Botón SOS con pulsación mantenida de 3 s y progreso visible. Común a la vista previa y la demo. */
export function SosButton({
  onComplete,
  accessibilityLabel,
}: {
  onComplete: () => void;
  accessibilityLabel: string;
}) {
  const [progress, setProgress] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => stopTimer, []);

  const onPressIn = () => {
    stopTimer();
    setHint(null);
    const startedAt = Date.now();
    timer.current = setInterval(() => {
      const p = Math.min(1, (Date.now() - startedAt) / SOS_HOLD_MS);
      setProgress(p);
      if (p >= 1) {
        stopTimer();
        setProgress(0);
        onComplete();
      }
    }, TICK_MS);
  };

  const onPressOut = () => {
    if (!timer.current) return;
    stopTimer();
    setProgress(0);
    setHint('Has soltado antes de tiempo. Mantén pulsado 3 segundos.');
  };

  const secondsLeft = Math.ceil((SOS_HOLD_MS * (1 - progress)) / 1000);
  const holding = progress > 0;

  return (
    <View style={styles.area}>
      <Pressable
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityActions={[{ name: 'activate', label: 'Activar SOS' }]}
        onAccessibilityAction={onComplete}
        style={[styles.outer, holding && styles.outerPressed]}
        testID="sos-button"
      >
        <View style={styles.button}>
          <View
            style={[styles.fill, { height: `${Math.round(progress * 100)}%` }]}
            pointerEvents="none"
          />
          <Text style={styles.text}>SOS</Text>
          <Text style={styles.hint}>
            {holding ? `Sigue pulsando… ${secondsLeft} s` : 'Mantén pulsado 3 s'}
          </Text>
        </View>
      </Pressable>
      {hint && (
        <View style={styles.feedback} accessibilityLiveRegion="polite">
          <AppText variant="caption" color={colors.amberText} style={{ textAlign: 'center' }}>
            {hint}
          </AppText>
        </View>
      )}
    </View>
  );
}

const SOS_SIZE = 208;

const styles = StyleSheet.create({
  area: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  outer: {
    width: SOS_SIZE + 36,
    height: SOS_SIZE + 36,
    borderRadius: (SOS_SIZE + 36) / 2,
    backgroundColor: colors.sosSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerPressed: { transform: [{ scale: 0.98 }] },
  button: {
    width: SOS_SIZE,
    height: SOS_SIZE,
    borderRadius: SOS_SIZE / 2,
    backgroundColor: colors.sos,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: colors.sos,
    shadowOpacity: 0.35,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#A32626' },
  text: {
    fontFamily: font.extrabold,
    fontSize: 56,
    lineHeight: 62,
    color: '#FFFFFF',
    letterSpacing: 3,
  },
  hint: { fontFamily: font.bold, fontSize: 16, color: '#FFFFFF', opacity: 0.95 },
  feedback: {
    backgroundColor: colors.amberSoft,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
});

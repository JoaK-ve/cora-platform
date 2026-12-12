import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, space } from '../theme/tokens';
import { AppText } from '../ui/primitives';
import { COUNTDOWN_SECONDS } from './sos';

/**
 * Pantalla roja que aparece al tocar el widget: «Enviando SOS en 5…». Si nadie toca «Cancelar»,
 * llama a `onSend` una sola vez. Pensada para leerse sin gafas: números enormes y un botón ancho.
 */
export function SosCountdown({
  visible,
  onSend,
  onCancel,
}: {
  visible: boolean;
  onSend: () => void;
  onCancel: () => void;
}) {
  const [left, setLeft] = useState(COUNTDOWN_SECONDS);
  const sent = useRef(false);

  useEffect(() => {
    if (!visible) return;
    sent.current = false;
    setLeft(COUNTDOWN_SECONDS);
    const started = Date.now();
    const id = setInterval(() => {
      const remaining = COUNTDOWN_SECONDS - Math.floor((Date.now() - started) / 1000);
      setLeft(Math.max(remaining, 0));
      if (remaining <= 0 && !sent.current) {
        sent.current = true;
        clearInterval(id);
        onSend();
      }
    }, 200);
    return () => clearInterval(id);
  }, [visible, onSend]);

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onCancel}>
      <View style={styles.root} testID="sos-countdown" accessibilityLiveRegion="assertive">
        <AppText style={styles.title}>Enviando SOS en</AppText>
        <AppText style={styles.number}>{left}</AppText>
        <AppText style={styles.body}>
          {'Avisaremos a tu familia\ny verán dónde estás.\nCORA no llama al 112.'}
        </AppText>
        <Pressable
          onPress={onCancel}
          style={({ pressed }) => [styles.cancel, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
          accessibilityLabel="Cancelar el SOS"
          testID="countdown-cancel"
        >
          <AppText style={styles.cancelText}>Cancelar</AppText>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.sos,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
    gap: space.lg,
  },
  title: { color: '#FFFFFF', fontSize: 30, fontWeight: '800', textAlign: 'center' },
  number: { color: '#FFFFFF', fontSize: 140, lineHeight: 160, fontWeight: '800' },
  body: { color: '#FFFFFF', fontSize: 20, lineHeight: 28, textAlign: 'center' },
  cancel: {
    marginTop: space.xl,
    alignSelf: 'stretch',
    minHeight: 72,
    borderRadius: radius.lg,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { color: colors.sos, fontSize: 26, fontWeight: '800' },
});

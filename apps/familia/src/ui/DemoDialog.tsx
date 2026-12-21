import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, shadow, space, touch } from '../theme/tokens';
import { AppText, DemoBadge } from './primitives';

export type DemoDialogContent = {
  title: string;
  body: string;
  confirmLabel?: string;
  /** Si existe, el diálogo muestra «Cancelar» y este botón de confirmación. */
  onConfirm?: () => void;
  tone?: 'neutral' | 'urgent';
  /** Oculta la etiqueta «datos simulados» (diálogos reales de las apps conectadas). */
  real?: boolean;
};

/** Diálogo de la vista previa: explica que una acción no está disponible o es simulada. */
export function DemoDialog({
  content,
  onClose,
}: {
  content: DemoDialogContent | null;
  onClose: () => void;
}) {
  const urgent = content?.tone === 'urgent';
  return (
    <Modal transparent visible={content !== null} animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {content && (
          <View
            style={[styles.card, shadow.floating]}
            accessibilityViewIsModal
            accessibilityRole="alert"
          >
            {!content.real && <DemoBadge />}
            <AppText variant="title">{content.title}</AppText>
            <AppText variant="bodyRegular" color={colors.textMuted}>
              {content.body}
            </AppText>
            <View style={styles.actions}>
              {content.onConfirm ? (
                <>
                  <Button label="Cancelar" onPress={onClose} />
                  <Button
                    label={content.confirmLabel ?? 'Aceptar'}
                    primary
                    urgent={urgent}
                    onPress={() => {
                      content.onConfirm?.();
                    }}
                  />
                </>
              ) : (
                <Button label="Entendido" primary onPress={onClose} />
              )}
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

function Button({
  label,
  onPress,
  primary,
  urgent,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  urgent?: boolean;
}) {
  const bg = primary ? (urgent ? colors.sos : colors.deepBlue) : colors.surface;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg },
        !primary && styles.secondary,
        pressed && { opacity: 0.85 },
      ]}
    >
      <AppText variant="heading" color={primary ? colors.surface : colors.deepBlue}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,43,58,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.xl,
    gap: space.md,
  },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  button: {
    flex: 1,
    height: touch.min,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondary: { borderWidth: 1, borderColor: colors.border },
});

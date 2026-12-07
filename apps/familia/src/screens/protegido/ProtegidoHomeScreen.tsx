import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DEMO_NOW, members } from '../../data/mock';
import { formatAgo } from '../../domain/presence';
import { colors, font, radius, shadow, space, touch, type } from '../../theme/tokens';
import { Icon } from '../../ui/Icon';
import { AppText, Avatar, DemoBadge, Wordmark } from '../../ui/primitives';

/** Tiempo de pulsación para activar el SOS: evita activaciones accidentales sin esconder el botón. */
const SOS_HOLD_MS = 3000;

type Feedback = 'none' | 'sos-sim' | 'ok-sim';

/**
 * Inicio de CORA Protegido. Pensado para personas mayores: una sola pantalla, sin menús, SOS
 * siempre visible, texto grande y estados explícitos. Todo es simulado: no se envía nada.
 */
export function ProtegidoHomeScreen({ onSwitchProfile }: { onSwitchProfile: () => void }) {
  const [feedback, setFeedback] = useState<Feedback>('none');
  const me = members.find((m) => m.role === 'protected');
  const family = members.filter((m) => m.role !== 'protected');
  const updated =
    me?.location.kind === 'shared' ? formatAgo(me.location.updatedAt, DEMO_NOW) : undefined;

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Wordmark size={20} />
        <View style={{ flex: 1 }} />
        <DemoBadge />
        <Pressable
          onPress={onSwitchProfile}
          style={styles.headerBtn}
          accessibilityRole="button"
          accessibilityLabel="Cambiar de experiencia"
        >
          <Icon name="swap" size={20} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={styles.greeting}>
        <AppText variant="bodyRegular" color={colors.textMuted} style={type.large.body}>
          Buenos días
        </AppText>
        <AppText style={type.large.title}>Estás conectado con tu familia</AppText>
      </View>

      <View
        style={[styles.statusCard, shadow.card]}
        accessible
        accessibilityLabel={`Conectado. Ubicación compartida con ${family.length} familiares, actualizada ${updated ?? ''}`}
      >
        <StatusLine icon="signal" title="Conectado" detail="La app funciona correctamente" />
        <View style={styles.statusDivider} />
        <StatusLine
          icon="pin"
          title="Ubicación compartida"
          detail={`Con ${family.length} familiares · ${updated ?? 'sin datos'}`}
        />
      </View>

      <View style={styles.sosArea}>
        <Pressable
          delayLongPress={SOS_HOLD_MS}
          onLongPress={() => setFeedback('sos-sim')}
          accessibilityRole="button"
          accessibilityLabel="SOS. Mantén pulsado tres segundos para pedir ayuda a tu familia"
          style={({ pressed }) => [styles.sosOuter, pressed && styles.sosOuterPressed]}
        >
          {({ pressed }) => (
            <View style={[styles.sosButton, pressed && { backgroundColor: colors.sosPressed }]}>
              <Text style={styles.sosText}>SOS</Text>
              <Text style={styles.sosHint}>Mantén pulsado 3 s</Text>
            </View>
          )}
        </Pressable>
        {feedback !== 'none' && (
          <View style={styles.feedback} accessibilityLiveRegion="polite">
            <AppText variant="caption" color={colors.amberText} style={{ textAlign: 'center' }}>
              {feedback === 'sos-sim'
                ? 'Simulación: en esta vista previa no se envía ninguna alerta.'
                : 'Simulación: «Estoy bien» no se envía en esta vista previa.'}
            </AppText>
          </View>
        )}
      </View>

      <View style={styles.bottom}>
        <Pressable
          onPress={() => setFeedback('ok-sim')}
          style={({ pressed }) => [styles.okButton, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
          accessibilityLabel="Estoy bien. Avisa a tu familia de que todo va bien"
        >
          <Icon name="check" color={colors.deepBlue} size={26} strokeWidth={2.6} />
          <Text style={styles.okText}>Estoy bien</Text>
        </Pressable>
        <View style={styles.familyRow}>
          <View style={styles.avatars}>
            {family.map((m, i) => (
              <View key={m.id} style={{ marginLeft: i === 0 ? 0 : -10 }}>
                <Avatar initials={m.initials} tint={m.tint} size={36} ring={colors.ivory} />
              </View>
            ))}
          </View>
          <AppText variant="body" color={colors.textMuted} style={{ flex: 1, fontSize: 16 }}>
            Tu familia puede ver dónde estás
          </AppText>
        </View>
      </View>
    </SafeAreaView>
  );
}

function StatusLine({
  icon,
  title,
  detail,
}: {
  icon: 'signal' | 'pin';
  title: string;
  detail: string;
}) {
  return (
    <View style={styles.statusLine}>
      <View style={styles.statusIcon}>
        <Icon name={icon} size={22} color={colors.turquoiseText} strokeWidth={2.4} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[type.large.label, { color: colors.text }]}>{title}</Text>
        <Text style={[type.body, { color: colors.textMuted, fontSize: 16 }]}>{detail}</Text>
      </View>
      <View style={styles.okDot}>
        <Icon name="check" size={14} color={colors.surface} strokeWidth={3} />
      </View>
    </View>
  );
}

const SOS_SIZE = 208;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ivory, paddingHorizontal: space.xl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingTop: space.sm,
    minHeight: touch.min,
  },
  headerBtn: {
    width: touch.min,
    height: touch.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greeting: { marginTop: space.lg, gap: 2 },
  statusCard: {
    marginTop: space.xl,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  statusLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
  },
  statusIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.turquoiseSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  okDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.turquoise,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDivider: { height: 1, backgroundColor: colors.divider, marginLeft: 56 },
  sosArea: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  sosOuter: {
    width: SOS_SIZE + 36,
    height: SOS_SIZE + 36,
    borderRadius: (SOS_SIZE + 36) / 2,
    backgroundColor: colors.sosSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosOuterPressed: { transform: [{ scale: 0.98 }] },
  sosButton: {
    width: SOS_SIZE,
    height: SOS_SIZE,
    borderRadius: SOS_SIZE / 2,
    backgroundColor: colors.sos,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.sos,
    shadowOpacity: 0.35,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  sosText: {
    fontFamily: font.extrabold,
    fontSize: 56,
    lineHeight: 62,
    color: '#FFFFFF',
    letterSpacing: 3,
  },
  sosHint: { fontFamily: font.bold, fontSize: 16, color: '#FFFFFF', opacity: 0.95 },
  feedback: {
    backgroundColor: colors.amberSoft,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  bottom: { gap: space.lg, paddingBottom: space.xl },
  okButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    height: touch.large,
    borderRadius: radius.lg,
    backgroundColor: colors.turquoise,
  },
  okText: { fontFamily: font.extrabold, fontSize: 21, color: colors.deepBlue },
  familyRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatars: { flexDirection: 'row' },
});

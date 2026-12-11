import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DEMO_NOW, members } from '../../data/mock';
import { formatAgo } from '../../domain/presence';
import { colors, font, radius, shadow, space, touch, type } from '../../theme/tokens';
import { DemoDialog, type DemoDialogContent } from '../../ui/DemoDialog';
import { Icon } from '../../ui/Icon';
import { AppText, Avatar, DemoBadge, Wordmark } from '../../ui/primitives';

/** Tiempo de pulsación para activar el SOS: evita activaciones accidentales sin esconder el botón. */
const SOS_HOLD_MS = 3000;
const TICK_MS = 50;

/**
 * Inicio de CORA Protegido. Pensado para personas mayores: una sola pantalla, sin menús, SOS
 * siempre visible, texto grande y estados explícitos. Todo es simulado: no se envía nada.
 */
export function ProtegidoHomeScreen({ onSwitchProfile }: { onSwitchProfile: () => void }) {
  const [progress, setProgress] = useState(0);
  const [hint, setHint] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DemoDialogContent | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const me = members.find((m) => m.role === 'protected');
  const family = members.filter((m) => m.role !== 'protected');
  const updated =
    me?.location.kind === 'shared' ? formatAgo(me.location.updatedAt, DEMO_NOW) : undefined;

  const stopTimer = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => stopTimer, []);

  const showSosResult = () =>
    setDialog({
      title: 'SOS simulado',
      body: 'No se ha enviado ninguna alerta ni ninguna ubicación. En esta vista previa el SOS es solo una demostración.',
    });

  const askSosConfirmation = () =>
    setDialog({
      title: 'Simulación de SOS',
      body: 'En la app real, ahora se avisaría a tu familia. En esta vista previa no se envía nada. ¿Quieres ver el resultado simulado?',
      confirmLabel: 'Simular SOS',
      tone: 'urgent',
      onConfirm: showSosResult,
    });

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
        askSosConfirmation();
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
        <AppText style={type.large.title}>Así se verá tu estado con la familia</AppText>
      </View>

      <View
        style={[styles.statusCard, shadow.card]}
        accessible
        accessibilityLabel={`Estado simulado. Conectado. Ubicación simulada compartida con ${family.length} familiares, ${updated ?? 'sin datos'}`}
      >
        <StatusLine icon="signal" title="Conectado" detail="Estado simulado de la vista previa" />
        <View style={styles.statusDivider} />
        <StatusLine
          icon="pin"
          title="Ubicación compartida"
          detail={`Simulada · con ${family.length} familiares · ${updated ?? 'sin datos'}`}
        />
      </View>

      <View style={styles.sosArea}>
        <Pressable
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          accessibilityRole="button"
          accessibilityLabel="SOS de demostración. Mantén pulsado tres segundos. No se envía nada."
          accessibilityActions={[{ name: 'activate', label: 'Simular SOS' }]}
          onAccessibilityAction={askSosConfirmation}
          style={[styles.sosOuter, holding && styles.sosOuterPressed]}
        >
          <View style={styles.sosButton}>
            <View
              style={[styles.sosFill, { height: `${Math.round(progress * 100)}%` }]}
              pointerEvents="none"
            />
            <Text style={styles.sosText}>SOS</Text>
            <Text style={styles.sosHint}>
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

      <View style={styles.bottom}>
        <Pressable
          onPress={() =>
            setDialog({
              title: '«Estoy bien» simulado',
              body: 'En esta vista previa no se envía ningún aviso a tu familia.',
            })
          }
          style={({ pressed }) => [styles.okButton, pressed && { opacity: 0.85 }]}
          accessibilityRole="button"
          accessibilityLabel="Estoy bien, demostración. No se envía nada"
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
            Vista previa: tu ubicación real no se comparte
          </AppText>
        </View>
      </View>
      <DemoDialog content={dialog} onClose={() => setDialog(null)} />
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
    overflow: 'hidden',
    shadowColor: colors.sos,
    shadowOpacity: 0.35,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  sosFill: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#A32626' },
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

import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DEMO_NOW, familyCircleName, members } from '../../data/mock';
import { colors, radius, space, touch } from '../../theme/tokens';
import { DemoDialog, type DemoDialogContent } from '../../ui/DemoDialog';
import { Icon } from '../../ui/Icon';
import { MemberRow } from '../../ui/MemberRow';
import { AppText, DemoBadge } from '../../ui/primitives';

export function CirculoScreen({ onSwitchProfile }: { onSwitchProfile: () => void }) {
  const [dialog, setDialog] = useState<DemoDialogContent | null>(null);
  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <AppText variant="display">{familyCircleName}</AppText>
        <DemoBadge />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          {members.map((m, i) => (
            <View key={m.id} style={i > 0 && styles.divider}>
              <MemberRow member={m} now={DEMO_NOW} />
              <AppText variant="caption" color={colors.textSubtle} style={styles.role}>
                {m.roleLabel}
              </AppText>
            </View>
          ))}
        </View>
        <Pressable
          onPress={() =>
            setDialog({
              title: 'Invitar a un familiar',
              body: 'Las invitaciones no están disponibles en la vista previa. No se ha enviado ninguna invitación.',
            })
          }
          style={styles.invite}
          accessibilityRole="button"
          accessibilityLabel="Invitar a un familiar, no disponible en la vista previa"
        >
          <Icon name="plus" color={colors.turquoiseText} />
          <AppText variant="heading" color={colors.turquoiseText}>
            Invitar a un familiar
          </AppText>
        </Pressable>
        <Pressable onPress={onSwitchProfile} style={styles.link} accessibilityRole="button">
          <AppText variant="caption" color={colors.textMuted}>
            Cambiar de experiencia (solo en la demo)
          </AppText>
        </Pressable>
      </ScrollView>
      <DemoDialog content={dialog} onClose={() => setDialog(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ivory },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
  },
  content: { padding: space.lg, gap: space.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.xs,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.divider },
  role: { marginLeft: 56, marginTop: -6, marginBottom: space.sm },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    minHeight: touch.min,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.turquoise,
  },
  link: { alignItems: 'center', padding: space.md },
});

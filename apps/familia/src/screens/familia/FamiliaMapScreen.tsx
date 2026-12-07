import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { alerts, DEMO_NOW, familyCircleName, members, places } from '../../data/mock';
import { colors, radius, shadow, space, touch } from '../../theme/tokens';
import { AlertRow } from '../../ui/AlertRow';
import { FamilyMap } from '../../ui/FamilyMap';
import { Icon } from '../../ui/Icon';
import { MemberRow } from '../../ui/MemberRow';
import { AppText, Avatar, DemoBadge, StatusPill } from '../../ui/primitives';
import { describeMember } from '../../ui/presenceView';

export function FamiliaMapScreen({ onSwitchProfile }: { onSwitchProfile: () => void }) {
  const insets = useSafeAreaInsets();
  const protectedMember = members.find((m) => m.role === 'protected');
  const others = members.filter((m) => m.role !== 'protected');
  const latest = alerts[0];

  return (
    <View style={styles.root}>
      <View style={styles.mapArea}>
        <FamilyMap members={members} places={places} now={DEMO_NOW} focusId={protectedMember?.id} />

        <View
          style={[styles.topBar, { paddingTop: insets.top + space.sm }]}
          pointerEvents="box-none"
        >
          <Pressable
            style={[styles.circlePill, shadow.card]}
            accessibilityRole="button"
            accessibilityLabel={`Círculo ${familyCircleName}. Cambiar de círculo`}
          >
            <View style={styles.circleIcon}>
              <Icon name="users" size={16} color={colors.surface} strokeWidth={2.2} />
            </View>
            <AppText variant="heading">{familyCircleName}</AppText>
            <Icon name="chevron-down" size={18} color={colors.textMuted} />
          </Pressable>
          <View style={{ flex: 1 }} />
          <Pressable
            onPress={onSwitchProfile}
            style={[styles.roundBtn, shadow.card]}
            accessibilityRole="button"
            accessibilityLabel="Cambiar de experiencia"
          >
            <Icon name="swap" size={20} />
          </Pressable>
          <Pressable
            style={[styles.roundBtn, shadow.card]}
            accessibilityRole="button"
            accessibilityLabel="Ajustes"
          >
            <Icon name="settings" size={20} />
          </Pressable>
        </View>
        <DemoBadge style={[styles.demo, { top: insets.top + 64 }]} />

        <View style={styles.mapActions} pointerEvents="box-none">
          <Pressable
            style={[styles.roundBtn, shadow.card]}
            accessibilityRole="button"
            accessibilityLabel="Centrar el mapa"
          >
            <Icon name="locate" size={20} color={colors.turquoiseText} />
          </Pressable>
        </View>
      </View>

      <View style={[styles.sheet, shadow.floating]}>
        <View style={styles.handle} />
        <ScrollView
          contentContainerStyle={styles.sheetContent}
          showsVerticalScrollIndicator={false}
        >
          {protectedMember && <ProtectedCard memberId={protectedMember.id} />}

          {latest && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <AppText variant="overline" color={colors.textSubtle}>
                  ÚLTIMO AVISO
                </AppText>
              </View>
              <AlertRow alert={latest} now={DEMO_NOW} unread />
            </View>
          )}

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <AppText variant="overline" color={colors.textSubtle}>
                CÍRCULO · {members.length} MIEMBROS
              </AppText>
            </View>
            {others.map((m) => (
              <MemberRow key={m.id} member={m} now={DEMO_NOW} />
            ))}
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

function ProtectedCard({ memberId }: { memberId: string }) {
  const m = members.find((x) => x.id === memberId);
  if (!m) return null;
  const d = describeMember(m, DEMO_NOW);
  return (
    <View style={styles.protectedCard}>
      <View style={styles.protectedTop}>
        <Avatar initials={m.initials} tint={m.tint} size={56} ring={colors.turquoiseSoft} />
        <View style={{ flex: 1, gap: 4 }}>
          <AppText variant="title" numberOfLines={1}>
            {m.name}
          </AppText>
          <StatusPill tone={d.tone} label={d.label} />
        </View>
      </View>
      <View style={styles.metaRow}>
        <Meta icon="pin" text={d.line} />
        {m.batteryPct !== undefined && <Meta icon="battery" text={`${m.batteryPct}%`} />}
      </View>
      <View style={styles.statusStrip}>
        <Icon name="shield" size={18} color={colors.turquoiseText} />
        <AppText variant="caption" color={colors.turquoiseText} style={{ flex: 1 }}>
          Sin alertas SOS activas · App conectada
        </AppText>
      </View>
      <View style={styles.actions}>
        <Action icon="pin" label="Ver detalle" primary />
        <Action icon="phone" label="Llamar" />
      </View>
    </View>
  );
}

function Meta({ icon, text }: { icon: 'pin' | 'battery'; text: string }) {
  return (
    <View style={styles.meta}>
      <Icon name={icon} size={16} color={colors.textMuted} />
      <AppText variant="caption" color={colors.textMuted}>
        {text}
      </AppText>
    </View>
  );
}

function Action({
  icon,
  label,
  primary,
}: {
  icon: 'pin' | 'phone';
  label: string;
  primary?: boolean;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.action,
        primary ? styles.actionPrimary : styles.actionSecondary,
        pressed && { opacity: 0.85 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Icon name={icon} size={18} color={primary ? colors.surface : colors.deepBlue} />
      <AppText variant="heading" color={primary ? colors.surface : colors.deepBlue}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.map.land },
  mapArea: { flex: 1 },
  topBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
  },
  circlePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingLeft: 6,
    paddingRight: space.md,
    height: touch.min,
  },
  circleIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.deepBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundBtn: {
    width: touch.min,
    height: touch.min,
    borderRadius: touch.min / 2,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demo: { position: 'absolute', left: space.lg },
  mapActions: { position: 'absolute', right: space.lg, bottom: space.lg },
  sheet: {
    height: '52%',
    marginTop: -radius.xl,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    marginTop: space.sm,
    marginBottom: space.xs,
  },
  sheetContent: { paddingHorizontal: space.lg, paddingBottom: space.xl, gap: space.lg },
  protectedCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    gap: space.md,
    marginTop: space.sm,
  },
  protectedTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statusStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.turquoiseSoft,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  actions: { flexDirection: 'row', gap: space.sm },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    height: touch.min,
    borderRadius: radius.md,
  },
  actionPrimary: { backgroundColor: colors.deepBlue },
  actionSecondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  section: { gap: 2 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
});

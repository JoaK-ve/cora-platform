import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { alerts, DEMO_NOW, unreadCount } from '../../data/mock';
import { colors, radius, space } from '../../theme/tokens';
import { AlertRow } from '../../ui/AlertRow';
import { AppText, DemoBadge } from '../../ui/primitives';

export function AvisosScreen() {
  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <AppText variant="display">Avisos</AppText>
        <DemoBadge />
      </View>
      <AppText variant="bodyRegular" color={colors.textMuted} style={styles.sub}>
        Avisos de ejemplo: llegadas, salidas, movimientos y SOS. Ninguno es real.
      </AppText>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.card}>
          {alerts.map((a, i) => (
            <View key={a.id} style={i > 0 && styles.divider}>
              <AlertRow alert={a} now={DEMO_NOW} unread={i < unreadCount} />
            </View>
          ))}
        </View>
      </ScrollView>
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
  sub: { paddingHorizontal: space.xl, marginTop: space.xs },
  list: { padding: space.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.xs,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.divider },
});

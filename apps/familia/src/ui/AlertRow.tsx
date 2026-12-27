import { StyleSheet, View } from 'react-native';

import type { AlertKind, FamilyAlert } from '../data/mock';
import { formatAgo } from '../domain/presence';
import { colors, space } from '../theme/tokens';
import { Icon, type IconName } from './Icon';
import { AppText } from './primitives';

const kindStyle: Record<AlertKind, { icon: IconName; bg: string; fg: string }> = {
  sos: { icon: 'bell', bg: colors.sosSoft, fg: colors.sosText },
  arrival: { icon: 'arrive', bg: colors.turquoiseSoft, fg: colors.turquoiseText },
  departure: { icon: 'leave', bg: colors.amberSoft, fg: colors.amberText },
  movement: { icon: 'move', bg: '#E8EEF2', fg: colors.deepBlue },
  offline: { icon: 'signal', bg: colors.offlineSoft, fg: colors.textMuted },
  ok: { icon: 'check', bg: colors.turquoiseSoft, fg: colors.turquoiseText },
};

export function AlertRow({
  alert,
  now,
  unread,
}: {
  alert: FamilyAlert;
  now: number;
  unread?: boolean;
}) {
  const k = kindStyle[alert.kind];
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${alert.title}. ${alert.detail}. ${formatAgo(alert.at, now)}`}
    >
      <View style={[styles.icon, { backgroundColor: k.bg }]}>
        <Icon name={k.icon} color={k.fg} size={20} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="body" numberOfLines={1}>
          {alert.title}
        </AppText>
        <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
          {alert.detail}
        </AppText>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <AppText variant="caption" color={colors.textSubtle}>
          {formatAgo(alert.at, now)}
        </AppText>
        {unread && <View style={styles.unread} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 2 },
  icon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  unread: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.turquoise },
});

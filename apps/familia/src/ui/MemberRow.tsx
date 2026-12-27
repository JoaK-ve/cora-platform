import { Pressable, StyleSheet, View } from 'react-native';

import type { Member } from '../data/mock';
import { colors, space, touch } from '../theme/tokens';
import { Icon } from './Icon';
import { AppText, Avatar, toneDot } from './primitives';
import { describeMember } from './presenceView';

export function MemberRow({
  member,
  now,
  onPress,
}: {
  member: Member;
  now: number;
  onPress?: () => void;
}) {
  const d = describeMember(member, now);
  const noPosition = member.location.kind !== 'shared';
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && onPress && { backgroundColor: colors.surfaceMuted },
      ]}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${member.name}, ${member.roleLabel}. ${d.label}. ${d.line}`}
    >
      <View>
        <Avatar initials={member.initials} tint={member.tint} size={44} dimmed={noPosition} />
        <View style={[styles.dot, { backgroundColor: toneDot(d.tone) }]} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="heading" numberOfLines={1}>
          {member.name}
        </AppText>
        <AppText
          variant="caption"
          color={d.tone === 'attention' ? colors.amberText : colors.textMuted}
          numberOfLines={1}
        >
          {d.line}
        </AppText>
      </View>
      {member.batteryPct !== undefined && (
        <View style={styles.battery} accessibilityLabel={`Batería ${member.batteryPct} %`}>
          <Icon
            name="battery"
            size={18}
            color={member.batteryPct < 20 ? colors.sosText : colors.textSubtle}
          />
          <AppText variant="caption" color={colors.textSubtle}>
            {member.batteryPct}%
          </AppText>
        </View>
      )}
      {member.moving && (
        <View style={styles.moving}>
          <Icon name="move" size={14} color={colors.deepBlue} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: touch.large,
    paddingVertical: space.sm,
    borderRadius: 14,
  },
  dot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2.5,
    borderColor: colors.surface,
  },
  battery: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  moving: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#E8EEF2',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

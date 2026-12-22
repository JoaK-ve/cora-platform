import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, font, touch } from '../theme/tokens';
import { Icon, type IconName } from './Icon';

export type TabItem<K extends string> = { key: K; label: string; icon: IconName; badge?: number };

export function TabBar<K extends string>({
  items,
  active,
  onChange,
}: {
  items: TabItem<K>[];
  active: K;
  onChange: (key: K) => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}
      accessibilityRole="tablist"
    >
      {items.map((it) => {
        const selected = it.key === active;
        const color = selected ? colors.deepBlue : colors.textSubtle;
        return (
          <Pressable
            key={it.key}
            onPress={() => onChange(it.key)}
            style={styles.item}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={it.badge ? `${it.label}, ${it.badge} nuevos` : it.label}
            testID={`tab-${it.key}`}
          >
            <View style={[styles.iconWrap, selected && styles.iconWrapActive]}>
              <Icon name={it.icon} color={color} size={22} strokeWidth={selected ? 2.2 : 1.8} />
              {!!it.badge && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{it.badge}</Text>
                </View>
              )}
            </View>
            <Text
              style={[styles.label, { color, fontFamily: selected ? font.bold : font.semibold }]}
            >
              {it.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: 8,
  },
  item: { flex: 1, alignItems: 'center', minHeight: touch.min, gap: 2 },
  iconWrap: {
    width: 56,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: { backgroundColor: colors.turquoiseSoft },
  label: { fontSize: 12, lineHeight: 16 },
  badge: {
    position: 'absolute',
    top: -2,
    right: 10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    backgroundColor: colors.amber,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontFamily: font.extrabold, fontSize: 10, color: colors.deepBlue },
});

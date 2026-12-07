import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Profile } from '../navigation/routes';
import { colors, radius, shadow, space, touch } from '../theme/tokens';
import { Icon, type IconName } from '../ui/Icon';
import { AppText, DemoBadge, Wordmark } from '../ui/primitives';

/** Selector temporal de experiencia para la demo. En el producto, el perfil lo determina el rol
 * del miembro tras iniciar sesión, nunca una elección libre en el dispositivo. */
export function ProfileSelectScreen({ onSelect }: { onSelect: (p: Profile) => void }) {
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.top}>
        <Wordmark size={30} />
        <AppText variant="bodyRegular" color={colors.textMuted} style={styles.tagline}>
          Cerca, incluso cuando estás lejos.
        </AppText>
      </View>
      <View style={styles.options}>
        <AppText variant="overline" color={colors.textSubtle}>
          ELIGE LA EXPERIENCIA
        </AppText>
        <Option
          icon="shield"
          title="CORA Protegido"
          subtitle="Para la persona que recibe cuidados. SOS siempre visible y estado claro."
          onPress={() => onSelect('protegido')}
        />
        <Option
          icon="map"
          title="CORA Familia"
          subtitle="Para familiares y cuidadores. Mapa, avisos y círculo familiar."
          onPress={() => onSelect('familia')}
        />
      </View>
      <View style={styles.footer}>
        <DemoBadge />
        <AppText variant="caption" color={colors.textSubtle} style={{ textAlign: 'center' }}>
          Vista previa sin conexión: no se comparte ubicación ni se envían alertas.
        </AppText>
      </View>
    </SafeAreaView>
  );
}

function Option({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      style={({ pressed }) => [styles.option, shadow.card, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.optionIcon}>
        <Icon name={icon} color={colors.turquoiseText} size={24} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="heading">{title}</AppText>
        <AppText variant="bodyRegular" color={colors.textMuted}>
          {subtitle}
        </AppText>
      </View>
      <Icon name="chevron-right" color={colors.textSubtle} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ivory, paddingHorizontal: space.xl },
  top: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  tagline: { textAlign: 'center' },
  options: { gap: space.md },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    minHeight: touch.large + 24,
  },
  optionIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.turquoiseSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl },
});

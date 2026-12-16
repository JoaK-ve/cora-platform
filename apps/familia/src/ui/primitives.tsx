import type { ReactNode } from 'react';
import {
  Image,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import logoFull from '../../assets/brand/cora-logo-horizontal.png';
import logoName from '../../assets/brand/cora-nombre.png';
import logoSymbol from '../../assets/brand/cora-simbolo.png';
import { colors, font, radius, space, type } from '../theme/tokens';

type TextProps = {
  children: ReactNode;
  variant?: 'display' | 'title' | 'heading' | 'body' | 'bodyRegular' | 'caption' | 'overline';
  color?: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  testID?: string;
};

export function AppText({
  children,
  variant = 'body',
  color = colors.text,
  style,
  numberOfLines,
  testID,
}: TextProps) {
  return (
    <Text style={[type[variant], { color }, style]} numberOfLines={numberOfLines} testID={testID}>
      {children}
    </Text>
  );
}

/** Logotipo CORA a partir del arte maestro aprobado (símbolo + nombre). `full` incluye el lema. */
export function Wordmark({ size = 22, full = false }: { size?: number; full?: boolean }) {
  if (full) {
    // Proporción del logo horizontal maestro: 2597 × 1031.
    return (
      <Image
        source={logoFull}
        style={{ width: size * 2.519 * 3, height: size * 3 }}
        resizeMode="contain"
        accessibilityRole="header"
        accessibilityLabel="CORA. Cerca, incluso cuando estás lejos."
      />
    );
  }
  return (
    <View style={styles.wordmark} accessibilityRole="header" accessibilityLabel="CORA">
      <Image
        source={logoSymbol}
        style={{ width: size * 1.35 * 0.878, height: size * 1.35 }}
        resizeMode="contain"
      />
      <Image source={logoName} style={{ width: size * 3.759, height: size }} resizeMode="contain" />
    </View>
  );
}

export function Avatar({
  initials,
  tint,
  size = 44,
  ring,
  dimmed,
  uri,
  testID,
}: {
  initials: string;
  tint: string;
  size?: number;
  ring?: string;
  dimmed?: boolean;
  /** Foto de perfil (data URI); sin ella, círculo con las iniciales. */
  uri?: string;
  testID?: string;
}) {
  if (uri)
    return (
      <Image
        source={{ uri }}
        testID={testID}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: ring ? 3 : 0,
          borderColor: ring ?? 'transparent',
          opacity: dimmed ? 0.5 : 1,
        }}
        accessibilityElementsHidden
      />
    );
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: dimmed ? colors.offline : tint,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: ring ? 3 : 0,
        borderColor: ring ?? 'transparent',
      }}
      testID={testID}
      accessibilityElementsHidden
    >
      <Text style={{ fontFamily: font.extrabold, fontSize: size * 0.36, color: '#FFFFFF' }}>
        {initials}
      </Text>
    </View>
  );
}

export type Tone = 'ok' | 'attention' | 'urgent' | 'neutral';

const toneColors: Record<Tone, { bg: string; fg: string; dot: string }> = {
  ok: { bg: colors.turquoiseSoft, fg: colors.turquoiseText, dot: colors.turquoise },
  attention: { bg: colors.amberSoft, fg: colors.amberText, dot: colors.amber },
  urgent: { bg: colors.sosSoft, fg: colors.sosText, dot: colors.sos },
  neutral: { bg: colors.offlineSoft, fg: colors.textMuted, dot: colors.offline },
};

export function StatusPill({
  tone,
  label,
  style,
}: {
  tone: Tone;
  label: string;
  style?: StyleProp<ViewStyle>;
}) {
  const c = toneColors[tone];
  return (
    <View style={[styles.pill, { backgroundColor: c.bg }, style]}>
      <View style={[styles.pillDot, { backgroundColor: c.dot }]} />
      <Text style={[type.caption, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

export function toneDot(tone: Tone): string {
  return toneColors[tone].dot;
}

/** Aviso permanente de que todo lo que se ve es simulado (AGENTS.md: no presentar datos ficticios
 * como reales). */
export function DemoBadge({
  style,
  label = 'DATOS SIMULADOS',
}: {
  style?: StyleProp<ViewStyle>;
  label?: string;
}) {
  return (
    <View style={[styles.demo, style]} accessibilityLabel={label.toLowerCase()}>
      <Text style={[type.overline, { color: colors.amberText }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: space.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  pillDot: { width: 7, height: 7, borderRadius: 4 },
  demo: {
    backgroundColor: colors.amberSoft,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm + 2,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#F3D9A8',
  },
});

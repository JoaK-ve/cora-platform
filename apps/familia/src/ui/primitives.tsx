import type { ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { colors, font, radius, space, type } from '../theme/tokens';

type TextProps = {
  children: ReactNode;
  variant?: 'display' | 'title' | 'heading' | 'body' | 'bodyRegular' | 'caption' | 'overline';
  color?: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
};

export function AppText({
  children,
  variant = 'body',
  color = colors.text,
  style,
  numberOfLines,
}: TextProps) {
  return (
    <Text style={[type[variant], { color }, style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

/** Logotipo provisional: solo el nombre en Nunito. El símbolo maestro del mockup aprobado está
 * pendiente de reconstrucción fiel (IDENTITY.md §3) y no se inventa aquí. */
export function Wordmark({
  size = 22,
  color = colors.deepBlue,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <View style={styles.wordmark} accessibilityRole="header" accessibilityLabel="CORA">
      <View style={[styles.dot, { width: size * 0.36, height: size * 0.36 }]} />
      <Text style={{ fontFamily: font.extrabold, fontSize: size, color, letterSpacing: 1.5 }}>
        CORA
      </Text>
    </View>
  );
}

export function Avatar({
  initials,
  tint,
  size = 44,
  ring,
  dimmed,
}: {
  initials: string;
  tint: string;
  size?: number;
  ring?: string;
  dimmed?: boolean;
}) {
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
export function DemoBadge({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.demo, style]} accessibilityLabel="Datos simulados de demostración">
      <Text style={[type.overline, { color: colors.amberText }]}>DATOS SIMULADOS</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { borderRadius: 999, backgroundColor: colors.turquoise },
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

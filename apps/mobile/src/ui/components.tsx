import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from './theme';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </View>
  );
}

export type Tone = 'ok' | 'warn' | 'error' | 'info' | 'muted';

export function Row({ label, value, tone }: { label: string; value: string; tone?: Tone }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, tone ? { color: toneColor(tone) } : null]}>{value}</Text>
    </View>
  );
}

export function Note({ children, tone = 'muted' }: { children: ReactNode; tone?: Tone }) {
  return <Text style={[styles.note, { color: toneColor(tone) }]}>{children}</Text>;
}

export function Button({
  title,
  onPress,
  disabled = false,
  variant = 'primary',
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'danger' && styles.buttonDanger,
        disabled && styles.buttonDisabled,
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      <Text style={[styles.buttonText, variant === 'secondary' && styles.buttonTextSecondary]}>
        {title}
      </Text>
    </Pressable>
  );
}

export function toneColor(tone: Tone): string {
  switch (tone) {
    case 'ok':
      return colors.ok;
    case 'warn':
      return colors.warn;
    case 'error':
      return colors.error;
    case 'info':
      return colors.info;
    case 'muted':
      return colors.muted;
  }
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    gap: 6,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  label: { color: colors.muted, flexShrink: 1 },
  value: { color: colors.text, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  note: { fontSize: 13, lineHeight: 18 },
  button: {
    backgroundColor: colors.info,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  buttonSecondary: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.info },
  buttonDanger: { backgroundColor: colors.error },
  buttonDisabled: { opacity: 0.4 },
  buttonPressed: { opacity: 0.75 },
  buttonText: { color: '#FFFFFF', fontWeight: '700' },
  buttonTextSecondary: { color: colors.info },
});

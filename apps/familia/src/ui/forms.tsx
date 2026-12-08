import { Pressable, StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { colors, font, radius, space, touch } from '../theme/tokens';
import { AppText } from './primitives';

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  autoCapitalize = 'none',
  large,
  testID,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'characters' | 'words' | 'sentences';
  large?: boolean;
  testID?: string;
}) {
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="caption" color={colors.textMuted}>
        {label}
      </AppText>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSubtle}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        accessibilityLabel={label}
        testID={testID}
        style={[styles.input, large && styles.inputLarge]}
      />
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  testID,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'urgent' | 'ok';
  disabled?: boolean;
  testID?: string;
}) {
  const bg = {
    primary: colors.deepBlue,
    secondary: colors.surface,
    urgent: colors.sos,
    ok: colors.turquoise,
  }[kind];
  const fg = kind === 'secondary' || kind === 'ok' ? colors.deepBlue : colors.surface;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg },
        kind === 'secondary' && styles.secondary,
        (pressed || disabled) && { opacity: disabled ? 0.5 : 0.85 },
      ]}
    >
      <AppText variant="heading" color={fg}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function ErrorText({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <View style={styles.error} accessibilityLiveRegion="polite">
      <AppText variant="caption" color={colors.sosText}>
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: touch.min,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: space.lg,
    fontFamily: font.semibold,
    fontSize: 17,
    color: colors.text,
  },
  inputLarge: {
    minHeight: 64,
    fontFamily: font.extrabold,
    fontSize: 28,
    letterSpacing: 4,
    textAlign: 'center',
  },
  button: {
    minHeight: touch.min,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
  },
  secondary: { borderWidth: 1, borderColor: colors.border },
  error: {
    backgroundColor: colors.sosSoft,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
});

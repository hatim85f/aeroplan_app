import { Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '../constants/colors';
import { scaleFont } from '../constants/globalWidth';

export default function AppButton({ title, onPress, variant = 'primary', style, disabled = false }) {
  const isOutline = variant === 'outline';

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isOutline && styles.outline,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Text style={[styles.text, isOutline && styles.outlineText]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 12,
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: 18,
    width: '100%',
  },
  outline: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
  },
  pressed: {
    opacity: 0.82,
  },
  disabled: {
    opacity: 0.55,
  },
  text: {
    color: colors.white,
    fontSize: scaleFont(15),
    fontWeight: '700',
  },
  outlineText: {
    color: colors.textPrimary,
  },
});

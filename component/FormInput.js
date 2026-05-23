import { forwardRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { colors } from '../constants/colors';
import { scaleFont } from '../constants/globalWidth';

const FormInput = forwardRef(function FormInput(
  {
    label,
    placeholder,
    value,
    onChangeText,
    secureTextEntry = false,
    keyboardType = 'default',
    autoCapitalize = 'none',
    autoFocus = false,
    returnKeyType = 'next',
    blurOnSubmit = false,
    onSubmitEditing,
    rightAccessory,
  },
  ref,
) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputShell}>
        <TextInput
          autoCapitalize={autoCapitalize}
          autoFocus={autoFocus}
          blurOnSubmit={blurOnSubmit}
          keyboardType={keyboardType}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmitEditing}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          ref={ref}
          returnKeyType={returnKeyType}
          secureTextEntry={secureTextEntry}
          style={styles.input}
          value={value}
        />
        {rightAccessory ? <View style={styles.accessory}>{rightAccessory}</View> : null}
      </View>
    </View>
  );
});

export default FormInput;

const styles = StyleSheet.create({
  container: {
    gap: 7,
    width: '100%',
  },
  label: {
    color: colors.textPrimary,
    fontSize: scaleFont(13),
    fontWeight: '700',
  },
  inputShell: {
    alignItems: 'center',
    backgroundColor: colors.inputBackground,
    borderColor: colors.border,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    minHeight: 50,
  },
  input: {
    color: colors.textPrimary,
    flex: 1,
    fontSize: scaleFont(14),
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 0,
  },
  accessory: {
    alignItems: 'center',
    height: 50,
    justifyContent: 'center',
    paddingRight: 12,
  },
});

import { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import AppButton from '../../component/AppButton';
import AuthLayout from '../../component/AuthLayout';
import ScreenHeader from '../../component/ScreenHeader';
import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { resendVerificationCode, verifyAccount } from '../../store/auth/authActions';

export default function VerifyAccountScreen({ email, onBack, onVerified }) {
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const updateCode = (index) => (value) => {
    const next = [...code];
    next[index] = value.replace(/\D/g, '').slice(-1);
    setCode(next);
  };

  const handleVerifyCode = async () => {
    const enteredCode = code.join('');
    const trimmedEmail = email?.trim();

    if (!trimmedEmail) {
      Alert.alert('Missing email', 'Please go back and create the account again.');
      return;
    }

    if (enteredCode.length !== 6) {
      Alert.alert('Invalid code', 'Please enter the 6-digit verification code.');
      return;
    }

    try {
      setLoading(true);
      const userDetails = await verifyAccount({ email: trimmedEmail, code: enteredCode });
      onVerified?.(userDetails);
    } catch (error) {
      Alert.alert('Verification failed', error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    const trimmedEmail = email?.trim();

    if (!trimmedEmail) {
      Alert.alert('Missing email', 'Please go back and create the account again.');
      return;
    }

    try {
      setResending(true);
      await resendVerificationCode({ email: trimmedEmail });
      Alert.alert('Code sent', 'A new verification code has been sent.');
    } catch (error) {
      Alert.alert('Resend failed', error.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout>
      <ScreenHeader canGoBack onBack={onBack} />

      <View style={styles.header}>
        <Text style={styles.title}>Verify your account</Text>
        <Text style={styles.subtitle}>
          Enter the 6-digit code sent to <Text style={styles.email}>{email || 'your email'}</Text>
        </Text>
      </View>

      <Image
        resizeMode="contain"
        source={require('../../assets/images/verify_image.png')}
        style={styles.illustration}
      />

      <View style={styles.codeRow}>
        {code.map((value, index) => (
          <TextInput
            key={index}
            keyboardType="number-pad"
            maxLength={1}
            onChangeText={updateCode(index)}
            style={styles.codeInput}
            value={value}
          />
        ))}
      </View>

      <View style={styles.resendBox}>
        <Text style={styles.resendText}>Didn't receive code?</Text>
        <Pressable disabled={resending} onPress={handleResendCode}>
          <Text style={[styles.resendAction, resending && styles.disabledText]}>
            {resending ? 'Sending...' : 'Resend code'}
          </Text>
        </Pressable>
      </View>

      <AppButton
        disabled={loading}
        onPress={handleVerifyCode}
        title={loading ? 'Verifying...' : 'Verify Code'}
        style={styles.button}
      />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
  },
  title: {
    color: colors.textPrimary,
    fontSize: scaleFont(22),
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: scaleFont(14),
    lineHeight: 21,
    marginTop: 10,
    maxWidth: 280,
    textAlign: 'center',
  },
  email: {
    color: colors.primary,
    fontWeight: '800',
  },
  illustration: {
    alignSelf: 'center',
    height: 150,
    marginBottom: 34,
    marginTop: 38,
    width: 180,
  },
  codeRow: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
  },
  codeInput: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    color: colors.textPrimary,
    fontSize: scaleFont(24),
    fontWeight: '800',
    height: 56,
    textAlign: 'center',
    width: 46,
  },
  resendBox: {
    alignItems: 'center',
    gap: 8,
    marginTop: 36,
  },
  resendText: {
    color: colors.textSecondary,
    fontSize: scaleFont(14),
  },
  resendAction: {
    color: colors.primary,
    fontSize: scaleFont(14),
    fontWeight: '800',
  },
  disabledText: {
    opacity: 0.6,
  },
  button: {
    marginTop: 'auto',
  },
});

import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import AppButton from '../../component/AppButton';
import AuthLayout from '../../component/AuthLayout';
import FormInput from '../../component/FormInput';
import ScreenHeader from '../../component/ScreenHeader';
import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { forgotPassword } from '../../store/auth/authActions';

export default function ForgotPasswordScreen({ onBack }) {
  const [email, setEmail] = useState('');
  const [isSent, setIsSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSendResetLink = async () => {
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      Alert.alert('Missing email', 'Please enter your email address.');
      return;
    }

    try {
      setLoading(true);
      await forgotPassword({ email: trimmedEmail });
      setIsSent(true);
    } catch (error) {
      Alert.alert('Reset failed', error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <ScreenHeader canGoBack onBack={onBack} />

      <View style={styles.header}>
        <Text style={styles.title}>Forgot Password?</Text>
        <Text style={styles.subtitle}>
          No worries! We'll send you a link to reset your password.
        </Text>
      </View>

      <View style={styles.form}>
        <FormInput
          keyboardType="email-address"
          label="Email"
          onChangeText={setEmail}
          placeholder="you@aeroplan.com"
          value={email}
        />
        <AppButton
          disabled={loading}
          onPress={handleSendResetLink}
          title={loading ? 'Sending...' : 'Send Reset Link'}
        />
      </View>

      {isSent && (
        <View style={styles.successCard}>
          <View style={styles.successIcon}>
            <Text style={styles.successCheck}>v</Text>
          </View>
          <Text style={styles.successTitle}>Reset link sent!</Text>
          <Text style={styles.successText}>We've sent password reset instructions to</Text>
          <Text style={styles.successEmail}>{email.trim() || 'you@aeroplan.com'}</Text>
        </View>
      )}
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    marginBottom: 34,
  },
  title: {
    color: colors.textPrimary,
    fontSize: scaleFont(24),
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: scaleFont(14),
    lineHeight: 21,
    marginTop: 12,
    maxWidth: 280,
    textAlign: 'center',
  },
  form: {
    gap: 18,
  },
  successCard: {
    alignItems: 'center',
    backgroundColor: '#effdf7',
    borderColor: '#c6f2df',
    borderRadius: 18,
    borderWidth: 1,
    marginTop: 44,
    padding: 24,
  },
  successIcon: {
    alignItems: 'center',
    backgroundColor: colors.success,
    borderRadius: 32,
    height: 64,
    justifyContent: 'center',
    width: 64,
  },
  successCheck: {
    color: colors.white,
    fontSize: scaleFont(34),
    fontWeight: '900',
  },
  successTitle: {
    color: colors.textPrimary,
    fontSize: scaleFont(18),
    fontWeight: '800',
    marginTop: 18,
  },
  successText: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
    marginTop: 8,
    textAlign: 'center',
  },
  successEmail: {
    color: colors.primary,
    fontSize: scaleFont(13),
    fontWeight: '800',
    marginTop: 4,
  },
});

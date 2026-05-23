import { useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import AppButton from '../../component/AppButton';
import AuthLayout from '../../component/AuthLayout';
import FormInput from '../../component/FormInput';
import ScreenHeader from '../../component/ScreenHeader';
import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { loginUser } from '../../store/auth/authActions';

export default function LoginScreen({ onAuthenticated, onCreateAccount, onForgotPassword }) {
  const passwordRef = useRef(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const passwordValue = password;

    if (!email.trim() || !passwordValue) {
      Alert.alert('Missing details', 'Please enter your email and password.');
      return;
    }

    try {
      setLoading(true);
      const userDetails = await loginUser({ email, password: passwordValue });
      onAuthenticated?.(userDetails);
    } catch (error) {
      Alert.alert('Login failed', error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <ScreenHeader />

      <View style={styles.header}>
        <Text style={styles.title}>Welcome back!</Text>
        <Text style={styles.subtitle}>Sign in to continue to your account</Text>
      </View>

      <View style={styles.form}>
        <FormInput
          autoFocus
          keyboardType="email-address"
          label="Email"
          onChangeText={setEmail}
          onSubmitEditing={() => passwordRef.current?.focus()}
          placeholder="you@aeroplan.com"
          returnKeyType="next"
          value={email}
        />
        <FormInput
          blurOnSubmit
          label="Password"
          onChangeText={setPassword}
          onSubmitEditing={handleLogin}
          placeholder="Enter password"
          ref={passwordRef}
          rightAccessory={
            <Pressable
              accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'}
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => setPasswordVisible((current) => !current)}
              style={styles.eyeButton}
            >
              <Ionicons
                color={colors.textSecondary}
                name={passwordVisible ? 'eye-off-outline' : 'eye-outline'}
                size={22}
              />
            </Pressable>
          }
          returnKeyType="done"
          secureTextEntry={!passwordVisible}
          value={password}
        />

        <View style={styles.row}>
          <Pressable style={styles.rememberRow}>
            <View style={styles.checkBox}>
              <Text style={styles.checkMark}>v</Text>
            </View>
            <Text style={styles.smallText}>Remember me</Text>
          </Pressable>
          <Pressable onPress={onForgotPassword}>
            <Text style={styles.link}>Forgot Password?</Text>
          </Pressable>
        </View>

        <AppButton
          disabled={loading}
          onPress={handleLogin}
          title={loading ? 'Signing In...' : 'Sign In'}
        />
      </View>

      <View style={styles.footer}>
        <Text style={styles.smallText}>Don't have an account? </Text>
        <Pressable onPress={onCreateAccount}>
          <Text style={styles.link}>Create Account</Text>
        </Pressable>
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    marginBottom: 28,
  },
  title: {
    color: colors.textPrimary,
    fontSize: scaleFont(26),
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: scaleFont(14),
    marginTop: 10,
  },
  form: {
    gap: 18,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  eyeButton: {
    alignItems: 'center',
    height: 38,
    justifyContent: 'center',
    width: 38,
  },
  rememberRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  checkBox: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 5,
    height: 18,
    justifyContent: 'center',
    width: 18,
  },
  checkMark: {
    color: colors.white,
    fontSize: scaleFont(12),
    fontWeight: '900',
  },
  smallText: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
  },
  link: {
    color: colors.primary,
    fontSize: scaleFont(13),
    fontWeight: '800',
  },
  footer: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 'auto',
    paddingTop: 24,
  },
});

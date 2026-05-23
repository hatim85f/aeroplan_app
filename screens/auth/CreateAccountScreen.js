import { useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import AppButton from '../../component/AppButton';
import AuthLayout from '../../component/AuthLayout';
import FormInput from '../../component/FormInput';
import ScreenHeader from '../../component/ScreenHeader';
import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { registerUser } from '../../store/auth/authActions';

export default function CreateAccountScreen({ onBack, onRegistered }) {
  const userNameRef = useRef(null);
  const emailRef = useRef(null);
  const phoneRef = useRef(null);
  const roleRef = useRef(null);
  const managerIdRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmPasswordRef = useRef(null);
  const [form, setForm] = useState({
    fullName: '',
    userName: '',
    email: '',
    phone: '',
    role: 'representative',
    managerId: '',
    password: '',
    confirmPassword: '',
  });
  const [loading, setLoading] = useState(false);

  const updateField = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleCreateAccount = async () => {
    if (!form.email.trim() || !form.password) {
      Alert.alert('Missing details', 'Email and password are required.');
      return;
    }

    if (form.password.length < 8) {
      Alert.alert('Password too short', 'Password must be at least 8 characters.');
      return;
    }

    if (form.password !== form.confirmPassword) {
      Alert.alert('Password mismatch', 'Password and confirmation must match.');
      return;
    }

    try {
      setLoading(true);
      const fallbackUserName = form.email.split('@')[0] || 'representative';
      const userDetails = await registerUser({
        ...form,
        userName: form.userName || fallbackUserName,
      });
      onRegistered?.(userDetails);
    } catch (error) {
      Alert.alert('Create account failed', error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <ScreenHeader canGoBack onBack={onBack} />

      <View style={styles.header}>
        <Text style={styles.title}>Create your account</Text>
        <Text style={styles.subtitle}>Let's get you started</Text>
      </View>

      <View style={styles.form}>
        <FormInput
          autoCapitalize="words"
          autoFocus
          label="Full Name"
          onChangeText={updateField('fullName')}
          onSubmitEditing={() => userNameRef.current?.focus()}
          placeholder="Enter your full name"
          returnKeyType="next"
          value={form.fullName}
        />
        <FormInput
          label="User Name"
          onChangeText={updateField('userName')}
          onSubmitEditing={() => emailRef.current?.focus()}
          placeholder="salesrep1"
          ref={userNameRef}
          returnKeyType="next"
          value={form.userName}
        />
        <FormInput
          keyboardType="email-address"
          label="Email"
          onChangeText={updateField('email')}
          onSubmitEditing={() => phoneRef.current?.focus()}
          placeholder="you@aeroplan.com"
          ref={emailRef}
          returnKeyType="next"
          value={form.email}
        />
        <FormInput
          keyboardType="phone-pad"
          label="Phone Number"
          onChangeText={updateField('phone')}
          onSubmitEditing={() => roleRef.current?.focus()}
          placeholder="Enter phone number"
          ref={phoneRef}
          returnKeyType="next"
          value={form.phone}
        />
        <FormInput
          label="Role"
          onChangeText={updateField('role')}
          onSubmitEditing={() => managerIdRef.current?.focus()}
          placeholder="admin, manager, or representative"
          ref={roleRef}
          returnKeyType="next"
          value={form.role}
        />
        <FormInput
          label="Manager ID"
          onChangeText={updateField('managerId')}
          onSubmitEditing={() => passwordRef.current?.focus()}
          placeholder="Optional manager user id"
          ref={managerIdRef}
          returnKeyType="next"
          value={form.managerId}
        />
        <FormInput
          label="Password"
          onChangeText={updateField('password')}
          onSubmitEditing={() => confirmPasswordRef.current?.focus()}
          placeholder="Create a password"
          ref={passwordRef}
          returnKeyType="next"
          secureTextEntry
          value={form.password}
        />
        <FormInput
          blurOnSubmit
          label="Confirm Password"
          onChangeText={updateField('confirmPassword')}
          onSubmitEditing={handleCreateAccount}
          placeholder="Confirm your password"
          ref={confirmPasswordRef}
          returnKeyType="done"
          secureTextEntry
          value={form.confirmPassword}
        />
        <AppButton
          disabled={loading}
          onPress={handleCreateAccount}
          title={loading ? 'Creating Account...' : 'Create Account'}
        />
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    marginBottom: 18,
  },
  title: {
    color: colors.textPrimary,
    fontSize: scaleFont(22),
    fontWeight: '800',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: scaleFont(13),
    marginTop: 8,
  },
  form: {
    gap: 14,
  },
});

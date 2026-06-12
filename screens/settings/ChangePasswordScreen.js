import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { changePassword } from '../../store/auth/authActions';

export default function ChangePasswordScreen({ navigation, userDetails }) {
  const insets = useSafeAreaInsets();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Missing fields', 'Please fill in all password fields.');
      return;
    }
    if (newPassword.length < 8) {
      Alert.alert('Weak password', 'Your new password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Passwords do not match', 'New password and confirmation must match.');
      return;
    }

    setLoading(true);
    try {
      await changePassword(userDetails.token, { currentPassword, newPassword });
      Alert.alert('Password changed', 'Your password has been updated.');
      navigation.goBack();
    } catch (error) {
      Alert.alert('Could not change password', error?.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.headerIcon}>
          <Ionicons color={colors.textPrimary} name="arrow-back" size={24} />
        </Pressable>
        <Text style={styles.title}>Change Password</Text>
        <View style={styles.headerIcon} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <Text style={styles.label}>Current Password</Text>
            <TextInput
              autoCapitalize="none"
              onChangeText={setCurrentPassword}
              placeholder="Enter current password"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              style={styles.input}
              value={currentPassword}
            />

            <Text style={styles.label}>New Password</Text>
            <TextInput
              autoCapitalize="none"
              onChangeText={setNewPassword}
              placeholder="At least 8 characters"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              style={styles.input}
              value={newPassword}
            />

            <Text style={styles.label}>Confirm New Password</Text>
            <TextInput
              autoCapitalize="none"
              onChangeText={setConfirmPassword}
              placeholder="Re-enter new password"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              style={[styles.input, styles.inputLast]}
              value={confirmPassword}
            />
          </View>

          <Pressable
            disabled={loading}
            onPress={handleSubmit}
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
          >
            {loading ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.submitText}>Update Password</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  flex: { flex: 1 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 6 },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  container: { gap: 16, padding: 16, paddingBottom: 40 },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 12, borderWidth: 1, padding: 16 },
  label: { color: colors.textSecondary, fontSize: scaleFont(12), fontWeight: '900', marginBottom: 6, textTransform: 'uppercase' },
  input: { backgroundColor: colors.inputBackground, borderColor: colors.border, borderRadius: 10, borderWidth: 1, color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '700', marginBottom: 16, paddingHorizontal: 12, paddingVertical: 12 },
  inputLast: { marginBottom: 0 },
  submitButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 12, justifyContent: 'center', paddingVertical: 15 },
  submitButtonDisabled: { opacity: 0.6 },
  submitText: { color: colors.white, fontSize: scaleFont(15), fontWeight: '900' },
});

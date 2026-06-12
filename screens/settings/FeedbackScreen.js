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
import { APP_VERSION, BUILD_NUMBER } from '../../constants/legal';
import { submitFeedback } from '../../store/feedback/feedbackActions';

export default function FeedbackScreen({ navigation, route, userDetails }) {
  const insets = useSafeAreaInsets();
  const type = route?.params?.type === 'problem' ? 'problem' : 'feedback';
  const isProblem = type === 'problem';
  const headerTitle = isProblem ? 'Report a Problem' : 'Send Feedback';
  const placeholder = isProblem
    ? 'Describe the problem you ran into, including any steps to reproduce it.'
    : 'Share your thoughts, ideas, or suggestions to help us improve AeroPlan.';

  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!message.trim()) {
      Alert.alert('Empty message', 'Please write a message before submitting.');
      return;
    }

    setLoading(true);
    try {
      await submitFeedback(userDetails.token, {
        type,
        message: message.trim(),
        appVersion: APP_VERSION,
        buildNumber: BUILD_NUMBER,
        platform: Platform.OS,
      });
      Alert.alert('Thank you', 'Your message has been submitted.');
      navigation.goBack();
    } catch (error) {
      Alert.alert('Could not submit', error?.message || 'Please try again.');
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
        <Text style={styles.title}>{headerTitle}</Text>
        <View style={styles.headerIcon} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
          <Text style={styles.cardLabel}>{isProblem ? 'Problem details' : 'Your feedback'}</Text>
          <View style={styles.card}>
            <TextInput
              multiline
              onChangeText={setMessage}
              placeholder={placeholder}
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              textAlignVertical="top"
              value={message}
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
              <Text style={styles.submitText}>{isProblem ? 'Submit Report' : 'Send Feedback'}</Text>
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
  container: { gap: 12, padding: 16, paddingBottom: 40 },
  cardLabel: { color: colors.textMuted, fontSize: scaleFont(11), fontWeight: '900', textTransform: 'uppercase' },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderRadius: 12, borderWidth: 1, padding: 12 },
  input: { color: colors.textPrimary, fontSize: scaleFont(14), fontWeight: '600', lineHeight: scaleFont(20), minHeight: 160 },
  submitButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: 12, justifyContent: 'center', marginTop: 4, paddingVertical: 15 },
  submitButtonDisabled: { opacity: 0.6 },
  submitText: { color: colors.white, fontSize: scaleFont(15), fontWeight: '900' },
});

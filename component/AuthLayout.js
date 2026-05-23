import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { colors } from '../constants/colors';

export default function AuthLayout({ children, scroll = true }) {
  const content = (
    <View style={styles.content}>
      <View style={styles.glowTop} />
      <View style={styles.glowBottom} />
      {children}
    </View>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundColor,
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flex: 1,
    overflow: 'hidden',
    paddingHorizontal: 22,
    paddingTop: 56,
    paddingBottom: 26,
  },
  glowTop: {
    backgroundColor: colors.primaryLight,
    borderRadius: 180,
    height: 220,
    opacity: 0.75,
    position: 'absolute',
    right: -90,
    top: -100,
    width: 220,
  },
  glowBottom: {
    backgroundColor: '#efe9ff',
    borderRadius: 180,
    bottom: -110,
    height: 230,
    left: -120,
    opacity: 0.7,
    position: 'absolute',
    width: 230,
  },
});

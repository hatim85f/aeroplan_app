import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';
import { LEGAL_UPDATED, TERMS_CONDITIONS } from '../../constants/legal';

export default function TermsScreen({ navigation }) {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={[styles.root, { marginTop: Math.max(insets.top, 26) }]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.headerIcon}>
          <Ionicons color={colors.textPrimary} name="arrow-back" size={24} />
        </Pressable>
        <Text style={styles.title}>Terms & Conditions</Text>
        <View style={styles.headerIcon} />
      </View>

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Text style={styles.updated}>Last updated: {LEGAL_UPDATED}</Text>
        <Text style={styles.intro}>{TERMS_CONDITIONS.intro}</Text>
        {TERMS_CONDITIONS.sections.map((section) => (
          <View key={section.heading} style={styles.section}>
            <Text style={styles.heading}>{section.heading}</Text>
            <Text style={styles.body}>{section.body}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.backgroundColor, flex: 1 },
  header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 6 },
  headerIcon: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  title: { color: colors.textPrimary, fontSize: scaleFont(18), fontWeight: '900' },
  container: { gap: 8, padding: 16, paddingBottom: 40 },
  updated: { color: colors.textMuted, fontSize: scaleFont(12), fontWeight: '800' },
  intro: { color: colors.textSecondary, fontSize: scaleFont(14), lineHeight: scaleFont(22), marginTop: 4 },
  section: { marginTop: 14 },
  heading: { color: colors.textPrimary, fontSize: scaleFont(15), fontWeight: '900', marginBottom: 6 },
  body: { color: colors.textSecondary, fontSize: scaleFont(14), lineHeight: scaleFont(22) },
});

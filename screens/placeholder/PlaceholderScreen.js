import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';

export default function PlaceholderScreen({ navigation, title }) {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={[styles.safeArea, { marginTop: Math.max(insets.top, 26) }]}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation?.openDrawer()} style={styles.menuButton}>
            <Ionicons color={colors.textPrimary} name="menu" size={28} />
          </Pressable>
          <Text style={styles.title}>{title}</Text>
        </View>
        <Text style={styles.text}>This section is hardcoded until the backend and final screens are ready.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.backgroundColor,
    flex: 1,
  },
  container: {
    flex: 1,
    gap: 12,
    padding: 22,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  menuButton: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  title: {
    color: colors.textPrimary,
    fontSize: scaleFont(24),
    fontWeight: '900',
  },
  text: {
    color: colors.textSecondary,
    fontSize: scaleFont(14),
    lineHeight: 21,
  },
});

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../constants/colors';
import { scaleFont } from '../constants/globalWidth';
import AeroLogo from './AeroLogo.js';

export default function ScreenHeader({ canGoBack = false, onBack }) {
  return (
    <View style={styles.container}>
      <View style={styles.side}>
        {canGoBack && (
          <Pressable onPress={onBack} style={styles.backButton}>
            <Text style={styles.backText}>{'<'}</Text>
          </Pressable>
        )}
      </View>
      <AeroLogo />
      <View style={styles.side} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 34,
    width: '100%',
  },
  side: {
    width: 44,
  },
  backButton: {
    alignItems: 'center',
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  backText: {
    color: colors.textPrimary,
    fontSize: scaleFont(28),
    fontWeight: '700',
    lineHeight: 32,
  },
});

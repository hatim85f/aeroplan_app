import { Image, StyleSheet, Text, View } from 'react-native';

import { colors } from '../constants/colors';
import { scaleFont } from '../constants/globalWidth';

export default function AeroLogo({ size = 'medium', stacked = false }) {
  const isLarge = size === 'large';

  return (
    <View style={[styles.container, stacked && styles.stacked]}>
      <Image
        resizeMode="contain"
        source={require('../assets/icon.png')}
        style={[styles.mark, isLarge && styles.largeMark]}
      />
      <Text style={[styles.wordmark, isLarge && styles.largeWordmark]}>AeroPlan</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
  },
  stacked: {
    flexDirection: 'column',
    gap: 10,
  },
  mark: {
    height: 42,
    width: 42,
  },
  largeMark: {
    height: 96,
    width: 96,
  },
  wordmark: {
    color: colors.textPrimary,
    fontSize: scaleFont(20),
    fontWeight: '800',
  },
  largeWordmark: {
    fontSize: scaleFont(28),
  },
});

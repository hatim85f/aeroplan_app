import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import AeroLogo from '../../component/AeroLogo.js';
import AuthLayout from '../../component/AuthLayout';
import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';

export default function SplashScreen({ onFinish }) {
  useEffect(() => {
    if (!onFinish) {
      return undefined;
    }

    const timer = setTimeout(onFinish, 1400);

    return () => clearTimeout(timer);
  }, [onFinish]);

  return (
    <AuthLayout scroll={false}>
      <View style={styles.container}>
        <View style={styles.center}>
          <AeroLogo size="large" stacked />
          <View style={styles.dots}>
            <View style={[styles.dot, styles.activeDot]} />
            <View style={styles.dot} />
            <View style={styles.dot} />
            <View style={styles.dot} />
          </View>
        </View>

        <View style={styles.bottom}>
          <View style={styles.progressTrack}>
            <View style={styles.progressFill} />
          </View>
          <Text style={styles.loading}>Loading your experience...</Text>
        </View>
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  dots: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 18,
  },
  dot: {
    backgroundColor: colors.primaryLight,
    borderRadius: 4,
    height: 7,
    width: 7,
  },
  activeDot: {
    backgroundColor: colors.primary,
  },
  bottom: {
    alignItems: 'center',
    paddingBottom: 18,
  },
  progressTrack: {
    backgroundColor: colors.primaryLight,
    borderRadius: 4,
    height: 5,
    overflow: 'hidden',
    width: 76,
  },
  progressFill: {
    backgroundColor: colors.primary,
    borderRadius: 4,
    height: '100%',
    width: '45%',
  },
  loading: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    marginTop: 20,
  },
});

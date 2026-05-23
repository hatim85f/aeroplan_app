import { Image, StyleSheet, Text, View } from 'react-native';

import AppButton from '../../component/AppButton';
import AuthLayout from '../../component/AuthLayout';
import { colors } from '../../constants/colors';
import { scaleFont } from '../../constants/globalWidth';

export default function LandingScreen({ checkingSession, onCreateAccount, onLogin }) {
  return (
    <AuthLayout scroll={false}>
      <View style={styles.container}>
        <Image
          resizeMode="contain"
          source={require('../../assets/images/landing_image.png')}
          style={styles.image}
        />

        <View style={styles.actions}>
          {checkingSession && <Text style={styles.status}>Checking saved session...</Text>}
          <AppButton disabled={checkingSession} onPress={onLogin} title="Login" />
          <AppButton
            disabled={checkingSession}
            onPress={onCreateAccount}
            title="Create Account"
            variant="outline"
          />
        </View>
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingBottom: 18,
  },
  image: {
    alignSelf: 'center',
    flex: 1,
    maxHeight: 560,
    width: '100%',
  },
  actions: {
    gap: 12,
  },
  status: {
    color: colors.textSecondary,
    fontSize: scaleFont(12),
    textAlign: 'center',
  },
});

import { useCallback, useState } from 'react';

import CreateAccountScreen from '../screens/auth/CreateAccountScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import LandingScreen from '../screens/auth/LandingScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import VerifyAccountScreen from '../screens/auth/VerifyAccountScreen';

export default function AuthNavigator({ checkingSession, onAuthenticated }) {
  const [screen, setScreen] = useState('landing');
  const [pendingUserDetails, setPendingUserDetails] = useState(null);

  const showLanding = useCallback(() => setScreen('landing'), []);
  const showLogin = useCallback(() => setScreen('login'), []);
  const showCreateAccount = useCallback(() => setScreen('createAccount'), []);
  const showForgotPassword = useCallback(() => setScreen('forgotPassword'), []);

  const handleRegistered = useCallback((nextUserDetails) => {
    setPendingUserDetails(nextUserDetails);
    setScreen('verifyAccount');
  }, []);

  const handleVerified = useCallback((verifiedUserDetails) => {
    onAuthenticated?.(verifiedUserDetails || pendingUserDetails);
  }, [onAuthenticated, pendingUserDetails]);

  if (screen === 'createAccount') {
    return <CreateAccountScreen onBack={showLanding} onRegistered={handleRegistered} />;
  }

  if (screen === 'verifyAccount') {
    return (
      <VerifyAccountScreen
        email={pendingUserDetails?.user?.email}
        onBack={showCreateAccount}
        onVerified={handleVerified}
      />
    );
  }

  if (screen === 'forgotPassword') {
    return <ForgotPasswordScreen onBack={showLogin} />;
  }

  if (screen === 'login') {
    return (
      <LoginScreen
        onAuthenticated={onAuthenticated}
        onCreateAccount={showCreateAccount}
        onForgotPassword={showForgotPassword}
      />
    );
  }

  return (
    <LandingScreen
      checkingSession={checkingSession}
      onCreateAccount={showCreateAccount}
      onLogin={showLogin}
    />
  );
}

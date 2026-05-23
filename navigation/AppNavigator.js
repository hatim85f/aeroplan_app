import { useCallback, useEffect, useRef, useState } from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';

import AuthNavigator from './AuthNavigator';
import MainDrawerNavigator from './MainDrawerNavigator';
import { setUnauthorizedHandler } from '../store/apiClient';
import { clearUserDetails, restoreSavedSession } from '../store/auth/authActions';
import {
  markNotificationOpened,
  registerForPushNotifications,
  removePushNotificationToken,
} from '../store/notifications/notificationActions';
import { DEFAULT_WEBSITE_URL, loadAppMainDetails } from '../store/appMainDetails/appMainDetailsActions';

export default function AppNavigator() {
  const navigationRef = useRef(createNavigationContainerRef());
  const [checkingSession, setCheckingSession] = useState(true);
  const [highlightedInvitationId, setHighlightedInvitationId] = useState(null);
  const [appMetadata, setAppMetadata] = useState({ websiteURL: DEFAULT_WEBSITE_URL });
  const [userDetails, setUserDetails] = useState(null);

  useEffect(() => {
    loadAppMainDetails()
      .then(setAppMetadata)
      .catch(() => setAppMetadata({ websiteURL: DEFAULT_WEBSITE_URL }));
  }, []);

  useEffect(() => {
    const loadSavedUser = async () => {
      try {
        const savedUser = await restoreSavedSession();
        setUserDetails(savedUser);
      } finally {
        setCheckingSession(false);
      }
    };

    loadSavedUser();
  }, []);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(async (response) => {
      const data = response.notification.request.content.data || {};
      const payload = data.payload || data;
      const notificationId = data.notificationId || data._id || data.id;

      if (userDetails?.token && notificationId) {
        await markNotificationOpened(userDetails.token, notificationId).catch(() => {});
      }

      if (data.routeName === 'TeamInvitations') {
        const invitationId = payload.invitationId || null;
        setHighlightedInvitationId(invitationId);

        if (navigationRef.current?.isReady()) {
          navigationRef.current.navigate('TeamInvitations', { invitationId });
        }
      }
    });

    return () => subscription.remove();
  }, [userDetails?.token]);

  useEffect(() => {
    if (userDetails?.token) {
      registerForPushNotifications(userDetails.token).catch(() => {});
    }
  }, [userDetails?.token]);

  const handleAuthenticated = useCallback((nextUserDetails) => {
    setUserDetails(nextUserDetails);
  }, []);

  const handleSessionExpired = useCallback(async () => {
    await clearUserDetails().catch(() => {});
    setHighlightedInvitationId(null);
    setUserDetails(null);
  }, []);

  useEffect(() => {
    return setUnauthorizedHandler(handleSessionExpired);
  }, [handleSessionExpired]);

  const handleLogout = useCallback(async () => {
    await removePushNotificationToken(userDetails?.token).catch(() => {});
    await clearUserDetails().catch(() => {});
    setHighlightedInvitationId(null);
    setUserDetails(null);
  }, [userDetails?.token]);

  return (
    <NavigationContainer ref={navigationRef.current}>
      {userDetails ? (
        <MainDrawerNavigator
          highlightedInvitationId={highlightedInvitationId}
          onLogout={handleLogout}
          onUserDetailsChanged={setUserDetails}
          appMetadata={appMetadata}
          userDetails={userDetails}
        />
      ) : (
        <AuthNavigator checkingSession={checkingSession} onAuthenticated={handleAuthenticated} />
      )}
    </NavigationContainer>
  );
}

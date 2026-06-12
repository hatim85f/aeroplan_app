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
  const pendingNotifRef = useRef(null);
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

  // Build a navigation target from a notification's data payload.
  const routeFromNotification = useCallback((response) => {
    const data = response?.notification?.request?.content?.data || {};
    if (!data.routeName) return null;
    const payload = data.payload || {};
    const { routeName, notificationId, category, payload: _p, ...rest } = data;
    const params = routeName === 'TeamInvitations'
      ? { invitationId: (payload.invitationId ?? data.invitationId) || null }
      : { ...payload, ...rest };
    return { routeName, params, notificationId: notificationId || data._id || data.id };
  }, []);

  // Navigate to the notification's screen. If the nav container isn't ready yet
  // (e.g. cold start from a killed app), stash it and flush onReady.
  const navigateToNotification = useCallback((target) => {
    if (!target) return;
    if (!navigationRef.current?.isReady()) {
      pendingNotifRef.current = target;
      return;
    }
    if (target.routeName === 'TeamInvitations') {
      setHighlightedInvitationId(target.params?.invitationId || null);
    }
    try {
      navigationRef.current.navigate(target.routeName, target.params || {});
    } catch (error) {
      // Unknown route — ignore rather than crash.
    }
  }, []);

  // Foreground / background tap (app already running).
  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(async (response) => {
      const target = routeFromNotification(response);
      if (target?.notificationId && userDetails?.token) {
        await markNotificationOpened(userDetails.token, target.notificationId).catch(() => {});
      }
      navigateToNotification(target);
    });
    return () => subscription.remove();
  }, [userDetails?.token, routeFromNotification, navigateToNotification]);

  // Cold start: app was opened by tapping a push while it was killed.
  useEffect(() => {
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        const target = routeFromNotification(response);
        if (!target) return;
        navigateToNotification(target);
        if (target.notificationId && userDetails?.token) {
          markNotificationOpened(userDetails.token, target.notificationId).catch(() => {});
        }
      })
      .catch(() => {});
  }, [userDetails?.token, routeFromNotification, navigateToNotification]);

  useEffect(() => {
    if (userDetails?.token) {
      let cancelled = false;
      const timers = [];

      const registerWithRetry = async (attempt = 1) => {
        const result = await registerForPushNotifications(userDetails.token).catch((error) => {
          console.warn('[push] registration attempt failed:', error?.message || error);
          return null;
        });

        if (!result && !cancelled && attempt < 3) {
          timers.push(setTimeout(() => registerWithRetry(attempt + 1), attempt * 5000));
        }
      };

      registerWithRetry();

      return () => {
        cancelled = true;
        timers.forEach(clearTimeout);
      };
    }

    return undefined;
  }, [userDetails?.token]);

  const handleAuthenticated = useCallback((nextUserDetails) => {
    setUserDetails(nextUserDetails);
    if (nextUserDetails?.token) {
      registerForPushNotifications(nextUserDetails.token).catch((error) => {
        console.warn('[push] immediate auth registration failed:', error?.message || error);
      });
    }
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
    <NavigationContainer
      ref={navigationRef.current}
      onReady={() => {
        // Flush a deep-link captured before the navigator was ready (cold start).
        if (pendingNotifRef.current) {
          const target = pendingNotifRef.current;
          pendingNotifRef.current = null;
          navigateToNotification(target);
        }
      }}
    >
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

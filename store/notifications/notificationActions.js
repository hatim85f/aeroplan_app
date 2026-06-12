import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

import { apiRequest } from '../apiClient';
import { mainLink } from '../mainLink';

const DEVICE_ID_STORAGE_KEY = 'aeroplan:deviceId';
const PUSH_TOKEN_STORAGE_KEY = 'aeroplan:expoPushToken';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Domain-based notification channels. Each domain has its own sound; "general"
// uses the system default. Keep channel ids + sound file names in sync with the
// backend helpers/notify.js CATEGORIES and the app.json expo-notifications sounds.
export const NOTIFICATION_CHANNELS = [
  { id: 'tasks', name: 'Tasks', sound: 'tasks.wav', importance: 'high' },
  { id: 'planning', name: 'Planning', sound: 'plans.wav', importance: 'high' },
  { id: 'forecast', name: 'Forecast', sound: 'forecast.wav', importance: 'default' },
  { id: 'orders', name: 'Orders', sound: 'orders.wav', importance: 'high' },
  { id: 'sales', name: 'Sales', sound: 'sales.wav', importance: 'default' },
  { id: 'stocks', name: 'Stocks', sound: 'stocks.wav', importance: 'default' },
  { id: 'general', name: 'General', sound: undefined, importance: 'default' },
];

export const registerNotificationChannels = async () => {
  if (Platform.OS !== 'android') return;

  const importanceMap = {
    max: Notifications.AndroidImportance.MAX,
    high: Notifications.AndroidImportance.HIGH,
    default: Notifications.AndroidImportance.DEFAULT,
  };

  await Promise.all(
    NOTIFICATION_CHANNELS.map((channel) =>
      Notifications.setNotificationChannelAsync(channel.id, {
        name: channel.name,
        importance: importanceMap[channel.importance] || Notifications.AndroidImportance.DEFAULT,
        sound: channel.sound,
      }).catch((error) => {
        console.warn('[push] channel setup failed:', channel.id, error?.message || error);
      }),
    ),
  );
};

export const getDeviceId = async () => {
  const savedDeviceId = await AsyncStorage.getItem(DEVICE_ID_STORAGE_KEY);

  if (savedDeviceId) {
    return savedDeviceId;
  }

  const nextDeviceId = `device-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  await AsyncStorage.setItem(DEVICE_ID_STORAGE_KEY, nextDeviceId);
  return nextDeviceId;
};

const getPlatform = () => {
  if (Platform.OS === 'ios' || Platform.OS === 'android' || Platform.OS === 'web') {
    return Platform.OS;
  }

  return 'unknown';
};

const getProjectId = () =>
  Constants.expoConfig?.extra?.eas?.projectId ||
  Constants.easConfig?.projectId ||
  Constants.manifest2?.extra?.expoClient?.extra?.eas?.projectId;

const getTokenPrefix = (token = '') => {
  const bracketIndex = token.indexOf('[');
  return bracketIndex >= 0 ? token.slice(0, bracketIndex + 1) : token.slice(0, 24);
};

export const registerForPushNotifications = async (authToken) => {
  console.log('[push] register start', {
    apiBaseUrl: mainLink,
    appOwnership: Constants.appOwnership,
    hasBackendAuthToken: Boolean(authToken),
    platform: getPlatform(),
  });

  if (!authToken) {
    console.warn('[push] skipped: no auth token');
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    await registerNotificationChannels();
  }

  const existingPermission = await Notifications.getPermissionsAsync();
  let finalStatus = existingPermission.status;

  if (existingPermission.status !== 'granted') {
    const requestedPermission = await Notifications.requestPermissionsAsync();
    finalStatus = requestedPermission.status;
  }

  if (finalStatus !== 'granted') {
    console.warn('[push] skipped: notification permission not granted:', finalStatus);
    return null;
  }

  const projectId = getProjectId();
  if (!projectId) {
    console.warn('[push] no EAS projectId found in app config');
  }

  let token;
  try {
    const tokenResult = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    token = tokenResult.data;
    console.log('[push] expo token acquired', {
      projectId,
      tokenPrefix: getTokenPrefix(token),
    });
  } catch (error) {
    console.warn('[push] getExpoPushTokenAsync failed:', error?.message || error);
    return null;
  }

  const deviceId = await getDeviceId();

  const requestBody = {
    token,
    platform: getPlatform(),
    deviceId,
    expoPushToken: token,
    projectId,
    appOwnership: Constants.appOwnership,
    deviceName: Constants.deviceName,
  };

  console.log('[push] sending register-token request', {
    apiBaseUrl: mainLink,
    body: {
      ...requestBody,
      expoPushToken: getTokenPrefix(token),
      token: getTokenPrefix(token),
    },
    hasBackendAuthToken: Boolean(authToken),
  });

  try {
    const response = await apiRequest('/notifications/register-token', {
      method: 'POST',
      token: authToken,
      body: requestBody,
    });
    console.log('[push] register-token response', {
      success: response?.success,
      tokenCount: response?.data?.notificationTokens?.length || response?.data?.pushTokens?.length || 0,
    });
  } catch (error) {
    console.warn('[push] register-token API call failed:', error?.message || error);
    return null;
  }

  await AsyncStorage.setItem(PUSH_TOKEN_STORAGE_KEY, token);
  console.log('[push] registered token for this device:', token);

  return { token, platform: getPlatform(), deviceId };
};

export const removePushNotificationToken = async (authToken) => {
  if (!authToken) {
    return;
  }

  const token = await AsyncStorage.getItem(PUSH_TOKEN_STORAGE_KEY);
  const deviceId = await getDeviceId();

  await apiRequest('/notifications/remove-token', {
    method: 'DELETE',
    token: authToken,
    body: token ? { token } : { deviceId },
  });
  await AsyncStorage.removeItem(PUSH_TOKEN_STORAGE_KEY);
};

export const getNotifications = (token) =>
  apiRequest('/notifications', {
    token,
  });

export const markNotificationOpened = (token, notificationId) =>
  apiRequest(`/notifications/${notificationId}/open`, {
    method: 'PATCH',
    token,
  });

export const sendNotification = (token, payload) =>
  apiRequest('/notifications/send', {
    method: 'POST',
    token,
    body: payload,
  });

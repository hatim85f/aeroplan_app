import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

import { apiRequest } from '../apiClient';

const DEVICE_ID_STORAGE_KEY = 'aeroplan:deviceId';
const PUSH_TOKEN_STORAGE_KEY = 'aeroplan:expoPushToken';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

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

const isAndroidExpoGo = () => Platform.OS === 'android' && Constants.appOwnership === 'expo';

export const registerForPushNotifications = async (authToken) => {
  if (!authToken) {
    return null;
  }

  if (isAndroidExpoGo()) {
    return null;
  }

  const existingPermission = await Notifications.getPermissionsAsync();
  let finalStatus = existingPermission.status;

  if (existingPermission.status !== 'granted') {
    const requestedPermission = await Notifications.requestPermissionsAsync();
    finalStatus = requestedPermission.status;
  }

  if (finalStatus !== 'granted') {
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const projectId = getProjectId();
  const tokenResult = await Notifications.getExpoPushTokenAsync(
    projectId ? { projectId } : undefined,
  );
  const token = tokenResult.data;
  const deviceId = await getDeviceId();

  await apiRequest('/notifications/register-token', {
    method: 'POST',
    token: authToken,
    body: {
      token,
      platform: getPlatform(),
      deviceId,
    },
  });
  await AsyncStorage.setItem(PUSH_TOKEN_STORAGE_KEY, token);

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

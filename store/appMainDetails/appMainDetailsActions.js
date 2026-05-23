import AsyncStorage from '@react-native-async-storage/async-storage';

import { colors } from '../../constants/colors';
import { mainLink } from '../mainLink';

export const APP_MAIN_DETAILS_STORAGE_KEY = 'aeroplan:appMainDetails';
export const DEFAULT_WEBSITE_URL = 'https://aeroplan.app';

const normalizeAppDetails = (result = {}) => {
  const data = result.data || result.appMainDetails || result.details || result;

  return {
    ...data,
    websiteURL: data.websiteURL || DEFAULT_WEBSITE_URL,
  };
};

export const applyRemoteColors = (remoteColors = {}) => {
  if (!remoteColors || typeof remoteColors !== 'object') {
    return;
  }

  Object.entries(remoteColors).forEach(([key, value]) => {
    if (typeof value === 'string' && value.trim()) {
      colors[key] = value;
    }
  });
};

export const getSavedAppMainDetails = async () => {
  const saved = await AsyncStorage.getItem(APP_MAIN_DETAILS_STORAGE_KEY);
  return saved ? normalizeAppDetails(JSON.parse(saved)) : null;
};

export const fetchAppMainDetails = async () => {
  const response = await fetch(`${mainLink}/app-main-details`, {
    headers: {
      Accept: 'application/json',
    },
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new Error(result.message || 'Unable to load app details.');
  }

  const details = normalizeAppDetails(result);
  applyRemoteColors(details.colors);
  await AsyncStorage.setItem(APP_MAIN_DETAILS_STORAGE_KEY, JSON.stringify(details));

  return details;
};

export const loadAppMainDetails = async () => {
  const saved = await getSavedAppMainDetails();

  if (saved) {
    applyRemoteColors(saved.colors);
  }

  try {
    return await fetchAppMainDetails();
  } catch {
    return saved || { websiteURL: DEFAULT_WEBSITE_URL };
  }
};

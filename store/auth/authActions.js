import AsyncStorage from '@react-native-async-storage/async-storage';

import { apiRequest, parseApiResponse } from '../apiClient';
import { mainLink } from '../mainLink';

export const AUTH_LOGIN_REQUEST = 'AUTH_LOGIN_REQUEST';
export const AUTH_LOGIN_SUCCESS = 'AUTH_LOGIN_SUCCESS';
export const AUTH_LOGIN_FAILURE = 'AUTH_LOGIN_FAILURE';
export const AUTH_CREATE_ACCOUNT_REQUEST = 'AUTH_CREATE_ACCOUNT_REQUEST';
export const AUTH_VERIFY_ACCOUNT_REQUEST = 'AUTH_VERIFY_ACCOUNT_REQUEST';
export const AUTH_FORGOT_PASSWORD_REQUEST = 'AUTH_FORGOT_PASSWORD_REQUEST';
export const USER_DETAILS_STORAGE_KEY = 'aeroplan:userDetails';

export const loginRequest = () => ({
  type: AUTH_LOGIN_REQUEST,
});

export const loginSuccess = (payload) => ({
  type: AUTH_LOGIN_SUCCESS,
  payload,
});

export const loginFailure = (error) => ({
  type: AUTH_LOGIN_FAILURE,
  error,
});

export const createAccountRequest = (payload) => ({
  type: AUTH_CREATE_ACCOUNT_REQUEST,
  payload,
});

export const verifyAccountRequest = (payload) => ({
  type: AUTH_VERIFY_ACCOUNT_REQUEST,
  payload,
});

export const forgotPasswordRequest = (payload) => ({
  type: AUTH_FORGOT_PASSWORD_REQUEST,
  payload,
});

export const saveUserDetails = async (payload) => {
  await AsyncStorage.setItem(USER_DETAILS_STORAGE_KEY, JSON.stringify(payload));
  return payload;
};

export const getSavedUserDetails = async () => {
  const savedUser = await AsyncStorage.getItem(USER_DETAILS_STORAGE_KEY);
  return savedUser ? JSON.parse(savedUser) : null;
};

export const clearUserDetails = async () => {
  await AsyncStorage.removeItem(USER_DETAILS_STORAGE_KEY);
};

const getResultUser = (result) => result.data || result.user || null;

const createUserDetails = (result, fallbackUser) => ({
  token: result.token,
  tokenType: result.tokenType,
  expiresIn: result.expiresIn,
  user: getResultUser(result) || fallbackUser || null,
});

export const loginUser = async ({ email, password }) => {
  const result = await apiRequest('/auth/login', {
    method: 'POST',
    body: {
      email: email.trim(),
      password,
    },
  });
  const userDetails = createUserDetails(result);

  return saveUserDetails(userDetails);
};

export const registerUser = async ({
  email,
  password,
  fullName,
  userName,
  phone,
  role,
  managerId,
}) => {
  const result = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      email: email.trim(),
      password,
      fullName: fullName.trim(),
      userName: userName.trim(),
      phone: phone.trim(),
      role: role || 'representative',
      ...(managerId ? { managerId: managerId.trim() } : {}),
    },
  });

  return createUserDetails(result, {
    email: email.trim(),
    fullName: fullName.trim(),
    userName: userName.trim(),
    phone: phone.trim(),
    role: role || 'representative',
  });
};

export const verifyAccount = async ({ email, code }) => {
  const result = await apiRequest('/auth/verify-account', {
    method: 'POST',
    body: {
      email: email.trim(),
      code: code.trim(),
    },
  });
  const userDetails = createUserDetails(result);

  return saveUserDetails(userDetails);
};

export const resendVerificationCode = async ({ email }) => {
  return apiRequest('/auth/resend-verification-code', {
    method: 'POST',
    body: {
      email: email.trim(),
    },
  });
};

export const forgotPassword = async ({ email }) => {
  return apiRequest('/auth/forgot-password', {
    method: 'POST',
    body: {
      email: email.trim(),
    },
  });
};

export const resetPassword = async ({ email, code, token, password }) => {
  return apiRequest('/auth/reset-password', {
    method: 'POST',
    body: {
      ...(email ? { email: email.trim() } : {}),
      ...(code ? { code: code.trim() } : {}),
      ...(token ? { token: token.trim() } : {}),
      password,
    },
  });
};

export const getCurrentUser = async (token) => {
  const result = await apiRequest('/auth/me', { token });
  return result.data;
};

export const updateUserProfile = async (token, profile) => {
  const result = await apiRequest('/auth/me/profile', {
    method: 'PATCH',
    token,
    body: profile,
  });

  return result.data || result.user || result.profile || result;
};

export const restoreSavedSession = async () => {
  const savedUserDetails = await getSavedUserDetails();

  if (!savedUserDetails?.token) {
    return null;
  }

  try {
    const user = await getCurrentUser(savedUserDetails.token);
    const refreshedUserDetails = {
      ...savedUserDetails,
      user,
    };

    return saveUserDetails(refreshedUserDetails);
  } catch (error) {
    await clearUserDetails();
    return null;
  }
};

export const changePassword = (token, body) =>
  apiRequest('/auth/me/change-password', { method: 'PATCH', token, body });

export const deleteMyAccount = (token) =>
  apiRequest('/auth/me', { method: 'DELETE', token });

export const checkApiHealth = async () => {
  const response = await fetch(`${mainLink}/health`);
  return parseApiResponse(response);
};

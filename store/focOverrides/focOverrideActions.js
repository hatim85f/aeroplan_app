import { apiRequest } from '../apiClient';

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return query ? `?${query}` : '';
};

export const listFocOverrides = (token, params = {}) =>
  apiRequest(`/foc-overrides${toQueryString(params)}`, { token });

export const getFocOverrideByAccount = (token, accountId) =>
  apiRequest(`/foc-overrides/${accountId}`, { token });

export const getFocOverrideById = getFocOverrideByAccount;

export const createFocOverride = (token, payload) =>
  apiRequest('/foc-overrides', {
    method: 'POST',
    token,
    body: payload,
  });

export const updateFocOverride = (token, accountId, payload) =>
  apiRequest(`/foc-overrides/${accountId}`, {
    method: 'PATCH',
    token,
    body: payload,
  });

export const updateFocOverrideStatus = (token, id, payload) =>
  apiRequest(`/foc-overrides/${id}/status`, {
    method: 'PATCH',
    token,
    body: payload,
  });

export const deleteFocOverride = (token, id) =>
  apiRequest(`/foc-overrides/${id}`, {
    method: 'DELETE',
    token,
  });

export const getFocOverridesByAccount = (token, accountId, params = {}) =>
  apiRequest(`/foc-overrides/${accountId}${toQueryString(params)}`, { token });

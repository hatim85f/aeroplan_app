import { apiRequest } from '../apiClient';

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return query ? `?${query}` : '';
};

export const getAccounts = (token, filters = {}) =>
  apiRequest(`/accounts${toQueryString(filters)}`, { token });

export const getMyVisitAccounts = (token, filters = {}) =>
  apiRequest(`/accounts/my-visits${toQueryString(filters)}`, { token });

export const getAccount = (token, accountId) =>
  apiRequest(`/accounts/${accountId}`, { token });

export const createAccount = (token, payload) =>
  apiRequest('/accounts', {
    method: 'POST',
    token,
    body: payload,
  });

export const updateAccount = (token, accountId, payload) =>
  apiRequest(`/accounts/${accountId}`, {
    method: 'PATCH',
    token,
    body: payload,
  });

export const replaceAccount = (token, accountId, payload) =>
  apiRequest(`/accounts/${accountId}`, {
    method: 'PUT',
    token,
    body: payload,
  });

export const selectAccountForVisit = (token, accountId) =>
  apiRequest(`/accounts/${accountId}/select-for-visit`, {
    method: 'PATCH',
    token,
  });

export const unselectAccountForVisit = (token, accountId) =>
  apiRequest(`/accounts/${accountId}/unselect-for-visit`, {
    method: 'PATCH',
    token,
  });

export const assignRepToAccountsBulk = (token, { accountIds, medicalRepId }) =>
  apiRequest('/accounts/assign-rep-bulk', {
    method: 'PATCH',
    token,
    body: {
      accountIds,
      ...(medicalRepId ? { medicalRepId } : {}),
    },
  });

export const createFocOverrides = (token, payload) =>
  apiRequest('/foc-overrides', {
    method: 'POST',
    token,
    body: payload,
  });

export const replaceFocOverrides = (token, accountId, payload) =>
  apiRequest(`/foc-overrides/${accountId}`, {
    method: 'PATCH',
    token,
    body: payload,
  });

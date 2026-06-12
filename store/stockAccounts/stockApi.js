import { apiRequest } from '../apiClient';

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return query ? `?${query}` : '';
};

export const listStockAccounts = (token, params = {}) =>
  apiRequest(`/stock-accounts${toQueryString(params)}`, { token });

export const createStockAccount = (token, payload) =>
  apiRequest('/stock-accounts', { method: 'POST', token, body: payload });

export const getStockAccountDetails = (token, id) =>
  apiRequest(`/stock-accounts/${id}`, { token });

export const createStockUpdate = (token, id, items) =>
  apiRequest(`/stock-accounts/${id}/updates`, { method: 'POST', token, body: { items } });

export const getStockHistory = (token, id, params = {}) =>
  apiRequest(`/stock-accounts/${id}/history${toQueryString(params)}`, { token });

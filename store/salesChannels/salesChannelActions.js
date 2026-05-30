import { apiRequest } from '../apiClient';

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return query ? `?${query}` : '';
};

export const createSalesChannel = (token, payload) =>
  apiRequest('/sales-channels', {
    method: 'POST',
    token,
    body: payload,
  });

export const listSalesChannels = (token, params = {}) =>
  apiRequest(`/sales-channels${toQueryString(params)}`, { token });

export const getSalesChannelById = (token, id) =>
  apiRequest(`/sales-channels/${id}`, { token });

export const updateSalesChannel = (token, id, payload) =>
  apiRequest(`/sales-channels/${id}`, {
    method: 'PATCH',
    token,
    body: payload,
  });

export const updateSalesChannelStatus = (token, id, payload) =>
  apiRequest(`/sales-channels/${id}/status`, {
    method: 'PATCH',
    token,
    body: payload,
  });

export const deleteSalesChannel = (token, id) =>
  apiRequest(`/sales-channels/${id}`, {
    method: 'DELETE',
    token,
  });

import { apiRequest } from '../apiClient';

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return query ? `?${query}` : '';
};

export const getOrderInitData = (token, accountId) =>
  apiRequest(`/orders/init-data${toQueryString({ accountId })}`, { token });

export const listOrders = (token, params = {}) =>
  apiRequest(`/orders${toQueryString(params)}`, { token });

export const getOrderById = (token, id) =>
  apiRequest(`/orders/${id}`, { token });

export const createOrder = (token, payload) =>
  apiRequest('/orders', {
    method: 'POST',
    token,
    body: payload,
  });

export const updateOrder = (token, id, payload) =>
  apiRequest(`/orders/${id}`, {
    method: 'PATCH',
    token,
    body: payload,
  });

export const updateOrderStatus = (token, id, payload) =>
  apiRequest(`/orders/${id}/status`, {
    method: 'PATCH',
    token,
    body: payload,
  });

export const deleteOrder = (token, id) =>
  apiRequest(`/orders/${id}`, {
    method: 'DELETE',
    token,
  });

export const markOrderEmailSent = (token, id) =>
  apiRequest(`/orders/${id}/mark-email-sent`, {
    method: 'POST',
    token,
  });

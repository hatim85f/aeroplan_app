import { apiRequest } from '../apiClient';

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return query ? `?${query}` : '';
};

export const listProducts = (token, params = {}) =>
  apiRequest(`/products${toQueryString(params)}`, { token });

export const getProductById = (token, id) =>
  apiRequest(`/products/${id}`, { token });

export const createProduct = (token, payload) =>
  apiRequest('/products', {
    method: 'POST',
    token,
    body: payload,
  });

export const updateProduct = (token, id, payload) =>
  apiRequest(`/products/${id}`, {
    method: 'PATCH',
    token,
    body: payload,
  });

export const updateProductStatus = (token, id, payload) =>
  apiRequest(`/products/${id}/status`, {
    method: 'PATCH',
    token,
    body: payload,
  });

export const deleteProduct = (token, id) =>
  apiRequest(`/products/${id}`, {
    method: 'DELETE',
    token,
  });

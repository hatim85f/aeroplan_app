import { apiRequest } from '../apiClient';

const currentYear = () => new Date().getFullYear();

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return query ? `?${query}` : '';
};

export const listTargetPhasing = (token, params = {}) =>
  apiRequest(`/target-phasing${toQueryString({ year: currentYear(), ...params })}`, { token });

export const getTargetPhasingById = (token, id) =>
  apiRequest(`/target-phasing/${id}`, { token });

export const createTargetPhasing = (token, payload) =>
  apiRequest('/target-phasing', { method: 'POST', token, body: payload });

export const updateTargetPhasing = (token, id, payload) =>
  apiRequest(`/target-phasing/${id}`, { method: 'PATCH', token, body: payload });

export const updateTargetPhasingStatus = (token, id, payload) =>
  apiRequest(`/target-phasing/${id}/status`, { method: 'PATCH', token, body: payload });

export const deleteTargetPhasing = (token, id) =>
  apiRequest(`/target-phasing/${id}`, { method: 'DELETE', token });

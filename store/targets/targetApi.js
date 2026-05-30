import { apiRequest } from '../apiClient';

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return query ? `?${query}` : '';
};

export const listTargetAssignments = (token, params = {}) =>
  apiRequest(`/target-assignments${toQueryString(params)}`, { token });

export const getTargetAssignmentById = (token, id) =>
  apiRequest(`/target-assignments/${id}`, { token });

export const createTargetAssignment = (token, payload) =>
  apiRequest('/target-assignments', { method: 'POST', token, body: payload });

export const updateTargetAssignment = (token, id, payload) =>
  apiRequest(`/target-assignments/${id}`, { method: 'PATCH', token, body: payload });

export const updateTargetAssignmentStatus = (token, id, payload) =>
  apiRequest(`/target-assignments/${id}/status`, { method: 'PATCH', token, body: payload });

export const deleteTargetAssignment = (token, id) =>
  apiRequest(`/target-assignments/${id}`, { method: 'DELETE', token });

export const getTargetMonthlyBreakdown = (token, id, phasingId) =>
  apiRequest(`/target-assignments/${id}/monthly-breakdown${toQueryString({ phasingId })}`, { token });

export const getTargetOverview = (token, params = {}) =>
  apiRequest(`/target-assignments/overview${toQueryString(params)}`, { token });

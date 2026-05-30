import { apiRequest } from '../apiClient';

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return query ? `?${query}` : '';
};

export const getMedicalRepProductAssignments = (token, medicalRepId, params = {}) =>
  apiRequest(`/medical-rep-product-assignments/medical-reps/${medicalRepId}${toQueryString(params)}`, { token });

export const createMedicalRepProductAssignment = (token, payload) =>
  apiRequest('/medical-rep-product-assignments', {
    method: 'POST',
    token,
    body: payload,
  });

export const updateMedicalRepProductAssignment = (token, id, payload) =>
  apiRequest(`/medical-rep-product-assignments/${id}`, {
    method: 'PATCH',
    token,
    body: payload,
  });

export const closeMedicalRepProductAssignments = (token, medicalRepId, payload = {}) =>
  apiRequest(`/medical-rep-product-assignments/medical-reps/${medicalRepId}/close`, {
    method: 'POST',
    token,
    body: payload,
  });

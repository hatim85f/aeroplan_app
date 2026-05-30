import { apiRequest } from '../apiClient';

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return query ? `?${query}` : '';
};

export const listSalesTeamMembers = (token, params = {}) =>
  apiRequest(`/sales-team${toQueryString(params)}`, { token });

export const getSalesTeamMemberById = (token, id) =>
  apiRequest(`/sales-team/${id}`, { token });

export const createSalesTeamMember = (token, payload) =>
  apiRequest('/sales-team', {
    method: 'POST',
    token,
    body: payload,
  });

export const updateSalesTeamMember = (token, id, payload) =>
  apiRequest(`/sales-team/${id}`, {
    method: 'PATCH',
    token,
    body: payload,
  });

export const updateSalesTeamMemberStatus = (token, id, payload) =>
  apiRequest(`/sales-team/${id}/status`, {
    method: 'PATCH',
    token,
    body: payload,
  });

export const deleteSalesTeamMember = (token, id) =>
  apiRequest(`/sales-team/${id}`, {
    method: 'DELETE',
    token,
  });

export const getSalesTeamByAccount = (token, accountId) =>
  apiRequest(`/sales-team/account/${accountId}`, { token });

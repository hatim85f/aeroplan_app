import { apiRequest } from '../apiClient';

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return query ? `?${query}` : '';
};

export const createTeamInvitation = (token, payload) =>
  apiRequest('/team-invitations', {
    method: 'POST',
    token,
    body: payload,
  });

export const getTeamInvitations = (token, filters) =>
  apiRequest(`/team-invitations${toQueryString(filters)}`, {
    token,
  });

export const acceptTeamInvitation = (token, invitationId) =>
  apiRequest(`/team-invitations/${invitationId}/accept`, {
    method: 'PATCH',
    token,
  });

export const rejectTeamInvitation = (token, invitationId) =>
  apiRequest(`/team-invitations/${invitationId}/reject`, {
    method: 'PATCH',
    token,
  });

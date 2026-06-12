import { apiRequest } from '../apiClient';

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return query ? `?${query}` : '';
};

export const getMyAchievement = (token, params = {}) =>
  apiRequest(`/achievements/my${toQueryString(params)}`, { token });

export const getTeamAchievement = (token, params = {}) =>
  apiRequest(`/achievements/team${toQueryString(params)}`, { token });

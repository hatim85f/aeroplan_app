import { apiRequest } from '../apiClient';

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
  return query ? `?${query}` : '';
};

export const listPlanningAccounts = (token, params = {}) =>
  apiRequest(`/planning/accounts${toQueryString(params)}`, { token });

export const getAccountSource = (token, params = {}) =>
  apiRequest(`/planning/accounts/source${toQueryString(params)}`, { token });

export const createPlanningAccount = (token, payload) =>
  apiRequest('/planning/accounts', { method: 'POST', token, body: payload });

export const deletePlanningAccount = (token, id) =>
  apiRequest(`/planning/accounts/${id}`, { method: 'DELETE', token });

export const getMyCalendar = (token, params = {}) =>
  apiRequest(`/planning/calendar/my${toQueryString(params)}`, { token });

export const getTeamDay = (token, params = {}) =>
  apiRequest(`/planning/calendar/team${toQueryString(params)}`, { token });

export const getTeamWeek = (token, params = {}) =>
  apiRequest(`/planning/calendar/team-week${toQueryString(params)}`, { token });

export const createVisits = (token, visits) =>
  apiRequest('/planning/visits', { method: 'POST', token, body: { visits } });

export const updateVisit = (token, id, payload) =>
  apiRequest(`/planning/visits/${id}`, { method: 'PATCH', token, body: payload });

export const deleteVisit = (token, id) =>
  apiRequest(`/planning/visits/${id}`, { method: 'DELETE', token });

export const submitPlan = (token, payload) =>
  apiRequest('/planning/submit', { method: 'POST', token, body: payload });

export const getManagerDashboard = (token, params = {}) =>
  apiRequest(`/planning/dashboard/manager${toQueryString(params)}`, { token });

export const getAccountsReport = (token, params = {}) =>
  apiRequest(`/planning/reports/accounts${toQueryString(params)}`, { token });

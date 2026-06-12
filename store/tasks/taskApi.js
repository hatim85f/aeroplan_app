import { apiRequest } from '../apiClient';

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
  return query ? `?${query}` : '';
};

export const listMyTasks = (token, params = {}) =>
  apiRequest(`/tasks/my${toQueryString(params)}`, { token });

export const listTeamTasks = (token, params = {}) =>
  apiRequest(`/tasks/team${toQueryString(params)}`, { token });

export const getAssignableUsers = (token) =>
  apiRequest('/tasks/assignable-users', { token });

export const createTask = (token, payload) =>
  apiRequest('/tasks', { method: 'POST', token, body: payload });

export const getTaskDashboard = (token, id, params = {}) =>
  apiRequest(`/tasks/${id}/dashboard${toQueryString(params)}`, { token });

export const updateTask = (token, id, payload) =>
  apiRequest(`/tasks/${id}`, { method: 'PATCH', token, body: payload });

export const archiveTask = (token, id) =>
  apiRequest(`/tasks/${id}`, { method: 'DELETE', token });

export const addAssignees = (token, id, userIds) =>
  apiRequest(`/tasks/${id}/assignees`, { method: 'POST', token, body: { userIds } });

export const removeAssignee = (token, id, userId) =>
  apiRequest(`/tasks/${id}/assignees/${userId}`, { method: 'DELETE', token });

export const completeStep = (token, id, stepId, note) =>
  apiRequest(`/tasks/${id}/steps/${stepId}/complete`, { method: 'POST', token, body: { note } });

export const uncompleteStep = (token, id, stepId) =>
  apiRequest(`/tasks/${id}/steps/${stepId}/uncomplete`, { method: 'POST', token });

export const addRecurringCompletion = (token, id, payload = {}) =>
  apiRequest(`/tasks/${id}/recurring/complete`, { method: 'POST', token, body: payload });

export const listMessages = (token, id, params = {}) =>
  apiRequest(`/tasks/${id}/messages${toQueryString(params)}`, { token });

export const sendMessage = (token, id, payload) =>
  apiRequest(`/tasks/${id}/messages`, { method: 'POST', token, body: payload });

export const deleteMessage = (token, id, messageId) =>
  apiRequest(`/tasks/${id}/messages/${messageId}`, { method: 'DELETE', token });

export const getMyTaskDashboard = (token) =>
  apiRequest('/tasks/dashboard/my', { token });

export const getTeamTaskDashboard = (token) =>
  apiRequest('/tasks/dashboard/team', { token });

export const getTaskReport = (token, params = {}) =>
  apiRequest(`/tasks/reports/progress${toQueryString(params)}`, { token });

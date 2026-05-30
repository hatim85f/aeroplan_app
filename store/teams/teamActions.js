import { apiRequest } from "../apiClient";

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    )
    .map(
      ([key, value]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(value)}`,
    )
    .join("&");

  return query ? `?${query}` : "";
};

export const getMyTeams = (token, filters) =>
  apiRequest(`/teams/my-teams${toQueryString(filters)}`, {
    token,
  });

export const getTeam = (token, teamId) =>
  apiRequest(`/teams/${teamId}`, {
    token,
  });

export const getTeamMembers = (token, teamId) =>
  apiRequest(`/teams/${teamId}/members`, {
    token,
  });

export const createTeam = (token, payload) =>
  apiRequest("/teams", {
    method: "POST",
    token,
    body: payload,
  });

export const updateTeam = (token, teamId, payload) =>
  apiRequest(`/teams/${teamId}`, {
    method: "PATCH",
    token,
    body: payload,
  });

export const deleteTeam = (token, teamId) =>
  apiRequest(`/teams/${teamId}`, {
    method: "DELETE",
    token,
  });

export const removeTeamMember = (token, teamId, userId) =>
  apiRequest(`/teams/${teamId}/members/${userId}`, {
    method: "DELETE",
    token,
  });

export const getLines = (token) =>
  apiRequest("/lines", {
    token,
  });

export const getLine = (token, lineId) =>
  apiRequest(`/lines/${lineId}`, {
    token,
  });

export const getLineProducts = (token, lineId) =>
  apiRequest(`/lines/${lineId}/products`, {
    token,
  });

export const assignProductsToLine = (token, lineId, productIds) =>
  apiRequest(`/lines/${lineId}/products`, {
    method: "PATCH",
    token,
    body: { productIds },
  });

export const createLine = (token, payload) =>
  apiRequest("/lines", {
    method: "POST",
    token,
    body: payload,
  });

export const updateLine = (token, lineId, payload) =>
  apiRequest(`/lines/${lineId}`, {
    method: "PATCH",
    token,
    body: payload,
  });

export const deleteLine = (token, lineId) =>
  apiRequest(`/lines/${lineId}`, {
    method: "DELETE",
    token,
  });

export const removeLineMember = (token, lineId, userId) =>
  apiRequest(`/lines/${lineId}/members/${userId}`, {
    method: "DELETE",
    token,
  });

export const getTeamsDashboard = (token) =>
  apiRequest("/teams/dashboard", {
    token,
  });

export const getTeamReports = (token, teamId) =>
  apiRequest(`/teams/${teamId}/reports`, {
    token,
  });

export const getTeamHierarchy = (token, teamId) =>
  apiRequest(`/teams/${teamId}/hierarchy`, {
    token,
  });

export const getTeamPermissions = (token, teamId) =>
  apiRequest(`/teams/${teamId}/permissions`, {
    token,
  });

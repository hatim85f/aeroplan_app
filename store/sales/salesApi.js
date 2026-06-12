import { apiRequest } from '../apiClient';

const toQueryString = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');

  return query ? `?${query}` : '';
};

export const listSalesRecords = (token, params = {}) =>
  apiRequest(`/sales${toQueryString(params)}`, { token });

export const getSalesRecordById = (token, id) =>
  apiRequest(`/sales/${id}`, { token });

export const getSalesOverview = (token, params = {}) =>
  apiRequest(`/sales/overview${toQueryString(params)}`, { token });

export const listSalesChannelItems = (token, params = {}) =>
  apiRequest(`/sales/channel-items${toQueryString(params)}`, { token });

export const listSalesBatches = (token, params = {}) =>
  apiRequest(`/sales/batches${toQueryString(params)}`, { token });

export const getSalesBatchById = (token, id) =>
  apiRequest(`/sales/batches/${id}`, { token });

export const getSalesBatchRecords = (token, batchId, params = {}) =>
  apiRequest(`/sales/batches/${batchId}/records${toQueryString(params)}`, { token });

export const deleteSalesBatch = (token, id) =>
  apiRequest(`/sales/batches/${id}`, { method: 'DELETE', token });

export const listSalesMappings = (token, params = {}) =>
  apiRequest(`/sales/mappings${toQueryString(params)}`, { token });

export const uploadSalesRows = (token, payload = {}) =>
  apiRequest('/sales/upload', { method: 'POST', token, body: payload });

export const matchSalesOrders = (token, payload = {}) =>
  apiRequest('/sales/match-orders', { method: 'POST', token, body: payload });

export const matchSalesTargets = (token, payload = {}) =>
  apiRequest('/sales/match-targets', { method: 'POST', token, body: payload });

export const getMatchJob = (token, type) =>
  apiRequest(`/sales/match-jobs/${type}`, { token });

export const createManualSale = (token, payload) =>
  apiRequest('/sales/manual', { method: 'POST', token, body: payload });

export const deleteSalesRecord = (token, id) =>
  apiRequest(`/sales/${id}`, { method: 'DELETE', token });

export const updateSalesRecordStatus = (token, id, payload) =>
  apiRequest(`/sales/${id}/status`, { method: 'PATCH', token, body: payload });

export const recalculateSharedSales = (token, payload = {}) =>
  apiRequest('/sales/recalculate-shared-sales', { method: 'POST', token, body: payload });

export const cleanupDuplicates = (token, payload = {}) =>
  apiRequest('/sales/cleanup-duplicates', { method: 'POST', token, body: payload });

export const cleanupSalesDuplicates = cleanupDuplicates;

export const applySharedSales = (token, payload = {}) =>
  apiRequest('/sales/apply-shared-sales', { method: 'POST', token, body: payload });

export const deleteSalesMonth = (token, payload = {}) =>
  apiRequest('/sales/delete-month', { method: 'POST', token, body: payload });

export const listAreas = (token, params = {}) =>
  apiRequest(`/areas${toQueryString(params)}`, { token });

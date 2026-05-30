import { getAccountArea, getAccountId, getAccountName, getAccountTerritory } from '../accounts/accountUtils';
import {
  getProductId,
  getProductName,
  getProductNickname,
} from '../products/productUtils';

const first = (...values) =>
  values.find((value) => value !== undefined && value !== null && value !== '') ?? '';

export const asRawFocOverrideList = (result) => {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.overrides)) return result.overrides;
  if (Array.isArray(result?.data?.overrides)) return result.data.overrides;
  if (Array.isArray(result?.data?.items)) return result.data.items;
  if (Array.isArray(result?.items)) return result.items;
  return [];
};

export const getFocOverrideFromResult = (result) =>
  result?.data?.override ||
  result?.data?.focOverride ||
  result?.override ||
  result?.focOverride ||
  result?.data ||
  result ||
  {};

const getId = (value = {}) => {
  if (typeof value === 'string') return value;
  const safeValue = value || {};
  return safeValue._id || safeValue.id || safeValue.accountId || safeValue.productId || '';
};

export const getFocOverrideId = (override = {}) =>
  override._id || override.id || override.overrideId || override.entryId || '';

export const getFocAccount = (override = {}) =>
  override.accountId || override.account || override.customer || {};

export const getFocProduct = (override = {}) =>
  override.productId || override.product || {};

export const getFocAccountId = (override = {}) =>
  getAccountId(getFocAccount(override)) || override.accountId || '';

export const getFocProductId = (override = {}) =>
  getProductId(getFocProduct(override)) || override.productId || '';

export const getFocAccountName = (override = {}) => {
  const account = getFocAccount(override);
  return typeof account === 'object' && account
    ? getAccountName(account)
    : override.accountName || 'Unnamed Account';
};

export const getFocAccountMeta = (override = {}) => {
  const account = getFocAccount(override);
  if (!account || typeof account !== 'object') return '';
  return [getAccountArea(account), getAccountTerritory(account)].filter(Boolean).join(' - ');
};

export const getFocProductName = (override = {}) => {
  const product = getFocProduct(override);
  return typeof product === 'object' && product
    ? getProductName(product)
    : override.productName || 'Unnamed Product';
};

export const getFocProductNickname = (override = {}) => {
  const product = getFocProduct(override);
  return typeof product === 'object' && product ? getProductNickname(product) : '';
};

export const getFocPercentage = (override = {}) =>
  first(override.overridePercentage, override.percentage, 0);

export const getFocStartDate = (override = {}) =>
  first(override.startDate, override.validFrom, override.fromDate);

export const getFocEndDate = (override = {}) =>
  first(override.endDate, override.validTo, override.toDate);

export const getFocNotes = (override = {}) => override.notes || override.focNotes || '';

export const getFocRows = (document = {}) =>
  Array.isArray(document?.overrides) ? document.overrides : [];

export const getFocStatus = (override = {}) => {
  if (override.isActive === false) return 'inactive';
  const status = String(override.status || '').trim().toLowerCase();
  return status || 'active';
};

export const isFocOverrideActive = (override = {}, now = new Date()) => {
  if (getFocStatus(override) !== 'active') return false;
  const startDate = getFocStartDate(override) ? new Date(getFocStartDate(override)) : null;
  const endDate = getFocEndDate(override) ? new Date(getFocEndDate(override)) : null;

  if (startDate && !Number.isNaN(startDate.getTime()) && startDate > now) return false;
  if (endDate && !Number.isNaN(endDate.getTime()) && endDate < now) return false;
  return true;
};

export const formatFocDate = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const formatFocDatePayload = (date) => {
  const nextDate = new Date(date);
  nextDate.setHours(0, 0, 0, 0);
  return nextDate.toISOString().split('T')[0];
};

export const parseFocDateValue = (value) => {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? new Date() : date;
};

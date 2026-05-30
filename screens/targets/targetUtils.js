export const months = [
  { month: 1, monthName: 'Jan' },
  { month: 2, monthName: 'Feb' },
  { month: 3, monthName: 'Mar' },
  { month: 4, monthName: 'Apr' },
  { month: 5, monthName: 'May' },
  { month: 6, monthName: 'Jun' },
  { month: 7, monthName: 'Jul' },
  { month: 8, monthName: 'Aug' },
  { month: 9, monthName: 'Sep' },
  { month: 10, monthName: 'Oct' },
  { month: 11, monthName: 'Nov' },
  { month: 12, monthName: 'Dec' },
];

export const basisLabels = {
  cifUsd: 'CIF USD',
  wholesaleAed: 'Wholesale AED',
  retailAed: 'Retail AED',
};

export const asList = (result, keys = []) => {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  for (const key of keys) {
    if (Array.isArray(result?.[key])) return result[key];
    if (Array.isArray(result?.data?.[key])) return result.data[key];
  }
  return [];
};

export const getAssignmentList = (result) =>
  asList(result, ['assignments', 'targetAssignments', 'targets']);

export const getPhasingList = (result) =>
  asList(result, ['phasings', 'phasing', 'targetPhasing']);

export const getAssignment = (result) =>
  result?.data?.assignment || result?.data?.targetAssignment || result?.assignment || result?.targetAssignment || result?.data || result || {};

export const getPhasing = (result) =>
  result?.data?.phasing || result?.data?.targetPhasing || result?.phasing || result?.targetPhasing || result?.data || result || {};

export const getId = (item = {}) => item._id || item.id || item.assignmentId || item.phasingId || '';

export const getRepName = (target = {}) =>
  target.userName || target.medicalRepName || target.user?.fullName || target.user?.name || target.medicalRep?.fullName || 'Medical Rep';

export const getRepId = (target = {}) =>
  target.userId || target.user?._id || target.user?.id || target.medicalRepId || target.medicalRep?._id || '';

export const getProductName = (target = {}) =>
  target.productName || target.product?.productName || target.product?.name || 'Product';

export const getProductNickname = (target = {}) =>
  target.productNickname || target.product?.productNickname || target.product?.nickname || '-';

export const getProductId = (target = {}) =>
  target.productId || target.product?._id || target.product?.id || '';

export const getChannelName = (target = {}) =>
  target.channelName || target.salesChannelName || target.channel?.channelName || target.salesChannel?.channelName || 'Sales Channel';

export const getChannelId = (target = {}) =>
  target.channelId || target.channel?._id || target.channel?.id || target.salesChannel?._id || '';

export const getLineName = (target = {}) =>
  target.lineName || target.product?.lineName || target.line?.lineName || '-';

export const getCurrency = (target = {}) => target.currency || target.targetCurrency || 'USD';

export const getTargetValueBasis = (target = {}) => target.targetValueBasis || 'cifUsd';

export const getTotalUnits = (target = {}) => Number(target.totalTargetUnits ?? target.periodTargetUnits ?? 0);

export const getTotalValue = (target = {}) => Number(target.totalTargetValue ?? target.periodTargetValue ?? 0);

export const formatNumber = (value) =>
  Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

export const formatMoney = (value, currency = 'USD') =>
  `${formatNumber(value)} ${currency}`;

export const formatDate = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

export const datePayload = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const parseDate = (value) => {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? new Date() : date;
};

export const getStatus = (item = {}) => item.status || (item.isActive === false ? 'inactive' : 'active');

export const statusColor = (status = '') => {
  const normalized = status.toLowerCase();
  if (normalized === 'active') return { bg: '#dff8ec', fg: '#087a45' };
  if (normalized === 'upcoming') return { bg: '#e5f0ff', fg: '#1d4ed8' };
  if (normalized === 'expired') return { bg: '#fff1db', fg: '#b45309' };
  return { bg: '#f0f2f7', fg: '#6b7280' };
};

export const buildEqualMonths = () => {
  const base = 8.33;
  const rows = months.map((item) => ({ ...item, percentage: base }));
  rows[11].percentage = Number((100 - base * 11).toFixed(2));
  return rows;
};

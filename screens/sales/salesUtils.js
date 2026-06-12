export const currentSalesPeriod = () => {
  const now = new Date();
  const latestCompletedMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return {
    month: latestCompletedMonth.getMonth() + 1,
    year: latestCompletedMonth.getFullYear(),
  };
};

export const monthOptions = [
  { label: 'January', shortLabel: 'Jan', value: '1' },
  { label: 'February', shortLabel: 'Feb', value: '2' },
  { label: 'March', shortLabel: 'Mar', value: '3' },
  { label: 'April', shortLabel: 'Apr', value: '4' },
  { label: 'May', shortLabel: 'May', value: '5' },
  { label: 'June', shortLabel: 'Jun', value: '6' },
  { label: 'July', shortLabel: 'Jul', value: '7' },
  { label: 'August', shortLabel: 'Aug', value: '8' },
  { label: 'September', shortLabel: 'Sep', value: '9' },
  { label: 'October', shortLabel: 'Oct', value: '10' },
  { label: 'November', shortLabel: 'Nov', value: '11' },
  { label: 'December', shortLabel: 'Dec', value: '12' },
];

export const yearOptions = (currentYear = new Date().getFullYear()) =>
  Array.from({ length: 5 }, (_, index) => {
    const year = currentYear - index;
    return { label: String(year), value: String(year) };
  });

export const unwrapData = (result) => result?.data || result?.result || result || {};

export const getList = (result, keys = []) => {
  const data = unwrapData(result);
  const candidates = [
    result?.records,
    result?.sales,
    result?.batches,
    result?.uploadBatches,
    result?.uploadedBatches,
    result?.salesBatches,
    result?.upload_batches,
    result?.items,
    data?.records,
    data?.sales,
    data?.batches,
    data?.uploadBatches,
    data?.uploadedBatches,
    data?.salesBatches,
    data?.upload_batches,
    data?.items,
    data?.docs,
    data?.results,
    result?.results,
    data,
  ];

  keys.forEach((key) => {
    candidates.unshift(result?.[key], data?.[key]);
  });

  return candidates.find(Array.isArray) || [];
};

export const getPagination = (result, fallback = {}) =>
  (() => {
    const pagination = result?.pagination || result?.data?.pagination || result?.meta?.pagination || result?.data?.meta?.pagination;
    if (pagination) {
      return {
        page: pagination.page || pagination.currentPage || fallback.page || 1,
        pages: pagination.pages || pagination.totalPages || pagination.pageCount || fallback.pages || 1,
        total: pagination.total || pagination.totalRecords || pagination.count || fallback.total || 0,
      };
    }
    return {
      page: result?.page || result?.data?.page || fallback.page || 1,
      pages: result?.pages || result?.totalPages || result?.data?.pages || result?.data?.totalPages || fallback.pages || 1,
      total: result?.total || result?.totalRecords || result?.count || result?.data?.total || result?.data?.totalRecords || fallback.total || getList(result).length,
    };
  })();

export const getResultTotal = (result) => {
  const data = unwrapData(result);
  const pagination = result?.pagination || data?.pagination || {};
  const total = compact(
    result?.total,
    result?.count,
    result?.totalRecords,
    data?.total,
    data?.count,
    data?.totalRecords,
    pagination.total,
    0,
  );

  const number = Number(total);
  return Number.isFinite(number) ? number : 0;
};

export const isEmptySalesResult = (result, keys = []) =>
  getResultTotal(result) === 0 && getList(result, keys).length === 0;

export const isEmptySalesError = (error) =>
  /no\s+(sales|records|data|batches)|not\s+found|empty|0\s+total/i.test(String(error?.message || ''));

export const getId = (item = {}) => item._id || item.id || item.salesId || item.batchId;

export const compact = (...values) =>
  values.find((value) => value !== undefined && value !== null && value !== '') || '';

export const formatNumber = (value) => {
  const number = Number(value || 0);
  return Number.isFinite(number) ? number.toLocaleString() : '0';
};

export const money = (value, currency = 'USD') => {
  const number = Number(value || 0);
  const prefix = String(currency || 'USD').toUpperCase() === 'AED' ? 'AED ' : '$';
  return `${prefix}${Number.isFinite(number) ? number.toLocaleString(undefined, { maximumFractionDigits: 2 }) : '0'}`;
};

export const formatDate = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatDateTime = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString(undefined, { day: 'numeric', hour: 'numeric', minute: '2-digit', month: 'short', year: 'numeric' });
};

export const monthLabel = (month, year) => {
  const monthNumber = Number(month);
  if (!monthNumber || !year) return compact(year, month, '-');
  return new Date(Number(year), monthNumber - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
};

export const getRecord = (result) => {
  const data = unwrapData(result);
  return data.record || data.sale || data.salesRecord || data || {};
};

export const getBatch = (result) => {
  const data = unwrapData(result);
  return data.batch || data.uploadBatch || data || {};
};

export const getOverview = (result) => unwrapData(result)?.overview || unwrapData(result);

export const getAccountName = (item = {}) =>
  compact(item.accountName, item.account?.name, item.account?.accountName, item.shipToAccountName, item.shipToAccount?.name, 'Unknown account');

export const getShipToAccountName = (item = {}) =>
  compact(item.shipToAccountName, item.shipToAccount?.name, item.shipToAccount?.accountName, getAccountName(item));

export const getProductName = (item = {}) =>
  compact(item.productName, item.product?.name, item.product?.productName, item.productSnapshot?.productName, 'Unknown product');

export const getProductNickname = (item = {}) =>
  compact(item.productNickname, item.product?.nickname, item.product?.productNickname, item.productSnapshot?.productNickname);

export const getChannelName = (item = {}) =>
  compact(item.channelName, item.salesChannelName, item.channel?.name, item.channel?.channelName, item.salesChannel?.channelName, 'Unknown channel');

export const getQuantity = (item = {}) => compact(item.quantity, item.qty, item.totalQuantity, 0);

export const getFocQuantity = (item = {}) => compact(item.freeQuantity, item.focQuantity, item.totalFocQuantity, item.focQty, 0);

export const getTotalWithFoc = (item = {}) => Number(getQuantity(item) || 0) + Number(getFocQuantity(item) || 0);

export const getCifUsd = (item = {}) => compact(item.calculatedCifUsd, item.calculatedCIFUSD, item.cifUsd, item.totalCifUsd, item.calculatedCifValue, 0);

export const getWholesaleAed = (item = {}) => compact(item.calculatedWholesaleAed, item.wholesaleAed, item.totalWholesaleAed, 0);

export const getRetailAed = (item = {}) => compact(item.calculatedRetailAed, item.retailAed, item.totalRetailAed, 0);

export const getUploadedValue = (item = {}) => compact(item.uploadedSalesValue, item.salesValue, item.uploadedValue, item.value, 0);

export const getStatus = (item = {}) => compact(item.status, item.reviewStatus, 'active');

export const getMatchStatus = (item = {}) => compact(item.matchStatus, item.orderMatchStatus, item.matchedOrder ? 'matched' : 'unmatched');

export const getInvoiceNumber = (item = {}) => compact(item.invoiceNumber, item.invoiceNo, item.invoice, item.documentNumber, 'Invoice');

export const toFilterOptions = (items = [], { getLabel, getValue }) =>
  items
    .map((item) => ({
      label: getLabel(item),
      value: getValue(item),
    }))
    .filter((option) => option.label && option.value)
    .sort((left, right) => left.label.localeCompare(right.label, undefined, { sensitivity: 'base' }));

export const normalizeBreakdown = (source, limit = 5) => {
  const list = Array.isArray(source)
    ? source
    : Object.entries(source || {}).map(([name, value]) => (
        value && typeof value === 'object' ? { name, ...value } : { name, value }
      ));
  const mapped = list.slice(0, limit).map((item, index) => {
    const value = Number(compact(
      item.value,
      item.amount,
      item.total,
      item.totalValue,
      item.salesValue,
      item.totalSalesValue,
      item.totalValueAed,
      item.valueAed,
      item.calculatedWholesaleAed,
      item.calculatedRetailAed,
      item.calculatedCifUsd,
      item.totalCalculatedCifUsd,
      item.totalCifUsd,
      item.cifUsd,
      item.cif,
      item.totalQuantity,
      item.quantity,
      item.qty,
      item.units,
      0,
    ));
    return {
      id: getId(item) || item.name || item.label || `${index}`,
      label: compact(item.name, item.label, item.productName, item.itemName, item.accountName, item.channelName, item.shipToAccountName, 'Other'),
      percent: Number(compact(item.percent, item.percentage, item.share, 0)),
      raw: item,
      value: Number.isFinite(value) ? value : 0,
    };
  });
  const total = mapped.reduce((sum, item) => sum + Math.abs(Number(item.value || 0)), 0);
  return mapped.map((item) => ({
    ...item,
    percent: item.percent || (total ? (Math.abs(Number(item.value || 0)) / total) * 100 : 0),
  }));
};

export const stringifyRaw = (value) => {
  try {
    return JSON.stringify(value || {}, null, 2);
  } catch {
    return '{}';
  }
};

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

export const getMonthName = (month) =>
  months.find((item) => item.month === Number(month))?.monthName || '';

export const yearChoices = (currentYear = new Date().getFullYear()) =>
  [currentYear - 1, currentYear, currentYear + 1];

const toNumber = (value) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
};

export const getId = (item) => item?._id || item?.id || '';

export const formatNumber = (value) =>
  Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

export const formatMoney = (value, currency = 'USD') => `${formatNumber(value)} ${currency}`;

export const getForecastFromResult = (result) =>
  result?.data?.forecast || result?.forecast || result?.data || result || null;

export const getForecastItems = (forecast = {}) => {
  if (Array.isArray(forecast?.items)) return forecast.items;
  if (Array.isArray(forecast?.itemsSummary)) return forecast.itemsSummary;
  if (Array.isArray(forecast?.products)) return forecast.products;
  return [];
};

export const getItemProductId = (item) => {
  const product = item?.productId || item?.product;
  if (product && typeof product === 'object') {
    return product._id || product.id || product.productId || '';
  }
  return product || '';
};

export const getItemProductName = (item) =>
  item?.productName || item?.product?.productName || item?.product?.name || 'Product';

export const getItemProductNickname = (item) =>
  item?.productNickname || item?.product?.productNickname || item?.product?.nickname || '';

export const getCurrency = (entity = {}) =>
  entity.currency ||
  entity.targetCurrency ||
  entity.channels?.[0]?.targetCurrency ||
  entity.items?.[0]?.channels?.[0]?.targetCurrency ||
  'USD';

export const getTargetUnits = (entity = {}) =>
  toNumber(entity.targetUnits ?? entity.totalItemTargetUnits ?? entity.monthTargetUnits ?? entity.target?.units);

export const getTargetValue = (entity = {}) =>
  toNumber(entity.targetValue ?? entity.totalItemTargetValue ?? entity.monthTargetValue ?? entity.target?.value);

export const getForecastUnits = (entity = {}) =>
  toNumber(entity.forecastUnits ?? entity.totalItemForecastUnits ?? entity.forecastedUnits ?? entity.forecast?.units);

export const getForecastValue = (entity = {}) =>
  toNumber(entity.forecastValue ?? entity.totalItemForecastValue ?? entity.forecastedValue ?? entity.forecast?.value);

export const getDeficitUnits = (entity = {}) => {
  if (entity.deficitUnits !== undefined) return toNumber(entity.deficitUnits);
  if (entity.itemDeficitUnits !== undefined) return toNumber(entity.itemDeficitUnits);
  return Math.max(getTargetUnits(entity) - getForecastUnits(entity), 0);
};

export const getDeficitValue = (entity = {}) => {
  if (entity.deficitValue !== undefined) return toNumber(entity.deficitValue);
  if (entity.itemDeficitValue !== undefined) return toNumber(entity.itemDeficitValue);
  return Math.max(getTargetValue(entity) - getForecastValue(entity), 0);
};

export const getCoverage = (entity = {}) => {
  if (entity.coverage !== undefined) return toNumber(entity.coverage);
  if (entity.coveragePercent !== undefined) return toNumber(entity.coveragePercent);
  if (entity.coveragePercentage !== undefined) return toNumber(entity.coveragePercentage);
  if (entity.itemCoveragePercentage !== undefined) return toNumber(entity.itemCoveragePercentage);
  const targetValue = getTargetValue(entity);
  if (targetValue > 0) return (getForecastValue(entity) / targetValue) * 100;
  const targetUnits = getTargetUnits(entity);
  if (targetUnits > 0) return (getForecastUnits(entity) / targetUnits) * 100;
  return 0;
};

export const getItemChannels = (item = {}) => {
  if (Array.isArray(item?.channels)) return item.channels;
  if (Array.isArray(item?.salesChannels)) return item.salesChannels;
  return [];
};

export const getChannelName = (channel = {}) =>
  channel.channelName ||
  channel.salesChannelName ||
  channel.channel?.channelName ||
  channel.salesChannel?.channelName ||
  channel.name ||
  'Channel';

export const getChannelId = (channel = {}) => {
  const value = channel.channelId || channel.channel || channel.salesChannel;
  if (value && typeof value === 'object') {
    return value._id || value.id || value.channelId || '';
  }
  return value || getId(channel);
};

export const getChannelAccountForecasts = (channel = {}) => {
  if (Array.isArray(channel?.accountForecasts)) return channel.accountForecasts;
  if (Array.isArray(channel?.accounts)) return channel.accounts;
  return [];
};

export const getAccountForecastName = (row = {}) =>
  row.accountName || row.account?.accountName || row.account?.name || 'Account';

export const getAccountForecastStatus = (row = {}) => row.status || 'planned';

export const getAccountForecastQuantity = (row = {}) =>
  toNumber(row.forecastQuantity ?? row.quantity);

export const getAccountForecastValue = (row = {}) =>
  toNumber(row.forecastValue ?? row.value);

export const getAccountList = (result) => {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.accounts)) return result.accounts;
  if (Array.isArray(result?.data?.accounts)) return result.data.accounts;
  return [];
};

export const getAccountName = (account = {}) =>
  account.accountName || account.name || account.englishName || 'Account';

export const getPortfolioSummary = (forecast, items = []) => {
  const source =
    forecast?.summaryCards ||
    forecast?.summary ||
    forecast?.totals ||
    (forecast?.totalMonthlyTargetValue !== undefined
      ? {
          targetValue: forecast.totalMonthlyTargetValue,
          forecastValue: forecast.totalForecastValue,
          deficitValue: forecast.totalDeficitValue,
          coveragePercentage: forecast.totalCoveragePercentage,
        }
      : null) ||
    (forecast?.monthlyTargetValue !== undefined
      ? {
          targetValue: forecast.monthlyTargetValue,
          forecastValue: forecast.forecastValue,
          deficitValue: forecast.deficitValue,
          coveragePercentage: forecast.coveragePercentage,
        }
      : null);
  if (source) {
    const summary = {
      targetValue: toNumber(source.targetValue ?? source.monthlyTargetValue),
      forecastValue: toNumber(source.forecastValue ?? source.forecastedValue),
    };
    summary.deficitValue =
      source.deficitValue !== undefined
        ? toNumber(source.deficitValue)
        : Math.max(summary.targetValue - summary.forecastValue, 0);
    summary.coverage =
      source.coverage !== undefined || source.coveragePercent !== undefined || source.coveragePercentage !== undefined
        ? toNumber(source.coverage ?? source.coveragePercent ?? source.coveragePercentage)
        : summary.targetValue > 0
          ? (summary.forecastValue / summary.targetValue) * 100
          : 0;
    return summary;
  }

  const totals = items.reduce(
    (acc, item) => {
      acc.targetValue += getTargetValue(item);
      acc.forecastValue += getForecastValue(item);
      return acc;
    },
    { targetValue: 0, forecastValue: 0 },
  );

  return {
    ...totals,
    deficitValue: Math.max(totals.targetValue - totals.forecastValue, 0),
    coverage: totals.targetValue > 0 ? (totals.forecastValue / totals.targetValue) * 100 : 0,
  };
};

export const getTeamForecastList = (result) => {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.forecasts)) return result.forecasts;
  if (Array.isArray(result?.data?.forecasts)) return result.data.forecasts;
  if (Array.isArray(result?.data)) return result.data;
  return [];
};

const toAnalysisList = (map) =>
  Array.from(map.values())
    .map((entry) => ({
      ...entry,
      coverage: entry.targetValue > 0 ? (entry.forecastValue / entry.targetValue) * 100 : 0,
    }))
    .sort((left, right) => right.targetValue - left.targetValue);

export const summarizeByChannel = (items = []) => {
  const map = new Map();
  items.forEach((item) => {
    getItemChannels(item).forEach((channel) => {
      const name = getChannelName(channel);
      const entry = map.get(name) || { name, targetValue: 0, forecastValue: 0 };
      entry.targetValue += getTargetValue(channel);
      entry.forecastValue += getForecastValue(channel);
      map.set(name, entry);
    });
  });
  return toAnalysisList(map);
};

export const summarizeByProduct = (items = []) => {
  const map = new Map();
  items.forEach((item) => {
    const name = getItemProductNickname(item) || getItemProductName(item);
    const entry = map.get(name) || { name, targetValue: 0, forecastValue: 0 };
    entry.targetValue += getTargetValue(item);
    entry.forecastValue += getForecastValue(item);
    map.set(name, entry);
  });
  return toAnalysisList(map);
};

export const getChannelNamesFromItems = (items = []) =>
  Array.from(
    new Set(
      items
        .flatMap((item) => getItemChannels(item).map((channel) => getChannelName(channel)))
        .filter(Boolean),
    ),
  ).sort((left, right) => left.localeCompare(right, undefined, { sensitivity: 'base' }));

export const filterItemsByChannels = (items = [], channelNames = []) => {
  if (!channelNames.length) return items;
  const wanted = new Set(channelNames.map((name) => String(name).toLowerCase()));

  return items
    .map((item) => {
      const channels = getItemChannels(item).filter((channel) =>
        wanted.has(String(getChannelName(channel)).toLowerCase()),
      );
      if (!channels.length) return null;

      const targetUnits = channels.reduce((sum, channel) => sum + getTargetUnits(channel), 0);
      const targetValue = channels.reduce((sum, channel) => sum + getTargetValue(channel), 0);
      const forecastUnits = channels.reduce((sum, channel) => sum + getForecastUnits(channel), 0);
      const forecastValue = channels.reduce((sum, channel) => sum + getForecastValue(channel), 0);

      return {
        ...item,
        channels,
        targetUnits,
        targetValue,
        forecastUnits,
        forecastValue,
        deficitUnits: Math.max(targetUnits - forecastUnits, 0),
        deficitValue: Math.max(targetValue - forecastValue, 0),
        coverage:
          targetValue > 0
            ? (forecastValue / targetValue) * 100
            : targetUnits > 0
              ? (forecastUnits / targetUnits) * 100
              : 0,
      };
    })
    .filter(Boolean);
};

export const getTeamForecastId = (entry = {}) => entry.forecastId || getId(entry);

export const getForecastUserName = (forecast = {}) => {
  if (typeof forecast.userName === 'string' && forecast.userName) return forecast.userName;
  const user = forecast.user || forecast.userId || forecast.rep || forecast.medicalRep || {};
  if (user && typeof user === 'object') {
    return (
      user.name ||
      [user.firstName, user.lastName].filter(Boolean).join(' ') ||
      user.userName ||
      user.email ||
      'Representative'
    );
  }
  return 'Representative';
};

export const getForecastStatus = (forecast = {}) =>
  forecast.forecastStatus || forecast.status || 'draft';

export const forecastStatusTheme = (status = '') => {
  const normalized = String(status).toLowerCase();
  if (normalized === 'reviewed' || normalized === 'approved' || normalized === 'accepted') return { bg: '#dff8ec', fg: '#087a45' };
  if (normalized === 'closed' || normalized === 'rejected') return { bg: '#fee2e2', fg: '#b91c1c' };
  if (normalized === 'submitted' || normalized === 'pending') return { bg: '#fff4d6', fg: '#a16207' };
  return { bg: '#f0f2f7', fg: '#6b7280' };
};

export const MATCH_STATUS_THEMES = {
  matched: { bg: '#dff8ec', fg: '#087a45', label: 'Matched' },
  over: { bg: '#e8f1ff', fg: '#1d4ed8', label: 'Over Forecast' },
  under: { bg: '#fff4d6', fg: '#a16207', label: 'Under Forecast' },
  missed: { bg: '#fee2e2', fg: '#b91c1c', label: 'No Sales' },
};

export const matchStatusTheme = (status = '') =>
  MATCH_STATUS_THEMES[String(status).toLowerCase()] || { bg: '#f0f2f7', fg: '#6b7280', label: String(status) };

export const coverageColor = (coverage) => {
  if (coverage >= 100) return '#20a66a';
  if (coverage >= 70) return '#f6a900';
  return '#ef4444';
};

export const channelTheme = (channelName = '') => {
  const normalized = String(channelName).trim().toLowerCase();
  if (normalized.includes('direct')) return { bg: '#f0fbf6', fg: '#20a66a', icon: 'person-outline' };
  if (normalized.includes('institution')) return { bg: '#f7f2ff', fg: '#7c3aed', icon: 'business-outline' };
  if (normalized.includes('upp')) return { bg: '#f2f7ff', fg: '#0f6fff', icon: 'cart-outline' };
  return { bg: '#f8fafc', fg: '#07122f', icon: 'layers-outline' };
};

import {
  buildEqualMonths,
  formatMoney,
  getChannelName,
  getCurrency,
  getId,
  getProductId,
  getProductName,
  getProductNickname,
  getStatus,
  getTotalUnits,
  getTotalValue,
  months,
} from './targetUtils';

export const buildItemGroups = (items = [], selectedChannels = []) => {
  const groups = new Map();
  const selectedSet = new Set(selectedChannels);

  items.filter(Boolean).forEach((item) => {
    const channelName = getChannelName(item);
    if (selectedSet.size && !selectedSet.has(channelName)) return;

    const productName = getProductName(item);
    const key = getItemGroupKey(item);
    const current = groups.get(key) || {
      id: key,
      productName,
      productNickname: getProductNickname(item),
      channels: new Map(),
      totalUnits: 0,
      valuesByCurrency: {},
    };
    const currency = getCurrency(item);
    const units = getTotalUnits(item);
    const value = getTotalValue(item);
    const existingChannel = current.channels.get(channelName) || {
      channelName,
      currency,
      targets: [],
      units: 0,
      value: 0,
    };

    existingChannel.targets.push(item);
    existingChannel.units += units;
    existingChannel.value += value;
    current.channels.set(channelName, existingChannel);
    current.totalUnits += units;
    current.valuesByCurrency[currency] = (current.valuesByCurrency[currency] || 0) + value;
    groups.set(key, current);
  });

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      channelRows: Array.from(group.channels.values()).sort((left, right) =>
        left.channelName.localeCompare(right.channelName, undefined, { sensitivity: 'base' }),
      ),
    }))
    .sort((left, right) => left.productName.localeCompare(right.productName, undefined, { sensitivity: 'base' }));
};

export const summarizeGroups = (groups = []) =>
  groups.reduce(
    (summary, group) => {
      summary.items += 1;
      summary.channels += group.channelRows.length;
      summary.units += group.totalUnits;
      Object.entries(group.valuesByCurrency || {}).forEach(([currency, value]) => {
        summary.valuesByCurrency[currency] = (summary.valuesByCurrency[currency] || 0) + value;
      });
      return summary;
    },
    { channels: 0, items: 0, units: 0, valuesByCurrency: {} },
  );

export const getDefaultPhasing = (phasings = []) =>
  phasings.find((item) => item.isDefault) || phasings[0] || { months: buildEqualMonths() };

export const getPhasingMonth = (phasings = [], phasingId = '', monthNumber = new Date().getMonth() + 1) => {
  const selected = phasings.find((item) => getId(item) === phasingId) || getDefaultPhasing(phasings);
  const sourceMonths = Array.isArray(selected.months) && selected.months.length ? selected.months : buildEqualMonths();
  const fallbackMonth = months.find((item) => item.month === monthNumber) || months[0];
  const selectedMonth = sourceMonths.find((item) => Number(item.month) === monthNumber) || fallbackMonth;

  return {
    month: Number(selectedMonth.month || monthNumber),
    monthName: selectedMonth.monthName || fallbackMonth.monthName,
    percentage: Number(selectedMonth.percentage || 0),
    phasingId: getId(selected),
    phasingName: selected.name || selected.year || 'Default phasing',
  };
};

export const applyMonthToGroups = (groups = [], monthConfig = {}) => {
  const ratio = Number(monthConfig.percentage || 0) / 100;

  return groups.map((group) => {
    const channelRows = group.channelRows.map((row) => ({
      ...row,
      monthUnits: row.units * ratio,
      monthValue: row.value * ratio,
    }));

    return {
      ...group,
      channelRows,
      monthUnits: group.totalUnits * ratio,
      monthValuesByCurrency: Object.fromEntries(
        Object.entries(group.valuesByCurrency || {}).map(([currency, value]) => [currency, value * ratio]),
      ),
    };
  });
};

export const formatGroupedMoney = (valuesByCurrency = {}) => {
  const entries = Object.entries(valuesByCurrency);
  if (!entries.length) return formatMoney(0);
  return entries.map(([currency, value]) => formatMoney(value, currency)).join('\n');
};

export const getUnitPrice = (units, value) => {
  const numericUnits = Number(units || 0);
  const numericValue = Number(value || 0);
  return numericUnits > 0 ? numericValue / numericUnits : 0;
};

export const splitTargetsByStatus = (targets = []) => ({
  active: targets.filter((item) => getStatus(item) === 'active'),
  inactive: targets.filter((item) => getStatus(item) === 'inactive'),
});

function getItemGroupKey(item = {}) {
  const productId = getProductId(item);
  if (productId) return String(productId);
  return getProductName(item).trim().toLowerCase();
}

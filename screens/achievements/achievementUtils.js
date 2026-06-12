export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const formatNumber = (value) =>
  Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

export const formatMoney = (value, currency = 'USD') => {
  const sym = currency === 'AED' ? 'AED ' : '$';
  return `${sym}${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
};

export const formatPct = (value) =>
  `${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}%`;

// <70 Below Target · 70–99 On Track · 100–110 Achieved · >110 Over Achieved
export const achievementTheme = (pct) => {
  const value = Number(pct) || 0;
  if (value > 110) return { bg: '#f3efff', fg: '#7c3aed', bar: '#7c3aed', label: 'Over Achieved' };
  if (value >= 100) return { bg: '#dff8ec', fg: '#087a45', bar: '#18c287', label: 'Achieved' };
  if (value >= 70) return { bg: '#e8f1ff', fg: '#1d4ed8', bar: '#1d4ed8', label: 'On Track' };
  if (value > 0) return { bg: '#fee2e2', fg: '#b91c1c', bar: '#ef4444', label: 'Below Target' };
  return { bg: '#f0f2f7', fg: '#6b7280', bar: '#cbd5e1', label: 'No Sales' };
};

export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const isoDate = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const weekStartOf = (value) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  const day = date.getDay();
  const diff = (day + 6) % 7;
  date.setDate(date.getDate() - diff);
  return date;
};

export const addDays = (date, n) => {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
};

export const weekDays = (weekStart) =>
  Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekStart, i);
    return { date: d, iso: isoDate(d), dayName: DAY_NAMES[i], dayNum: d.getDate() };
  });

export const fmtDisplayDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value).slice(0, 10) : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
};

export const fmtMoney = (value) => `$${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
export const fmtNum = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

export const planStatusTheme = (status) => {
  if (status === 'submitted') return { bg: '#dff8ec', fg: '#087a45', label: 'Submitted' };
  if (status === 'cancelled') return { bg: '#fee2e2', fg: '#b91c1c', label: 'Cancelled' };
  return { bg: '#e8f1ff', fg: '#1d4ed8', label: 'Draft' };
};

export const isManagerRole = (role) =>
  ['admin', 'manager', 'senior_manager'].includes(String(role || '').toLowerCase());

export const priorityStyle = (p) => {
  switch (p) {
    case 'low': return { bg: '#f1f5f9', text: '#64748b', label: 'Low' };
    case 'high': return { bg: '#fffbeb', text: '#b45309', label: 'High' };
    case 'urgent': return { bg: '#fef2f2', text: '#dc2626', label: 'Urgent' };
    default: return { bg: '#eff6ff', text: '#1d4ed8', label: 'Medium' };
  }
};

export const statusStyle = (s) => {
  switch (s) {
    case 'completed': return { bg: '#dcfce7', text: '#15803d', label: 'Completed' };
    case 'cancelled': return { bg: '#fef2f2', text: '#dc2626', label: 'Cancelled' };
    case 'archived': return { bg: '#f1f5f9', text: '#64748b', label: 'Archived' };
    default: return { bg: '#eff6ff', text: '#1d4ed8', label: 'Active' };
  }
};

export const typeStyle = (t) => (t === 'recurring'
  ? { bg: '#f5f3ff', text: '#7c3aed', label: 'Recurring', icon: 'repeat-outline' }
  : { bg: '#ecfeff', text: '#0e7490', label: 'Checklist', icon: 'checkbox-outline' });

export const occStatusStyle = (s) => {
  if (s === 'completed') return { bg: '#dcfce7', text: '#15803d', label: 'Completed' };
  if (s === 'partially_completed') return { bg: '#fffbeb', text: '#b45309', label: 'Partial' };
  if (s === 'overdue') return { bg: '#fef2f2', text: '#dc2626', label: 'Overdue' };
  return { bg: '#f1f5f9', text: '#64748b', label: 'Pending' };
};

export const fmtDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? String(value).slice(0, 10)
    : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const fmtTime = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
};

export const fmtDateTime = (value) => `${fmtDate(value)} ${fmtTime(value)}`.trim();

export const initials = (name) => String(name || '?')
  .trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

export const dueLabel = (daysRemaining, overdueDays) => {
  if (overdueDays && overdueDays > 0) return `${overdueDays}d overdue`;
  if (daysRemaining == null) return '';
  if (daysRemaining <= 0) return 'Due today';
  return `${daysRemaining}d left`;
};

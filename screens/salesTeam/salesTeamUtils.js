import { getAccountId, getAccountName } from '../accounts/accountUtils';

export const asSalesTeamList = (result) => {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.salesTeam)) return result.salesTeam;
  if (Array.isArray(result?.members)) return result.members;
  if (Array.isArray(result?.data?.salesTeam)) return result.data.salesTeam;
  if (Array.isArray(result?.data?.members)) return result.data.members;
  return [];
};

export const getSalesTeamMemberFromResult = (result) =>
  result?.data?.salesTeamMember ||
  result?.data?.member ||
  result?.salesTeamMember ||
  result?.member ||
  result?.data ||
  result ||
  {};

export const getSalesTeamMemberId = (member = {}) => {
  const safeMember = member || {};
  return safeMember._id || safeMember.id || safeMember.salesTeamId || safeMember.userId || '';
};

export const getSalesTeamMemberName = (member = {}) =>
  member?.fullName || member?.name || member?.displayName || 'Unnamed Salesperson';

export const getSalesTeamPosition = (member = {}) =>
  member?.position || member?.title || 'Sales Team';

export const getSalesTeamPhone = (member = {}) => member?.phone || member?.phoneNumber || '';

export const getSalesTeamEmail = (member = {}) => member?.email || '';

export const getSalesTeamStatus = (member = {}) => {
  if (member?.isActive === false) return 'inactive';
  return String(member?.status || 'active').toLowerCase();
};

export const isSalesTeamActive = (member = {}) => getSalesTeamStatus(member) !== 'inactive';

export const getSalesTeamAccountIds = (member = {}) => {
  const accounts = member?.accountIds || member?.accounts || [];
  return Array.isArray(accounts)
    ? accounts.map((account) => (typeof account === 'string' ? account : getAccountId(account))).filter(Boolean)
    : [];
};

export const getSalesTeamAccounts = (member = {}) => {
  const accounts = member?.accountIds || member?.accounts || [];
  return Array.isArray(accounts) ? accounts : [];
};

export const getSalesTeamAccountLabel = (account = {}) =>
  typeof account === 'string' ? account : getAccountName(account);

export const getManagerId = (member = {}) => {
  const manager = member?.managerId || member?.manager || member?.kam;
  return typeof manager === 'string' ? manager : getSalesTeamMemberId(manager);
};

export const getManagerName = (member = {}, salesTeam = []) => {
  const manager = member?.managerId || member?.manager || member?.kam;
  if (manager && typeof manager === 'object') return getSalesTeamMemberName(manager);
  const managerId = getManagerId(member);
  return salesTeam.find((item) => getSalesTeamMemberId(item) === managerId)
    ? getSalesTeamMemberName(salesTeam.find((item) => getSalesTeamMemberId(item) === managerId))
    : managerId || '-';
};

export const getTeamManagedIds = (member = {}) => {
  const teamManaged = member?.teamManaged || [];
  return Array.isArray(teamManaged)
    ? teamManaged.map((item) => (typeof item === 'string' ? item : getSalesTeamMemberId(item))).filter(Boolean)
    : [];
};

export const emptySalesTeamForm = () => ({
  fullName: '',
  phone: '',
  email: '',
  position: '',
  accountIds: [],
  managerId: '',
  teamManaged: [],
  notes: '',
  status: 'active',
  isActive: true,
});

export const salesTeamMemberToForm = (member = {}) => ({
  ...emptySalesTeamForm(),
  fullName: getSalesTeamMemberName(member) === 'Unnamed Salesperson' ? '' : getSalesTeamMemberName(member),
  phone: getSalesTeamPhone(member),
  email: getSalesTeamEmail(member),
  position: member.position || '',
  accountIds: getSalesTeamAccountIds(member),
  managerId: getManagerId(member),
  teamManaged: getTeamManagedIds(member),
  notes: member.notes || '',
  status: getSalesTeamStatus(member),
  isActive: isSalesTeamActive(member),
});

export const salesTeamFormToPayload = (form) => ({
  fullName: form.fullName.trim(),
  phone: form.phone.trim(),
  email: form.email.trim(),
  position: form.position.trim(),
  accountIds: form.accountIds,
  managerId: form.managerId || '',
  teamManaged: form.teamManaged,
  notes: form.notes.trim(),
  status: form.isActive ? 'active' : 'inactive',
  isActive: form.isActive,
});

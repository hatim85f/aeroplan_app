import { Linking } from 'react-native';
import * as Clipboard from 'expo-clipboard';

export const asOrderList = (result) => {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.orders)) return result.orders;
  if (Array.isArray(result?.data?.orders)) return result.data.orders;
  return [];
};

export const asAccountList = (result) => {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.accounts)) return result.accounts;
  if (Array.isArray(result?.data?.accounts)) return result.data.accounts;
  return [];
};

export const asProductList = (result) => {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.products)) return result.products;
  if (Array.isArray(result?.data?.products)) return result.data.products;
  return [];
};

export const getOrderFromResult = (result) =>
  result?.data?.order || result?.order || result?.data || result || {};

export const getOrderId = (order = {}) => order._id || order.id || order.orderId;

export const getOrderAccountName = (order = {}) =>
  order.accountName || order.account?.accountName || order.account?.name || order.accountSnapshot?.accountName || 'Unnamed Account';

export const getOrderChannelName = (order = {}) =>
  order.channelName || order.channel?.channelName || order.salesChannel?.channelName || order.channelSnapshot?.channelName || 'Sales Channel';

export const getOrderRepName = (order = {}) =>
  order.medicalRepName || order.medicalRep?.fullName || order.medicalRep?.name || order.medicalRepSnapshot?.name || 'Medical Rep';

export const formatDate = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatDateTime = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const money = (value) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue)
    ? numberValue.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : '0.00';
};

export const formatNumber = (value) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue.toLocaleString() : '0';
};

export const numberValue = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const getItems = (order = {}) =>
  Array.isArray(order.items) ? order.items : Array.isArray(order.orderItems) ? order.orderItems : [];

export const getTotal = (order = {}, key) =>
  order[key] ?? order.totals?.[key] ?? order.summary?.[key] ?? 0;

export const getSalesTeamSnapshot = (source = {}) => {
  const embedded = [
    ...(Array.isArray(source.salesTeam) ? source.salesTeam : []),
    ...(Array.isArray(source.assignedSalesTeam) ? source.assignedSalesTeam : []),
    ...(Array.isArray(source.account?.salesTeam) ? source.account.salesTeam : []),
    ...(Array.isArray(source.account?.assignedSalesTeam) ? source.account.assignedSalesTeam : []),
    ...(Array.isArray(source.accountSnapshot?.salesTeam) ? source.accountSnapshot.salesTeam : []),
    ...(Array.isArray(source.accountSnapshot?.assignedSalesTeam) ? source.accountSnapshot.assignedSalesTeam : []),
  ].filter((member) => member && typeof member === 'object');

  if (embedded.length) return embedded;

  const team =
    source.salesTeamSnapshot ||
    source.data?.salesTeam ||
    source.data?.assignedSalesTeam ||
    source.data?.salesTeamSnapshot ||
    [];

  return Array.isArray(team) ? team : team?.members || [];
};

export const getPersonName = (person = {}, fallback = 'Team Member') =>
  person.name || person.fullName || person.displayName || person.salespersonName || person.email || fallback;

export const getPersonEmail = (person = {}) =>
  person.email || person.salespersonEmail || person.workEmail || person.user?.email || '';

export const getPersonId = (person = {}) =>
  person._id || person.id || person.salesTeamId || person.userId || person.appId || person.user?._id || person.user?.id || '';

export const uniqueEmails = (emails = []) =>
  [...new Set(emails.map((email) => String(email || '').trim()).filter(Boolean))];

export const getManagerName = (user = {}) =>
  user.managerName || user.manager?.name || user.manager?.fullName || user.managerSnapshot?.name || 'Manager';

const getFirstName = (name = '') => {
  const firstName = String(name).trim().split(/\s+/)[0];
  return firstName || 'Manager';
};

export const getManagerEmail = (user = {}) =>
  user.managerEmail || user.manager?.email || user.managerSnapshot?.email || '';

const getUserIdentityValues = (user = {}) =>
  uniqueEmails([
    user.email,
    user.workEmail,
    user.appId,
    user._id,
    user.id,
    user.userId,
  ].map((value) => String(value || '').toLowerCase()));

const getPrimarySalesperson = (salesTeam = [], user = {}) => {
  const userIdentityValues = getUserIdentityValues(user);
  return salesTeam.find((member) => {
    const memberValues = [
      getPersonEmail(member),
      getPersonId(member),
      member.appId,
      member.userName,
    ].map((value) => String(value || '').toLowerCase()).filter(Boolean);

    return getPersonEmail(member) && !memberValues.some((value) => userIdentityValues.includes(value));
  }) || salesTeam.find((member) => getPersonEmail(member)) || null;
};

export const buildOrderEmail = ({ order, user, ccSalesTeam = true, fallbackSalesTeam = [], sendToSalesman = false }) => {
  const accountName = getOrderAccountName(order);
  const managerName = getFirstName(getManagerName(user));
  const managerEmail = getManagerEmail(user);
  const salesTeam = getSalesTeamSnapshot(order).length ? getSalesTeamSnapshot(order) : fallbackSalesTeam;
  const primarySalesperson = sendToSalesman ? getPrimarySalesperson(salesTeam, user) : null;
  const primarySalespersonEmail = primarySalesperson ? getPersonEmail(primarySalesperson) : '';
  const ccSource = primarySalespersonEmail
    ? salesTeam.filter((member) => getPersonEmail(member) !== primarySalespersonEmail)
    : salesTeam;
  const cc = ccSalesTeam && !sendToSalesman ? uniqueEmails(ccSource.map(getPersonEmail)) : [];
  const rows = getItems(order).map((item) => {
    const productName = item.productName || item.product?.productName || item.productSnapshot?.productName || 'Product';
    const quantity = item.quantity ?? item.qty ?? 0;
    const focPercentage = item.focPercentage ?? item.foc?.percentage ?? item.appliedFocPercentage ?? 0;
    return `${productName} => ${quantity} QTY + ${focPercentage}% FOC`;
  });

  if (sendToSalesman) {
    const salespersonName = getFirstName(getPersonName(primarySalesperson || {}, 'Salesman'));

    return {
      body: [
        `Dear ${salespersonName}`,
        '',
        'Kindly submit the following order',
        '',
        ...(rows.length ? rows : ['No items => 0 QTY + 0% FOC']),
        '',
        'Regards',
      ].join('\n'),
      cc,
      subject: `${accountName} order submission request`,
      to: primarySalespersonEmail,
    };
  }

  return {
    body: [
      `Dear Dr. ${managerName}`,
      '',
      `Kindly approved the below order for ${accountName}`,
      '',
      ...(rows.length ? rows : ['No items => 0 QTY + 0% FOC']),
      '',
      'Regards',
    ].join('\n'),
    cc,
    subject: `${accountName} order approval request`,
    to: managerEmail,
  };
};

export const openApprovalEmail = async (email) => {
  const params = [
    `subject=${encodeURIComponent(email.subject)}`,
    email.cc.length ? `cc=${encodeURIComponent(email.cc.join(','))}` : '',
    `body=${encodeURIComponent(email.body)}`,
  ].filter(Boolean).join('&');
  const url = `mailto:${email.to ? encodeURIComponent(email.to) : ''}?${params}`;

  const canOpen = await Linking.canOpenURL(url);
  if (!canOpen) {
    return { opened: false, reason: 'cannot-open-mailto' };
  }

  await Linking.openURL(url);
  return { opened: true };
};

export const copyEmailToClipboard = async (email) => {
  await Clipboard.setStringAsync(
    [`To: ${email.to || '(missing recipient email)'}`, `CC: ${email.cc.join(', ') || '-'}`, `Subject: ${email.subject}`, '', email.body].join('\n'),
  );
};

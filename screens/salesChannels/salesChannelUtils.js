export const asSalesChannelList = (result) => {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.salesChannels)) return result.salesChannels;
  if (Array.isArray(result?.channels)) return result.channels;
  if (Array.isArray(result?.data?.salesChannels)) return result.data.salesChannels;
  if (Array.isArray(result?.data?.channels)) return result.data.channels;
  return [];
};

export const getSalesChannelFromResult = (result) =>
  result?.data?.salesChannel ||
  result?.data?.channel ||
  result?.salesChannel ||
  result?.channel ||
  result?.data ||
  result ||
  {};

export const getSalesChannelId = (channel = {}) =>
  channel._id || channel.id || channel.channelId;

export const getSalesChannelName = (channel = {}) =>
  channel.channelName || channel.name || channel.label || 'Unnamed Channel';

export const getSalesChannelKey = (channel = {}) =>
  channel.channelKey || channel.key || '';

export const isSalesChannelActive = (channel = {}) =>
  channel.isActive !== false && channel.status !== 'inactive';

export const emptySalesChannelForm = () => ({
  channelName: '',
  channelKey: '',
  description: '',
  focEnabled: true,
  allowRepOrders: false,
  status: 'active',
  isActive: true,
});

export const salesChannelToForm = (channel = {}) => ({
  channelName: channel.channelName || channel.name || '',
  channelKey: channel.channelKey || channel.key || '',
  description: channel.description || '',
  focEnabled: channel.focEnabled !== false,
  allowRepOrders: Boolean(channel.allowRepOrders),
  status: channel.status || (channel.isActive === false ? 'inactive' : 'active'),
  isActive: channel.isActive !== false && channel.status !== 'inactive',
});

export const salesChannelFormToPayload = (form) => ({
  channelName: form.channelName.trim(),
  ...(form.channelKey.trim() ? { channelKey: form.channelKey.trim() } : {}),
  description: form.description.trim(),
  focEnabled: Boolean(form.focEnabled),
  allowRepOrders: Boolean(form.allowRepOrders),
  status: form.isActive ? 'active' : 'inactive',
  isActive: Boolean(form.isActive),
});

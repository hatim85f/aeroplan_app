export const emptyChannelPricing = {
  channelId: '',
  cifUsd: '',
  wholesaleAed: '',
  retailAed: '',
  defaultFocPercentage: '',
  focNotes: '',
  targetValueBasis: 'cifUsd',
  targetCurrency: 'USD',
};

export const targetValueBasisOptions = [
  { label: 'CIF USD', value: 'cifUsd', currency: 'USD' },
  { label: 'Wholesale AED', value: 'wholesaleAed', currency: 'AED' },
  { label: 'Retail AED', value: 'retailAed', currency: 'AED' },
];

export const targetCurrencyOptions = ['USD', 'AED'];

export const getDefaultTargetCurrency = (basis) =>
  targetValueBasisOptions.find((option) => option.value === basis)?.currency || 'USD';

export const normalizeTargetValueBasis = (basis) =>
  targetValueBasisOptions.some((option) => option.value === basis) ? basis : 'cifUsd';

export const normalizeTargetCurrency = (currency, basis = 'cifUsd') =>
  targetCurrencyOptions.includes(currency) ? currency : getDefaultTargetCurrency(basis);

export const getTargetValueBasisLabel = (basis) => {
  const normalized = normalizeTargetValueBasis(basis);
  return targetValueBasisOptions.find((option) => option.value === normalized)?.label || 'CIF USD';
};

export const createEmptyProductForm = () => ({
  productName: '',
  productNickname: '',
  description: '',
  lineId: '',
  lineName: '',
  imageUrl: '',
  status: 'active',
  isActive: true,
  channelPricing: [],
});

export const asProductList = (result) => {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.products)) return result.products;
  if (Array.isArray(result?.data?.products)) return result.data.products;
  return [];
};

export const getProductFromResult = (result) =>
  result?.data?.product ||
  result?.product ||
  result?.data ||
  result ||
  {};

export const getProductId = (product = {}) => {
  const safeProduct = product || {};
  return safeProduct._id || safeProduct.id || safeProduct.productId;
};

export const getProductName = (product = {}) => {
  const safeProduct = product || {};
  return safeProduct.productName || safeProduct.name || 'Unnamed Product';
};

export const getProductNickname = (product = {}) => {
  const safeProduct = product || {};
  return safeProduct.productNickname || safeProduct.nickname || '-';
};

export const getProductLineLabel = (product = {}, lineMap = {}) => {
  const safeProduct = product || {};
  const lineId = safeProduct.lineId || safeProduct.line?.lineId || safeProduct.line?._id || '';
  const lineName =
    safeProduct.lineName ||
    safeProduct.line?.lineName ||
    safeProduct.line?.name ||
    lineMap[lineId];

  return lineName && lineId && lineName !== lineId ? `${lineName} (${lineId})` : lineName || lineId || '-';
};

export const isProductActive = (product = {}) => {
  const safeProduct = product || {};
  return safeProduct.isActive !== false && safeProduct.status !== 'inactive';
};

export const formatMoney = (value) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue.toFixed(2) : '-';
};

export const toNumberOrZero = (value) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : 0;
};

export const getPricingChannelId = (pricing = {}) => {
  if (typeof pricing.channelId === 'object' && pricing.channelId) {
    return pricing.channelId._id || pricing.channelId.id || pricing.channelId.channelId || '';
  }

  return pricing.channelId || pricing.salesChannelId || pricing.channel?._id || pricing.channel?.id || '';
};

export const getPricingChannelName = (pricing = {}, fallbackChannel = {}) =>
  pricing.channelName ||
  pricing.channel?.channelName ||
  pricing.channelId?.channelName ||
  fallbackChannel.channelName ||
  fallbackChannel.name ||
  'Sales Channel';

export const getPricingChannelKey = (pricing = {}, fallbackChannel = {}) =>
  pricing.channelKey ||
  pricing.channel?.channelKey ||
  pricing.channelId?.channelKey ||
  fallbackChannel.channelKey ||
  fallbackChannel.key ||
  '';

export const getPricingFocEnabled = (pricing = {}, fallbackChannel = {}) => {
  if (typeof pricing.focEnabled === 'boolean') return pricing.focEnabled;
  if (typeof pricing.channel?.focEnabled === 'boolean') return pricing.channel.focEnabled;
  if (typeof pricing.channelId?.focEnabled === 'boolean') return pricing.channelId.focEnabled;
  if (typeof fallbackChannel.focEnabled === 'boolean') return fallbackChannel.focEnabled;
  return true;
};

export const getProductChannelPricing = (product = {}) =>
  Array.isArray(product.channelPricing) ? product.channelPricing : [];

export const productToForm = (product = {}) => ({
  ...createEmptyProductForm(),
  productName: product.productName || product.name || '',
  productNickname: product.productNickname || product.nickname || '',
  description: product.description || '',
  lineId: product.lineId || product.line?.lineId || product.line?._id || '',
  lineName: product.lineName || product.line?.lineName || product.line?.name || '',
  imageUrl: product.imageUrl || product.image || product.productImage || '',
  status: product.status || (product.isActive === false ? 'inactive' : 'active'),
  isActive: product.isActive !== false && product.status !== 'inactive',
  channelPricing: getProductChannelPricing(product).map((pricing) => ({
    channelId: getPricingChannelId(pricing),
    channelName: getPricingChannelName(pricing),
    channelKey: getPricingChannelKey(pricing),
    focEnabled: getPricingFocEnabled(pricing),
    cifUsd: String(pricing.cifUsd ?? ''),
    wholesaleAed: String(pricing.wholesaleAed ?? ''),
    retailAed: String(pricing.retailAed ?? ''),
    defaultFocPercentage: String(pricing.defaultFocPercentage ?? pricing.defaultFoc?.percentage ?? ''),
    focNotes: pricing.focNotes || pricing.defaultFoc?.notes || '',
    targetValueBasis: normalizeTargetValueBasis(pricing.targetValueBasis),
    targetCurrency: normalizeTargetCurrency(pricing.targetCurrency, pricing.targetValueBasis),
  })),
});

export const formToPayload = (form, channelMap = {}) => ({
  productName: form.productName.trim(),
  productNickname: form.productNickname.trim(),
  description: form.description.trim(),
  lineId: form.lineId.trim(),
  ...(form.lineName?.trim() ? { lineName: form.lineName.trim() } : {}),
  imageUrl: form.imageUrl.trim(),
  status: form.isActive ? 'active' : 'inactive',
  isActive: form.isActive,
  channelPricing: form.channelPricing.map((pricing) => {
    const channel = channelMap[pricing.channelId] || {};
    const focEnabled =
      typeof channel.focEnabled === 'boolean'
        ? channel.focEnabled
        : pricing.focEnabled !== false;
    const payload = {
      channelId: pricing.channelId,
      cifUsd: toNumberOrZero(pricing.cifUsd),
      wholesaleAed: toNumberOrZero(pricing.wholesaleAed),
        retailAed: toNumberOrZero(pricing.retailAed),
        targetValueBasis: normalizeTargetValueBasis(pricing.targetValueBasis),
        targetCurrency: normalizeTargetCurrency(pricing.targetCurrency, pricing.targetValueBasis),
      };

    if (focEnabled) {
      payload.defaultFocPercentage = toNumberOrZero(pricing.defaultFocPercentage);
      payload.focNotes = pricing.focNotes.trim();
    }

    return payload;
  }),
});

export const productChannels = [
  { key: 'direct', label: 'Direct', icon: 'truck-fast-outline', color: '#0f6fff' },
  { key: 'upp', label: 'UPP', icon: 'store-outline', color: '#6b46ff' },
  { key: 'institutional', label: 'Institutional', icon: 'domain', color: '#f58220' },
];

export const emptyChannelPrices = {
  cifUsd: '',
  wholesaleAed: '',
  retailAed: '',
};

export const emptyChannelFoc = {
  percentage: '',
  notes: '',
};

export const createEmptyProductForm = () => ({
  productName: '',
  productNickname: '',
  description: '',
  lineId: '',
  imageUrl: '',
  status: 'active',
  isActive: true,
  prices: {
    direct: { ...emptyChannelPrices },
    upp: { ...emptyChannelPrices },
    institutional: { ...emptyChannelPrices },
  },
  defaultFoc: {
    direct: { ...emptyChannelFoc },
    upp: { ...emptyChannelFoc },
    institutional: { ...emptyChannelFoc },
  },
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

export const getProductId = (product = {}) =>
  product._id || product.id || product.productId;

export const getProductName = (product = {}) =>
  product.productName || product.name || 'Unnamed Product';

export const getProductNickname = (product = {}) =>
  product.productNickname || product.nickname || '-';

export const getProductLineLabel = (product = {}, lineMap = {}) => {
  const lineId = product.lineId || product.line?.lineId || product.line?._id || '';
  const lineName =
    product.lineName ||
    product.line?.lineName ||
    product.line?.name ||
    lineMap[lineId];

  return lineName && lineId && lineName !== lineId ? `${lineName} (${lineId})` : lineName || lineId || '-';
};

export const isProductActive = (product = {}) =>
  product.isActive !== false && product.status !== 'inactive';

export const formatMoney = (value) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue.toFixed(2) : '-';
};

export const toNumberOrZero = (value) => {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : 0;
};

export const productToForm = (product = {}) => {
  const form = createEmptyProductForm();

  return {
    ...form,
    productName: product.productName || product.name || '',
    productNickname: product.productNickname || product.nickname || '',
    description: product.description || '',
    lineId: product.lineId || product.line?.lineId || product.line?._id || '',
    imageUrl: product.imageUrl || product.image || product.productImage || '',
    status: product.status || (product.isActive === false ? 'inactive' : 'active'),
    isActive: product.isActive !== false && product.status !== 'inactive',
    prices: productChannels.reduce((prices, channel) => ({
      ...prices,
      [channel.key]: {
        cifUsd: String(product.prices?.[channel.key]?.cifUsd ?? ''),
        wholesaleAed: String(product.prices?.[channel.key]?.wholesaleAed ?? ''),
        retailAed: String(product.prices?.[channel.key]?.retailAed ?? ''),
      },
    }), {}),
    defaultFoc: productChannels.reduce((foc, channel) => ({
      ...foc,
      [channel.key]: {
        percentage: String(product.defaultFoc?.[channel.key]?.percentage ?? ''),
        notes: product.defaultFoc?.[channel.key]?.notes || '',
      },
    }), {}),
  };
};

export const formToPayload = (form) => ({
  productName: form.productName.trim(),
  productNickname: form.productNickname.trim(),
  description: form.description.trim(),
  lineId: form.lineId.trim(),
  imageUrl: form.imageUrl.trim(),
  status: form.isActive ? 'active' : 'inactive',
  isActive: form.isActive,
  prices: productChannels.reduce((prices, channel) => ({
    ...prices,
    [channel.key]: {
      cifUsd: toNumberOrZero(form.prices[channel.key].cifUsd),
      wholesaleAed: toNumberOrZero(form.prices[channel.key].wholesaleAed),
      retailAed: toNumberOrZero(form.prices[channel.key].retailAed),
    },
  }), {}),
  defaultFoc: productChannels.reduce((foc, channel) => ({
    ...foc,
    [channel.key]: {
      percentage: toNumberOrZero(form.defaultFoc[channel.key].percentage),
      notes: form.defaultFoc[channel.key].notes.trim(),
    },
  }), {}),
});

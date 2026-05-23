import { mainLink } from './mainLink';

let unauthorizedHandler = null;

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;

  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
};

export const parseApiResponse = async (response, { hasAuthToken = false } = {}) => {
  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    if (hasAuthToken && (response.status === 401 || response.status === 403)) {
      await unauthorizedHandler?.();
    }

    throw new Error(result.message || 'Something went wrong. Please try again.');
  }

  return result;
};

export const apiRequest = async (path, { token, method = 'GET', body, headers } = {}) => {
  const response = await fetch(`${mainLink}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  return parseApiResponse(response, { hasAuthToken: Boolean(token) });
};

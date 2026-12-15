export const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export const FIREBASE_URL = (
  import.meta.env.VITE_FIREBASE_URL || 'https://ahk-factory-default-rtdb.firebaseio.com'
).replace(/\/+$/, '');

export const FIREBASE_ORDERS_ENDPOINT = `${FIREBASE_URL}/orders.json`;
export const FIREBASE_DELETED_ORDERS_URL = `${FIREBASE_URL}/deleted_orders`;

export const TELEGRAM_BOT_TOKEN = import.meta.env.VITE_TELEGRAM_BOT_TOKEN || '';
export const TELEGRAM_CHAT_ID = import.meta.env.VITE_TELEGRAM_CHAT_ID || '';

export const isFirebaseConfigured = () =>
  Boolean(FIREBASE_URL) && FIREBASE_URL.startsWith('https://');

export const isTelegramConfigured = () =>
  Boolean(TELEGRAM_BOT_TOKEN && TELEGRAM_BOT_TOKEN.trim()) &&
  Boolean(TELEGRAM_CHAT_ID && String(TELEGRAM_CHAT_ID).trim());

export const getApiUrl = (endpoint = '') => {
  if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
    return endpoint;
  }
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${API_BASE_URL}${cleanEndpoint}`;
};

export const resolveAssetUrl = (path = '') => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  const base = import.meta.env.BASE_URL || '/';
  if (base !== '/' && (path.startsWith(base) || path.startsWith(base.replace(/\/$/, '')))) {
    return path;
  }
  const cleanPath = path.replace(/^\/+/, '');
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const baseWithoutLeadingSlash = cleanBase.replace(/^\/+/, '');
  if (baseWithoutLeadingSlash && cleanPath.startsWith(baseWithoutLeadingSlash)) {
    return `/${cleanPath}`;
  }
  return `${cleanBase}${cleanPath}`;
};

export const safeParseResponse = async (res) => {
  try {
    const text = await res.text();
    if (!text || !text.trim()) {
      if (res.status === 500 || res.status === 502 || res.status === 503 || res.status === 504) {
        return {
          error: `Сервер недоступен (HTTP ${res.status})`
        };
      }
      return { error: res.ok ? null : `Сервер вернул пустой ответ (HTTP ${res.status})` };
    }
    return JSON.parse(text);
  } catch (err) {
    return { error: `Ошибка ответа сервера (HTTP ${res.status})` };
  }
};

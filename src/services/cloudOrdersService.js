import { JSONBLOB_API_BASE, JSONBLOB_URL, isJsonBlobConfigured } from '../config/api';

const ORDERS_CACHE_KEY = 'ahk_orders';
const LEGACY_ORDERS_KEY = 'ahk_orders_db';
const DYNAMIC_BLOB_URL_KEY = 'ahk_jsonblob_url';

const readLocalOrders = () => {
  try {
    const raw =
      localStorage.getItem(ORDERS_CACHE_KEY) ||
      localStorage.getItem(LEGACY_ORDERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch (e) {
    console.warn('Error reading local orders:', e);
  }
  return [];
};

const writeLocalOrders = (orders) => {
  const clean = Array.isArray(orders) ? orders : [];
  try {
    localStorage.setItem(ORDERS_CACHE_KEY, JSON.stringify(clean));
    localStorage.setItem(LEGACY_ORDERS_KEY, JSON.stringify(clean));
  } catch (e) {
    console.warn('Error writing local orders:', e);
  }
  return clean;
};

const mergeOrdersWithoutDuplicates = (cloudOrders, localOrders) => {
  const seen = new Set();
  const merged = [];

  for (const order of localOrders || []) {
    if (order && order._pendingSync && order.id !== undefined) {
      const key = String(order.id);
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(order);
      }
    }
  }

  for (const order of cloudOrders || []) {
    if (order && order.id !== undefined) {
      const key = String(order.id);
      if (!seen.has(key)) {
        seen.add(key);
        merged.push({ ...order, _pendingSync: false });
      }
    }
  }

  return merged;
};

export const getActiveBlobUrl = () => {
  if (isJsonBlobConfigured()) {
    return JSONBLOB_URL;
  }
  try {
    const saved = localStorage.getItem(DYNAMIC_BLOB_URL_KEY);
    if (saved && saved.startsWith('https://jsonblob.com/api/jsonBlob/')) {
      return saved;
    }
  } catch {}
  return '';
};

export const ensureCloudBlobUrl = async () => {
  const existing = getActiveBlobUrl();
  if (existing) return existing;

  try {
    const res = await fetch(JSONBLOB_API_BASE, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({ orders: [] })
    });

    if (res.ok) {
      const locationHeader = res.headers.get('Location');
      const blobId = res.headers.get('X-jsonblob-id');
      let resolvedUrl = '';

      if (locationHeader) {
        resolvedUrl = locationHeader.startsWith('http')
          ? locationHeader
          : `${JSONBLOB_API_BASE}/${locationHeader.replace(/^\/+/, '').split('/').pop()}`;
      } else if (blobId) {
        resolvedUrl = `${JSONBLOB_API_BASE}/${blobId}`;
      }

      if (resolvedUrl) {
        try {
          localStorage.setItem(DYNAMIC_BLOB_URL_KEY, resolvedUrl);
        } catch {}
        return resolvedUrl;
      }
    }
  } catch (err) {
    console.warn('Could not auto-initialize JSONBlob storage:', err);
  }

  return '';
};

export const fetchCloudOrders = async () => {
  const localOrders = readLocalOrders();
  const blobUrl = await ensureCloudBlobUrl();

  if (!blobUrl) {
    return { orders: localOrders, fromCloud: false };
  }

  try {
    const res = await fetch(blobUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json'
      }
    });

    if (res.ok) {
      const data = await res.json();
      const cloudList = Array.isArray(data?.orders)
        ? data.orders
        : Array.isArray(data)
        ? data
        : [];
      const merged = mergeOrdersWithoutDuplicates(cloudList, localOrders);
      writeLocalOrders(merged);
      return { orders: merged, fromCloud: true };
    }
  } catch (err) {
    console.warn('JSONBlob GET failed, falling back to localStorage:', err);
  }

  return { orders: localOrders, fromCloud: false };
};

export const pushCloudOrder = async (newOrder) => {
  const localOrders = readLocalOrders();
  const pendingOrder = { ...newOrder, _pendingSync: true };
  const initialLocal = [
    pendingOrder,
    ...localOrders.filter((o) => String(o.id) !== String(newOrder.id))
  ];
  writeLocalOrders(initialLocal);

  const blobUrl = await ensureCloudBlobUrl();
  if (!blobUrl) {
    return pendingOrder;
  }

  try {
    let cloudList = [];
    const getRes = await fetch(blobUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' }
    });
    if (getRes.ok) {
      const data = await getRes.json();
      cloudList = Array.isArray(data?.orders) ? data.orders : [];
    }

    const cleanNewOrder = { ...newOrder };
    delete cleanNewOrder._pendingSync;

    const updatedCloudOrders = [
      cleanNewOrder,
      ...cloudList.filter((o) => String(o.id) !== String(newOrder.id))
    ];

    const putRes = await fetch(blobUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({ orders: updatedCloudOrders })
    });

    if (putRes.ok) {
      writeLocalOrders(updatedCloudOrders);
      return cleanNewOrder;
    }
  } catch (err) {
    console.warn('JSONBlob push failed, kept in localStorage:', err);
  }

  return pendingOrder;
};

export const updateCloudOrder = async (orderId, patch) => {
  const localOrders = readLocalOrders();
  const updatedLocal = localOrders.map((o) =>
    String(o.id) === String(orderId) ? { ...o, ...patch } : o
  );
  writeLocalOrders(updatedLocal);

  const blobUrl = await ensureCloudBlobUrl();
  if (!blobUrl) return updatedLocal.find((o) => String(o.id) === String(orderId)) || null;

  try {
    const getRes = await fetch(blobUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' }
    });
    if (getRes.ok) {
      const data = await getRes.json();
      const cloudList = Array.isArray(data?.orders) ? data.orders : [];
      const updatedCloud = cloudList.map((o) =>
        String(o.id) === String(orderId) ? { ...o, ...patch } : o
      );

      const putRes = await fetch(blobUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({ orders: updatedCloud })
      });

      if (putRes.ok) {
        writeLocalOrders(updatedCloud);
        return updatedCloud.find((o) => String(o.id) === String(orderId)) || null;
      }
    }
  } catch (err) {
    console.warn('JSONBlob update failed, applied locally:', err);
  }

  return updatedLocal.find((o) => String(o.id) === String(orderId)) || null;
};

export const deleteCloudOrder = async (orderId) => {
  const localOrders = readLocalOrders();
  const filteredLocal = localOrders.filter((o) => String(o.id) !== String(orderId));
  writeLocalOrders(filteredLocal);

  const blobUrl = await ensureCloudBlobUrl();
  if (!blobUrl) return true;

  try {
    const getRes = await fetch(blobUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' }
    });
    if (getRes.ok) {
      const data = await getRes.json();
      const cloudList = Array.isArray(data?.orders) ? data.orders : [];
      const filteredCloud = cloudList.filter((o) => String(o.id) !== String(orderId));

      const putRes = await fetch(blobUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({ orders: filteredCloud })
      });

      if (putRes.ok) {
        writeLocalOrders(filteredCloud);
      }
    }
  } catch (err) {
    console.warn('JSONBlob delete failed, deleted locally:', err);
  }

  return true;
};

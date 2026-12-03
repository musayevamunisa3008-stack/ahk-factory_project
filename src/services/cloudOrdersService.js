import { CLOUD_ORDERS_URL, isCloudOrdersConfigured } from '../config/api';

const ORDERS_CACHE_KEY = 'ahk_orders';
const LEGACY_ORDERS_KEY = 'ahk_orders_db';
const CLOUD_OBJECT_NAME = 'ahk_factory_orders';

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

const sanitizeOrderForCloud = (order) => {
  if (!order) return order;
  const clean = { ...order };
  delete clean._pendingSync;
  if (Array.isArray(clean.items)) {
    clean.items = clean.items.map((item) => ({
      ...item,
      image_url:
        item.image_url && item.image_url.startsWith('data:') && item.image_url.length > 512
          ? '/images/table-walnut.jpg'
          : item.image_url || ''
    }));
  }
  return clean;
};

const extractOrdersArray = (payload) => {
  if (Array.isArray(payload?.data?.orders)) return payload.data.orders;
  if (Array.isArray(payload?.orders)) return payload.orders;
  if (Array.isArray(payload)) return payload;
  return [];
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

const getLatestCloudOrders = async () => {
  const res = await fetch(`${CLOUD_ORDERS_URL}?_t=${Date.now()}`, {
    method: 'GET'
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const json = await res.json();
  return extractOrdersArray(json);
};

const putCloudOrders = async (ordersList) => {
  const cleanList = ordersList.map(sanitizeOrderForCloud);
  const res = await fetch(CLOUD_ORDERS_URL, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: CLOUD_OBJECT_NAME,
      data: { orders: cleanList }
    })
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const json = await res.json();
  return extractOrdersArray(json);
};

export const fetchCloudOrders = async () => {
  const localOrders = readLocalOrders();
  if (!isCloudOrdersConfigured()) {
    return { orders: localOrders, fromCloud: false };
  }

  try {
    const cloudList = await getLatestCloudOrders();
    const pendingLocal = localOrders.filter((o) => o && o._pendingSync);
    const merged = mergeOrdersWithoutDuplicates(cloudList, pendingLocal);

    if (pendingLocal.length > 0) {
      try {
        const syncedList = await putCloudOrders(merged);
        writeLocalOrders(syncedList);
        return { orders: syncedList, fromCloud: true };
      } catch {}
    }

    writeLocalOrders(merged);
    return { orders: merged, fromCloud: true };
  } catch (err) {
    console.warn('Cloud orders GET failed, using localStorage cache:', err);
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

  if (!isCloudOrdersConfigured()) {
    return pendingOrder;
  }

  try {
    const cloudList = await getLatestCloudOrders().catch(() => []);
    const cleanNewOrder = sanitizeOrderForCloud(newOrder);
    const updatedCloudOrders = [
      cleanNewOrder,
      ...cloudList.filter((o) => String(o.id) !== String(newOrder.id))
    ];

    const savedList = await putCloudOrders(updatedCloudOrders);
    writeLocalOrders(savedList);
    return savedList.find((o) => String(o.id) === String(newOrder.id)) || cleanNewOrder;
  } catch (err) {
    console.warn('Cloud order PUT failed, kept in localStorage:', err);
  }

  return pendingOrder;
};

export const updateCloudOrder = async (orderId, patch) => {
  const localOrders = readLocalOrders();
  const updatedLocal = localOrders.map((o) =>
    String(o.id) === String(orderId) ? { ...o, ...patch } : o
  );
  writeLocalOrders(updatedLocal);

  if (!isCloudOrdersConfigured()) {
    return updatedLocal.find((o) => String(o.id) === String(orderId)) || null;
  }

  try {
    const cloudList = await getLatestCloudOrders();
    const updatedCloud = cloudList.map((o) =>
      String(o.id) === String(orderId) ? { ...o, ...patch } : o
    );
    const savedList = await putCloudOrders(updatedCloud);
    writeLocalOrders(savedList);
    return savedList.find((o) => String(o.id) === String(orderId)) || null;
  } catch (err) {
    console.warn('Cloud update failed, applied locally:', err);
  }

  return updatedLocal.find((o) => String(o.id) === String(orderId)) || null;
};

export const deleteCloudOrder = async (orderId) => {
  const localOrders = readLocalOrders();
  const filteredLocal = localOrders.filter((o) => String(o.id) !== String(orderId));
  writeLocalOrders(filteredLocal);

  if (!isCloudOrdersConfigured()) {
    return true;
  }

  try {
    const cloudList = await getLatestCloudOrders();
    const filteredCloud = cloudList.filter((o) => String(o.id) !== String(orderId));
    const savedList = await putCloudOrders(filteredCloud);
    writeLocalOrders(savedList);
  } catch (err) {
    console.warn('Cloud delete failed, deleted locally:', err);
  }

  return true;
};

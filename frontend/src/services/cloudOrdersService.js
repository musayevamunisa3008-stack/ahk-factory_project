import { CLOUD_ORDERS_URL, isCloudOrdersConfigured } from '../config/api';

const ORDERS_CACHE_KEY = 'ahk_orders';
const LEGACY_ORDERS_KEY = 'ahk_orders_db';
const DELETED_IDS_KEY = 'ahk_deleted_order_ids';
const CLOUD_OBJECT_NAME = 'ahk_factory_orders';
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 600;

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isUnsynced = (order) =>
  Boolean(order && (order.synced === false || order._pendingSync === true));

const readDeletedOrderIds = () => {
  try {
    const raw = localStorage.getItem(DELETED_IDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return new Set(parsed.map(String));
    }
  } catch {}
  return new Set();
};

const addDeletedOrderId = (orderId) => {
  try {
    const current = readDeletedOrderIds();
    current.add(String(orderId));
    const arr = Array.from(current).slice(-200);
    localStorage.setItem(DELETED_IDS_KEY, JSON.stringify(arr));
  } catch {}
};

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
  const clean = { ...order, synced: true };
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

const mergeOrdersWithoutDuplicates = (cloudOrders, localUnsyncedOrders) => {
  const seen = new Set();
  const merged = [];

  for (const order of localUnsyncedOrders || []) {
    if (order && order.id !== undefined) {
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
        merged.push({ ...order, synced: true, _pendingSync: false });
      }
    }
  }

  return merged;
};

const getLatestCloudOrders = async () => {
  const res = await fetch(`${CLOUD_ORDERS_URL}?_t=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store'
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const json = await res.json();
  return extractOrdersArray(json);
};

const putCloudOrders = async (ordersList) => {
  const cleanList = ordersList.map(sanitizeOrderForCloud);
  const bodyStr = JSON.stringify({
    name: CLOUD_OBJECT_NAME,
    data: { orders: cleanList }
  });
  const canKeepAlive = bodyStr.length < 60000;

  const res = await fetch(CLOUD_ORDERS_URL, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json'
    },
    cache: 'no-store',
    keepalive: canKeepAlive,
    body: bodyStr
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const json = await res.json();
  return extractOrdersArray(json).map((o) => ({
    ...o,
    synced: true,
    _pendingSync: false
  }));
};

export const fetchCloudOrders = async () => {
  const localOrders = readLocalOrders();
  if (!isCloudOrdersConfigured()) {
    return { orders: localOrders, fromCloud: false };
  }

  const deletedIds = readDeletedOrderIds();

  try {
    const cloudList = await getLatestCloudOrders();
    const freshLocalOrders = readLocalOrders();
    const cloudIds = new Set(cloudList.map((o) => String(o.id)));

    const unsyncedLocal = freshLocalOrders.filter(
      (o) =>
        isUnsynced(o) &&
        !deletedIds.has(String(o.id)) &&
        !cloudIds.has(String(o.id))
    );

    const merged = mergeOrdersWithoutDuplicates(cloudList, unsyncedLocal);

    if (unsyncedLocal.length > 0) {
      for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
          const syncedList = await putCloudOrders(merged);
          const latestLocal = readLocalOrders();
          const syncedIds = new Set(syncedList.map((o) => String(o.id)));
          const stillPending = latestLocal.filter(
            (o) => isUnsynced(o) && !deletedIds.has(String(o.id)) && !syncedIds.has(String(o.id))
          );
          const finalMerged = mergeOrdersWithoutDuplicates(syncedList, stillPending);
          writeLocalOrders(finalMerged);
          return { orders: finalMerged, fromCloud: true };
        } catch (pushErr) {
          if (attempt < MAX_RETRIES) await delay(RETRY_DELAY_MS);
        }
      }
      writeLocalOrders(merged);
      return { orders: merged, fromCloud: true };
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
  const pendingOrder = {
    ...newOrder,
    synced: false,
    _pendingSync: true
  };
  const initialLocal = [
    pendingOrder,
    ...localOrders.filter((o) => String(o.id) !== String(newOrder.id))
  ];
  writeLocalOrders(initialLocal);

  if (!isCloudOrdersConfigured()) {
    return {
      order: pendingOrder,
      synced: false,
      error: 'Облачный URL не настроен'
    };
  }

  let lastError = 'Не удалось подключиться к облачному хранилищу';

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const cloudList = await getLatestCloudOrders();
      const deletedIds = readDeletedOrderIds();
      const freshLocal = readLocalOrders();
      const cleanNewOrder = sanitizeOrderForCloud(newOrder);
      const otherUnsynced = freshLocal.filter(
        (o) =>
          isUnsynced(o) &&
          String(o.id) !== String(newOrder.id) &&
          !deletedIds.has(String(o.id))
      );

      const updatedCloudOrders = mergeOrdersWithoutDuplicates(
        [cleanNewOrder, ...cloudList.filter((o) => String(o.id) !== String(newOrder.id))],
        otherUnsynced
      );

      const savedList = await putCloudOrders(updatedCloudOrders);
      writeLocalOrders(savedList);

      const confirmedOrder =
        savedList.find((o) => String(o.id) === String(newOrder.id)) ||
        cleanNewOrder;

      return {
        order: { ...confirmedOrder, synced: true, _pendingSync: false },
        synced: true,
        error: null
      };
    } catch (err) {
      lastError = err?.message || 'Ошибка соединения с облаком';
      console.warn(`Cloud order push attempt ${attempt}/${MAX_RETRIES} failed:`, lastError);
      if (attempt < MAX_RETRIES) {
        await delay(RETRY_DELAY_MS);
      }
    }
  }

  return {
    order: pendingOrder,
    synced: false,
    error: lastError
  };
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

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const cloudList = await getLatestCloudOrders();
      const updatedCloud = cloudList.map((o) =>
        String(o.id) === String(orderId) ? { ...o, ...patch } : o
      );
      const savedList = await putCloudOrders(updatedCloud);
      writeLocalOrders(savedList);
      return savedList.find((o) => String(o.id) === String(orderId)) || null;
    } catch (err) {
      if (attempt < MAX_RETRIES) await delay(RETRY_DELAY_MS);
    }
  }

  return updatedLocal.find((o) => String(o.id) === String(orderId)) || null;
};

export const deleteCloudOrder = async (orderId) => {
  addDeletedOrderId(orderId);
  const localOrders = readLocalOrders();
  const filteredLocal = localOrders.filter((o) => String(o.id) !== String(orderId));
  writeLocalOrders(filteredLocal);

  if (!isCloudOrdersConfigured()) {
    return true;
  }

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const cloudList = await getLatestCloudOrders();
      const filteredCloud = cloudList.filter((o) => String(o.id) !== String(orderId));
      const savedList = await putCloudOrders(filteredCloud);
      writeLocalOrders(savedList);
      return true;
    } catch (err) {
      if (attempt < MAX_RETRIES) await delay(RETRY_DELAY_MS);
    }
  }

  return true;
};

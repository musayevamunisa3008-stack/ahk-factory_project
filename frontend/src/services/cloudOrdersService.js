import {
  FIREBASE_URL,
  FIREBASE_ORDERS_ENDPOINT,
  FIREBASE_DELETED_ORDERS_URL,
  isFirebaseConfigured
} from '../config/api';

const ORDERS_CACHE_KEY = 'ahk_orders';
const LEGACY_ORDERS_KEY = 'ahk_orders_db';
const DELETED_IDS_KEY = 'ahk_deleted_order_ids';
export const CLIENT_ORDER_IDS_KEY = 'ahk_client_order_ids';
export const CLIENT_ORDERS_CACHE_KEY = 'ahk_client_orders_cache';
export const ORDER_SNAPSHOTS_KEY = 'ahk_order_snapshots';
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 500;

export const getClientOrderIds = () => {
  try {
    const raw = localStorage.getItem(CLIENT_ORDER_IDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(String);
    }
  } catch {}
  return [];
};

export const getClientOrdersCache = () => {
  try {
    const raw = localStorage.getItem(CLIENT_ORDERS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
};

export const upsertClientOrderCache = (order) => {
  if (!order || order.id === undefined || order.id === null) return;
  try {
    const current = getClientOrdersCache();
    const idStr = String(order.id);
    const existing = current.find((o) => String(o.id) === idStr);
    const merged = existing ? { ...existing, ...order } : order;
    const next = [merged, ...current.filter((o) => String(o.id) !== idStr)].slice(0, 100);
    localStorage.setItem(CLIENT_ORDERS_CACHE_KEY, JSON.stringify(next));
  } catch {}
};

export const registerClientOrderId = (orderId, initialOrder = null) => {
  if (orderId === undefined || orderId === null) return;
  const idStr = String(orderId);
  try {
    const current = getClientOrderIds();
    if (!current.includes(idStr)) {
      const next = [idStr, ...current].slice(0, 100);
      localStorage.setItem(CLIENT_ORDER_IDS_KEY, JSON.stringify(next));
    }
    if (initialOrder) {
      upsertClientOrderCache(initialOrder);
      const snapRaw = localStorage.getItem(ORDER_SNAPSHOTS_KEY);
      const snaps = snapRaw ? JSON.parse(snapRaw) : {};
      if (!snaps[idStr]) {
        snaps[idStr] = {
          status: initialOrder.status || 'Новый',
          adminNote: initialOrder.adminNote || '',
          deleted: Boolean(initialOrder.deleted || initialOrder.deletedBySeller),
          updatedAt: initialOrder.updatedAt || initialOrder.created_at || ''
        };
        localStorage.setItem(ORDER_SNAPSHOTS_KEY, JSON.stringify(snaps));
      }
    }
  } catch {}
};

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const notifyOrdersUpdated = (detail = {}) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ahk_orders_updated', { detail }));
  }
};

const normalizeOrder = (order) => {
  if (!order || order.id === undefined || order.id === null) return null;
  let parsedItems = order.items;
  if (typeof parsedItems === 'string') {
    try {
      parsedItems = JSON.parse(parsedItems);
    } catch {
      parsedItems = [];
    }
  }
  const noteVal = order.logistics_notes ?? order.note ?? '';
  return {
    ...order,
    items: Array.isArray(parsedItems) ? parsedItems : [],
    logistics_notes: noteVal,
    note: order.note ?? noteVal,
    adminNote: order.adminNote ?? order.admin_note ?? '',
    updatedAt: order.updatedAt ?? order.updated_at ?? '',
    isCustomOrder: Boolean(order.isCustomOrder || order.is_custom_order),
    customProject: order.customProject || null,
    total_price: Number(order.total_price) || 0,
    delivery_fee: Number(order.delivery_fee) || 0
  };
};

const sortOrdersByDateDesc = (orders) => {
  return [...orders].sort((a, b) => {
    const timeA = a?.created_at ? new Date(a.created_at).getTime() : 0;
    const timeB = b?.created_at ? new Date(b.created_at).getTime() : 0;
    if (timeB !== timeA) return timeB - timeA;
    return String(b?.id || '').localeCompare(String(a?.id || ''));
  });
};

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
    localStorage.setItem(DELETED_IDS_KEY, JSON.stringify(Array.from(current).slice(-200)));
  } catch {}
};

const readLocalOrders = () => {
  try {
    const raw =
      localStorage.getItem(ORDERS_CACHE_KEY) ||
      localStorage.getItem(LEGACY_ORDERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map(normalizeOrder).filter(Boolean);
      }
    }
  } catch (e) {
    console.warn('Error reading local orders:', e);
  }
  return [];
};

const writeLocalOrders = (orders) => {
  const clean = sortOrdersByDateDesc((orders || []).map(normalizeOrder).filter(Boolean));
  try {
    localStorage.setItem(ORDERS_CACHE_KEY, JSON.stringify(clean));
    localStorage.setItem(LEGACY_ORDERS_KEY, JSON.stringify(clean));
  } catch (e) {
    console.warn('Error writing local orders:', e);
  }
  return clean;
};

const sanitizeOrderForFirebase = (order) => {
  const clean = normalizeOrder({ ...order, synced: true });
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
  if (clean.customProject && clean.customProject.referencePhoto) {
    const refPhoto = String(clean.customProject.referencePhoto);
    if (refPhoto.startsWith('data:') && refPhoto.length > 350000) {
      clean.customProject = {
        ...clean.customProject,
        referencePhoto: ''
      };
    }
  }
  return clean;
};

const getOrderUrl = (orderId) =>
  `${FIREBASE_URL}/orders/${encodeURIComponent(String(orderId))}.json`;

const getDeletedOrderUrl = (orderId) =>
  `${FIREBASE_DELETED_ORDERS_URL}/${encodeURIComponent(String(orderId))}.json`;

const putSingleOrderToFirebase = async (order) => {
  const payload = sanitizeOrderForFirebase(order);
  const bodyStr = JSON.stringify(payload);
  const canKeepAlive = bodyStr.length < 60000;

  const res = await fetch(getOrderUrl(order.id), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    keepalive: canKeepAlive,
    body: bodyStr
  });

  if (!res.ok) {
    throw new Error(`Firebase HTTP ${res.status}`);
  }

  const saved = await res.json();
  return normalizeOrder({ ...(saved || payload), synced: true, _pendingSync: false });
};

export const pushCloudOrder = async (order) => {
  if (!order || order.id === undefined || order.id === null) {
    return { order: null, synced: false, error: 'Некорректные данные заказа' };
  }

  const localPending = normalizeOrder({
    ...order,
    synced: false,
    _pendingSync: true
  });

  const existingLocal = readLocalOrders();
  writeLocalOrders([
    localPending,
    ...existingLocal.filter((o) => String(o.id) !== String(order.id))
  ]);

  if (!isFirebaseConfigured()) {
    return {
      order: localPending,
      synced: false,
      error: 'URL Firebase не настроен'
    };
  }

  let lastError = 'Не удалось подключиться к Firebase';

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const syncedOrder = await putSingleOrderToFirebase(localPending);
      const currentLocal = readLocalOrders();
      writeLocalOrders([
        syncedOrder,
        ...currentLocal.filter((o) => String(o.id) !== String(order.id))
      ]);
      notifyOrdersUpdated({ order: syncedOrder });
      return { order: syncedOrder, synced: true, error: null };
    } catch (err) {
      lastError = err?.message || 'Ошибка соединения с Firebase';
      if (attempt < MAX_RETRIES) {
        await delay(RETRY_DELAY_MS);
      }
    }
  }

  return { order: localPending, synced: false, error: lastError };
};

export const fetchCloudOrders = async () => {
  const localOrders = readLocalOrders();
  if (!isFirebaseConfigured()) {
    return { orders: localOrders, fromCloud: false, error: 'Firebase URL не задан' };
  }

  const deletedIds = readDeletedOrderIds();

  try {
    const res = await fetch(`${FIREBASE_ORDERS_ENDPOINT}?_t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store'
    });

    if (!res.ok) {
      throw new Error(`Firebase HTTP ${res.status}`);
    }

    const data = await res.json();
    const rawValues = data && typeof data === 'object' ? Object.values(data) : [];
    const cloudOrders = rawValues
      .map(normalizeOrder)
      .filter(Boolean)
      .map((o) => ({ ...o, synced: true, _pendingSync: false }));

    const cloudIds = new Set(cloudOrders.map((o) => String(o.id)));
    const freshLocal = readLocalOrders();

    const unsyncedLocal = freshLocal.filter(
      (o) =>
        (o.synced === false || o._pendingSync === true) &&
        !deletedIds.has(String(o.id)) &&
        !cloudIds.has(String(o.id))
    );

    const uploadedOrders = [];
    const stillUnsynced = [];

    for (const localOrd of unsyncedLocal) {
      try {
        const uploaded = await putSingleOrderToFirebase(localOrd);
        uploadedOrders.push(uploaded);
      } catch {
        stillUnsynced.push(localOrd);
      }
    }

    const combinedMap = new Map();
    for (const o of [...cloudOrders, ...uploadedOrders, ...stillUnsynced]) {
      if (o && o.id !== undefined) {
        combinedMap.set(String(o.id), o);
      }
    }

    const latestLocalAfterUpload = readLocalOrders();
    for (const o of latestLocalAfterUpload) {
      if (
        (o.synced === false || o._pendingSync === true) &&
        !deletedIds.has(String(o.id)) &&
        !combinedMap.has(String(o.id))
      ) {
        combinedMap.set(String(o.id), o);
      }
    }

    const merged = writeLocalOrders(Array.from(combinedMap.values()));
    return { orders: merged, fromCloud: true, error: null };
  } catch (err) {
    console.warn('Firebase GET failed, using localStorage cache:', err);
    return {
      orders: localOrders,
      fromCloud: false,
      error: err?.message || 'Нет соединения с Firebase'
    };
  }
};

export const fetchCloudOrderById = async (orderId) => {
  if (isFirebaseConfigured()) {
    try {
      const res = await fetch(`${getOrderUrl(orderId)}?_t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store'
      });

      if (res.ok) {
        const data = await res.json();
        if (data === null) {
          const localMatch =
            readLocalOrders().find((o) => String(o.id) === String(orderId)) ||
            getClientOrdersCache().find((o) => String(o.id) === String(orderId));
          const isLocalUnsynced = Boolean(
            localMatch &&
              !localMatch.deletedBySeller &&
              (localMatch.synced === false || localMatch._pendingSync === true)
          );

          if (isLocalUnsynced) {
            return {
              order: localMatch,
              deleted: false,
              fromCloud: true
            };
          }

          let deletedReason = '';
          let deletedAt = '';
          let foundInDeletedNode = false;
          try {
            const delRes = await fetch(`${getDeletedOrderUrl(orderId)}?_t=${Date.now()}`, {
              method: 'GET',
              cache: 'no-store'
            });
            if (delRes.ok) {
              const delData = await delRes.json();
              if (delData && (delData.deleted || delData.id !== undefined)) {
                foundInDeletedNode = true;
                deletedReason = delData.reason || '';
                deletedAt = delData.deletedAt || '';
              }
            }
          } catch {}

          const wasPreviouslySynced = Boolean(
            foundInDeletedNode || (localMatch && (localMatch.synced === true || localMatch.deletedBySeller))
          );

          return {
            order: null,
            deleted: wasPreviouslySynced,
            deletedReason,
            deletedAt,
            fromCloud: true
          };
        }

        const found = normalizeOrder({ ...data, synced: true, _pendingSync: false });
        if (found) {
          const current = readLocalOrders();
          writeLocalOrders([
            found,
            ...current.filter((o) => String(o.id) !== String(orderId))
          ]);
          if (getClientOrderIds().includes(String(orderId))) {
            upsertClientOrderCache(found);
          }
          return { order: found, deleted: false, fromCloud: true };
        }
      }
    } catch (err) {
      console.warn('Firebase single order GET failed:', err);
    }
  }

  const localFound =
    readLocalOrders().find((o) => String(o.id) === String(orderId)) ||
    getClientOrdersCache().find((o) => String(o.id) === String(orderId)) ||
    null;
  return {
    order: localFound,
    deleted: Boolean(localFound?.deletedBySeller),
    deletedReason: localFound?.adminNote || '',
    deletedAt: localFound?.updatedAt || '',
    fromCloud: false
  };
};

export const updateCloudOrderStatus = async (orderId, status, note, adminNote) => {
  const updatedAt = new Date().toISOString();
  const patch = { updatedAt };
  if (status !== undefined) patch.status = status;
  if (note !== undefined) {
    patch.note = note;
    patch.logistics_notes = note;
  }
  if (adminNote !== undefined) {
    patch.adminNote = adminNote;
  }

  const currentLocal = readLocalOrders();
  const updatedLocalList = currentLocal.map((o) =>
    String(o.id) === String(orderId) ? { ...o, ...patch } : o
  );
  writeLocalOrders(updatedLocalList);

  try {
    const activeStr = localStorage.getItem('ahk_active_completed_order');
    if (activeStr) {
      const active = JSON.parse(activeStr);
      if (String(active?.id) === String(orderId)) {
        localStorage.setItem(
          'ahk_active_completed_order',
          JSON.stringify({ ...active, ...patch })
        );
      }
    }
  } catch {}

  notifyOrdersUpdated({ orderId, ...patch });

  if (!isFirebaseConfigured()) {
    return updatedLocalList.find((o) => String(o.id) === String(orderId)) || null;
  }

  try {
    const res = await fetch(getOrderUrl(orderId), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify(patch)
    });

    if (res.ok) {
      const patchedFields = await res.json();
      const latest = readLocalOrders().map((o) =>
        String(o.id) === String(orderId)
          ? normalizeOrder({ ...o, ...(patchedFields || patch), synced: true })
          : o
      );
      writeLocalOrders(latest);
      return latest.find((o) => String(o.id) === String(orderId)) || null;
    }
  } catch (err) {
    console.warn('Firebase PATCH failed, saved locally:', err);
  }

  return updatedLocalList.find((o) => String(o.id) === String(orderId)) || null;
};

export const deleteCloudOrder = async (orderId, reason = '') => {
  const deletedAt = new Date().toISOString();
  const cleanReason = String(reason || '').trim();

  addDeletedOrderId(orderId);
  const existingLocal = readLocalOrders().find((o) => String(o.id) === String(orderId));
  const filteredLocal = readLocalOrders().filter(
    (o) => String(o.id) !== String(orderId)
  );
  writeLocalOrders(filteredLocal);

  if (existingLocal && getClientOrderIds().includes(String(orderId))) {
    upsertClientOrderCache({
      ...existingLocal,
      status: 'Удалён продавцом',
      deletedBySeller: true,
      deleted: true,
      adminNote: cleanReason || existingLocal.adminNote || '',
      updatedAt: deletedAt
    });
  }

  try {
    const activeStr = localStorage.getItem('ahk_active_completed_order');
    if (activeStr) {
      const active = JSON.parse(activeStr);
      if (String(active?.id) === String(orderId)) {
        localStorage.setItem(
          'ahk_active_completed_order',
          JSON.stringify({
            ...active,
            status: 'Удалён продавцом',
            deletedBySeller: true,
            deleted: true,
            adminNote: cleanReason || active.adminNote || '',
            updatedAt: deletedAt
          })
        );
      }
    }
  } catch {}

  notifyOrdersUpdated({ orderId, deleted: true, reason: cleanReason, deletedAt });

  if (!isFirebaseConfigured()) return true;

  try {
    await fetch(getDeletedOrderUrl(orderId), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({
        id: orderId,
        deleted: true,
        reason: cleanReason,
        deletedAt
      })
    });
  } catch (err) {
    console.warn('Firebase deleted_orders PUT failed:', err);
  }

  try {
    await fetch(getOrderUrl(orderId), {
      method: 'DELETE',
      cache: 'no-store'
    });
  } catch (err) {
    console.warn('Firebase DELETE failed, deleted locally:', err);
  }

  return true;
};

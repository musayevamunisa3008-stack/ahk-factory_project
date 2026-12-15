import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import { useCart } from './CartContext';
import { useLanguage } from './LanguageContext';
import {
  fetchCloudOrderById,
  getClientOrderIds,
  getClientOrdersCache,
  upsertClientOrderCache,
  registerClientOrderId,
  ORDER_SNAPSHOTS_KEY
} from '../services/cloudOrdersService';
import { getStoredOrders, filterUserOrders } from '../services/storageService';
import {
  formatOrderNumber,
  isCancelledStatus,
  isDeletedBySellerStatus,
  normalizeOrderStatus
} from '../utils/orderHelpers';

const NOTIFICATIONS_STORAGE_KEY = 'ahk_client_notifications';
const POLL_INTERVAL_MS = 5000;

const OrderNotificationsContext = createContext(null);

const readNotifications = () => {
  try {
    const raw = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
};

const writeNotifications = (list) => {
  try {
    localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(list.slice(0, 50)));
  } catch {}
};

const readSnapshots = () => {
  try {
    const raw = localStorage.getItem(ORDER_SNAPSHOTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
};

const writeSnapshots = (snaps) => {
  try {
    localStorage.setItem(ORDER_SNAPSHOTS_KEY, JSON.stringify(snaps));
  } catch {}
};

export const OrderNotificationsProvider = ({ children }) => {
  const { user } = useAuth();
  const { showToast } = useCart();
  const { t } = useLanguage();

  const [notifications, setNotifications] = useState(readNotifications);
  const isSyncingRef = useRef(false);
  const tRef = useRef(t);
  const showToastRef = useRef(showToast);

  useEffect(() => {
    tRef.current = t;
    showToastRef.current = showToast;
  }, [t, showToast]);

  const getTranslatedOrderStatus = useCallback((status) => {
    const translate = tRef.current;
    if (isDeletedBySellerStatus(status)) {
      return translate('status_deleted_by_seller');
    }
    const norm = normalizeOrderStatus(status);
    switch (norm) {
      case 'Новый':
        return translate('status_new');
      case 'Подтверждён':
        return translate('status_confirmed');
      case 'В производстве (под заказ)':
        return translate('status_in_prod');
      case 'Готов к доставке':
        return translate('status_ready_delivery');
      case 'Выполнен':
        return translate('status_done');
      case 'Отменён':
        return translate('status_cancel');
      default:
        return status || translate('status_new');
    }
  }, []);

  const collectTrackedOrderIds = useCallback(() => {
    const idSet = new Set(getClientOrderIds());

    try {
      const activeId = localStorage.getItem('ahk_active_order_id');
      if (activeId) idSet.add(String(activeId));

      const activeStr = localStorage.getItem('ahk_active_completed_order');
      if (activeStr) {
        const parsed = JSON.parse(activeStr);
        if (parsed?.id) idSet.add(String(parsed.id));
      }

      getClientOrdersCache().forEach((o) => {
        if (o?.id !== undefined && o?.id !== null) idSet.add(String(o.id));
      });

      const userKey = user?.id ? `ahk_user_orders_${user.id}` : 'ahk_user_orders_guest';
      const userOrdersRaw = localStorage.getItem(userKey);
      if (userOrdersRaw) {
        const parsed = JSON.parse(userOrdersRaw);
        if (Array.isArray(parsed)) {
          parsed.forEach((o) => {
            if (o?.id !== undefined && o?.id !== null) idSet.add(String(o.id));
          });
        }
      }

      if (user) {
        const matched = filterUserOrders(getStoredOrders(), user);
        matched.forEach((o) => {
          if (o?.id !== undefined && o?.id !== null) idSet.add(String(o.id));
        });
      }
    } catch {}

    return Array.from(idSet).filter(Boolean);
  }, [user]);

  const handleDeletedOrders = useCallback((deletedItems) => {
    if (!Array.isArray(deletedItems) || deletedItems.length === 0) return;

    const snaps = readSnapshots();
    let snapsChanged = false;
    const newNotifs = [];

    for (const del of deletedItems) {
      if (!del || del.orderId === undefined || del.orderId === null) continue;
      const idStr = String(del.orderId);
      const prev = snaps[idStr];
      if (prev && prev.deleted) continue;

      const reason = String(del.reason || '').trim();
      const deletedAt = del.deletedAt || new Date().toISOString();

      snaps[idStr] = {
        status: 'Удалён продавцом',
        adminNote: reason,
        deleted: true,
        updatedAt: deletedAt
      };
      snapsChanged = true;

      const existingCached =
        getClientOrdersCache().find((o) => String(o.id) === idStr) ||
        getStoredOrders().find((o) => String(o.id) === idStr) ||
        { id: del.orderId };

      upsertClientOrderCache({
        ...existingCached,
        id: existingCached.id ?? del.orderId,
        status: 'Удалён продавцом',
        deletedBySeller: true,
        deleted: true,
        adminNote: reason || existingCached.adminNote || '',
        updatedAt: deletedAt
      });

      try {
        const activeStr = localStorage.getItem('ahk_active_completed_order');
        if (activeStr) {
          const active = JSON.parse(activeStr);
          if (String(active?.id) === idStr) {
            localStorage.setItem(
              'ahk_active_completed_order',
              JSON.stringify({
                ...active,
                status: 'Удалён продавцом',
                deletedBySeller: true,
                deleted: true,
                adminNote: reason || active.adminNote || '',
                updatedAt: deletedAt
              })
            );
          }
        }
      } catch {}

      newNotifs.push({
        id: `${idStr}_del_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        orderId: del.orderId,
        status: 'Удалён продавцом',
        deletedBySeller: true,
        adminNote: reason,
        createdAt: deletedAt,
        read: false
      });
    }

    if (snapsChanged) {
      writeSnapshots(snaps);
    }

    if (newNotifs.length > 0) {
      setNotifications((prev) => {
        const merged = [...newNotifs, ...prev].slice(0, 50);
        writeNotifications(merged);
        return merged;
      });

      const latest = newNotifs[0];
      const translate = tRef.current;
      let toastText = translate('notif_order_deleted_tpl').replace('{id}', String(latest.orderId));
      if (latest.adminNote) {
        toastText += `. ${translate('notif_reason_prefix')} ${latest.adminNote}`;
      }

      if (showToastRef.current) {
        showToastRef.current(toastText, 'warning');
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ahk_orders_updated', { detail: { fromSync: true, deleted: true } }));
      }
    }
  }, []);

  const processOrderUpdates = useCallback(
    (ordersList) => {
      if (!Array.isArray(ordersList) || ordersList.length === 0) return;

      const snaps = readSnapshots();
      let snapsChanged = false;
      const newNotifs = [];

      for (const ord of ordersList) {
        if (!ord || ord.id === undefined || ord.id === null) continue;
        const idStr = String(ord.id);
        const currentStatus = ord.status || 'Новый';
        const currentAdminNote = String(ord.adminNote || '').trim();
        const prev = snaps[idStr];

        upsertClientOrderCache(ord);

        if (!prev) {
          snaps[idStr] = {
            status: currentStatus,
            adminNote: currentAdminNote,
            deleted: Boolean(ord.deleted || ord.deletedBySeller),
            updatedAt: ord.updatedAt || ord.created_at || ''
          };
          snapsChanged = true;
          continue;
        }

        const statusChanged = prev.status !== currentStatus;
        const noteChanged = String(prev.adminNote || '').trim() !== currentAdminNote;

        if (statusChanged || noteChanged) {
          snaps[idStr] = {
            status: currentStatus,
            adminNote: currentAdminNote,
            deleted: Boolean(ord.deleted || ord.deletedBySeller),
            updatedAt: ord.updatedAt || new Date().toISOString()
          };
          snapsChanged = true;

          const notif = {
            id: `${idStr}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            orderId: ord.id,
            status: currentStatus,
            deletedBySeller: Boolean(ord.deletedBySeller),
            adminNote: currentAdminNote,
            createdAt: ord.updatedAt || new Date().toISOString(),
            read: false
          };
          newNotifs.push(notif);

          try {
            const activeStr = localStorage.getItem('ahk_active_completed_order');
            if (activeStr) {
              const active = JSON.parse(activeStr);
              if (String(active?.id) === idStr) {
                localStorage.setItem(
                  'ahk_active_completed_order',
                  JSON.stringify({ ...active, ...ord })
                );
              }
            }
          } catch {}
        }
      }

      if (snapsChanged) {
        writeSnapshots(snaps);
      }

      if (newNotifs.length > 0) {
        setNotifications((prev) => {
          const merged = [...newNotifs, ...prev].slice(0, 50);
          writeNotifications(merged);
          return merged;
        });

        const latest = newNotifs[0];
        const translate = tRef.current;
        const orderLabel = formatOrderNumber(latest.orderId);
        const statusLabel = getTranslatedOrderStatus(latest.status);
        const isCancel = isCancelledStatus(latest.status);

        let toastText = `${translate('notif_order_prefix')} ${orderLabel}: ${statusLabel}`;
        if (latest.adminNote) {
          toastText += isCancel
            ? `. ${translate('notif_reason_prefix')} ${latest.adminNote}`
            : ` — ${latest.adminNote}`;
        }

        if (showToastRef.current) {
          showToastRef.current(toastText, isCancel ? 'warning' : 'success');
        }

        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('ahk_orders_updated', { detail: { fromSync: true } }));
        }
      }
    },
    [getTranslatedOrderStatus]
  );

  const syncClientOrdersNow = useCallback(async () => {
    if (isSyncingRef.current) return;
    const ids = collectTrackedOrderIds();
    if (ids.length === 0) return;

    isSyncingRef.current = true;
    try {
      const results = await Promise.allSettled(
        ids.map(async (id) => ({ id, res: await fetchCloudOrderById(id) }))
      );

      const fetchedOrders = [];
      const deletedItems = [];

      for (const item of results) {
        if (item.status !== 'fulfilled') continue;
        const { id, res } = item.value || {};
        if (res?.order) {
          fetchedOrders.push(res.order);
        } else if (res?.deleted && res?.fromCloud) {
          deletedItems.push({
            orderId: id,
            reason: res.deletedReason || '',
            deletedAt: res.deletedAt || ''
          });
        }
      }

      if (fetchedOrders.length > 0) {
        processOrderUpdates(fetchedOrders);
      }
      if (deletedItems.length > 0) {
        handleDeletedOrders(deletedItems);
      }
    } catch (err) {
      console.warn('Client order notification sync failed:', err);
    } finally {
      isSyncingRef.current = false;
    }
  }, [collectTrackedOrderIds, processOrderUpdates, handleDeletedOrders]);

  useEffect(() => {
    syncClientOrdersNow();
    const interval = setInterval(syncClientOrdersNow, POLL_INTERVAL_MS);

    const onLocalOrderUpdate = (event) => {
      const detail = event?.detail || {};
      const ids = collectTrackedOrderIds();

      if (detail.deleted && detail.orderId && ids.includes(String(detail.orderId))) {
        handleDeletedOrders([
          {
            orderId: detail.orderId,
            reason: detail.reason || '',
            deletedAt: detail.deletedAt || new Date().toISOString()
          }
        ]);
        return;
      }

      if (ids.length === 0) return;
      const localMap = new Map(getStoredOrders().map((o) => [String(o.id), o]));
      const matched = ids.map((id) => localMap.get(String(id))).filter(Boolean);
      if (matched.length > 0) {
        processOrderUpdates(matched);
      }
    };

    window.addEventListener('ahk_orders_updated', onLocalOrderUpdate);
    return () => {
      clearInterval(interval);
      window.removeEventListener('ahk_orders_updated', onLocalOrderUpdate);
    };
  }, [syncClientOrdersNow, collectTrackedOrderIds, processOrderUpdates, handleDeletedOrders]);

  const markAsRead = useCallback((notifId) => {
    setNotifications((prev) => {
      const next = prev.map((n) => (n.id === notifId ? { ...n, read: true } : n));
      writeNotifications(next);
      return next;
    });
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      writeNotifications(next);
      return next;
    });
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    writeNotifications([]);
  }, []);

  const registerClientOrder = useCallback((order) => {
    if (!order?.id) return;
    registerClientOrderId(order.id, order);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <OrderNotificationsContext.Provider
      value={{
        notifications,
        unreadCount,
        markAsRead,
        markAllAsRead,
        clearNotifications,
        registerClientOrder,
        syncClientOrdersNow,
        getTranslatedOrderStatus
      }}
    >
      {children}
    </OrderNotificationsContext.Provider>
  );
};

export const useOrderNotifications = () => {
  const ctx = useContext(OrderNotificationsContext);
  if (!ctx) {
    throw new Error('useOrderNotifications must be used within OrderNotificationsProvider');
  }
  return ctx;
};

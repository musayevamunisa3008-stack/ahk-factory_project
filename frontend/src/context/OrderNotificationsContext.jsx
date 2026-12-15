import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import { useCart } from './CartContext';
import { useLanguage } from './LanguageContext';
import {
  fetchCloudOrderById,
  getClientOrderIds,
  registerClientOrderId,
  ORDER_SNAPSHOTS_KEY
} from '../services/cloudOrdersService';
import { getStoredOrders, filterUserOrders } from '../services/storageService';
import { formatOrderNumber, isCancelledStatus, normalizeOrderStatus } from '../utils/orderHelpers';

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

        if (!prev) {
          snaps[idStr] = {
            status: currentStatus,
            adminNote: currentAdminNote,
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
            updatedAt: ord.updatedAt || new Date().toISOString()
          };
          snapsChanged = true;

          const notif = {
            id: `${idStr}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            orderId: ord.id,
            status: currentStatus,
            adminNote: currentAdminNote,
            createdAt: ord.updatedAt || new Date().toISOString(),
            read: false
          };
          newNotifs.push(notif);

          // Sync active completed order cache if matching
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
      const results = await Promise.allSettled(ids.map((id) => fetchCloudOrderById(id)));
      const fetchedOrders = results
        .filter((r) => r.status === 'fulfilled' && r.value?.order)
        .map((r) => r.value.order);

      if (fetchedOrders.length > 0) {
        processOrderUpdates(fetchedOrders);
      }
    } catch (err) {
      console.warn('Client order notification sync failed:', err);
    } finally {
      isSyncingRef.current = false;
    }
  }, [collectTrackedOrderIds, processOrderUpdates]);

  useEffect(() => {
    // Sync immediately on mount / user change, then every 5 seconds
    syncClientOrdersNow();
    const interval = setInterval(syncClientOrdersNow, POLL_INTERVAL_MS);

    const onLocalOrderUpdate = () => {
      const ids = collectTrackedOrderIds();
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
  }, [syncClientOrdersNow, collectTrackedOrderIds, processOrderUpdates]);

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

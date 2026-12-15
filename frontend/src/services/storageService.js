import { INITIAL_PRODUCTS } from '../data/initialProducts';
import {
  TELEGRAM_BOT_TOKEN,
  TELEGRAM_CHAT_ID,
  isTelegramConfigured
} from '../config/api';
import {
  fetchCloudOrders as fetchFirebaseOrders,
  fetchCloudOrderById as fetchFirebaseOrderById,
  pushCloudOrder,
  updateCloudOrderStatus,
  deleteCloudOrder,
  registerClientOrderId,
  getClientOrderIds
} from './cloudOrdersService';
import { isActiveOrderStatus, isCancelledStatus } from '../utils/orderHelpers';

const STORAGE_KEYS = {
  PRODUCTS: 'ahk_products_db',
  ORDERS: 'ahk_orders',
  LEGACY_ORDERS: 'ahk_orders_db',
  USERS: 'ahk_users_db',
  ACTIVE_ORDER: 'ahk_active_completed_order',
  ADMIN_TOKEN: 'furniture_admin_token',
  USER_TOKEN: 'furniture_token',
  CURRENT_USER: 'furniture_user'
};

const notify = (eventName, detail = {}) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(eventName, { detail }));
  }
};

const normalizeOrder = (order) => {
  if (!order) return null;
  let parsedItems = order.items;
  if (typeof parsedItems === 'string') {
    try {
      parsedItems = JSON.parse(parsedItems);
    } catch {
      parsedItems = [];
    }
  }
  return {
    ...order,
    items: Array.isArray(parsedItems) ? parsedItems : [],
    total_price: Number(order.total_price) || 0,
    delivery_fee: Number(order.delivery_fee) || 0
  };
};

const writeOrdersCache = (orders) => {
  const clean = (Array.isArray(orders) ? orders : []).map(normalizeOrder).filter(Boolean);
  try {
    localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(clean));
    localStorage.setItem(STORAGE_KEYS.LEGACY_ORDERS, JSON.stringify(clean));
  } catch (e) {
    console.warn('Error writing orders cache:', e);
  }
  return clean;
};

const normalizeStoredProducts = (items) =>
  (Array.isArray(items) ? items : []).map((p) => ({
    ...p,
    in_stock: true,
    madeToOrder: p.madeToOrder !== false,
    productionTime: p.productionTime || '7–14 дней'
  }));

export const getStoredProducts = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return normalizeStoredProducts(parsed);
      }
    }
  } catch (e) {
    console.warn('Error reading products from storage:', e);
  }
  const defaults = normalizeStoredProducts(INITIAL_PRODUCTS);
  try {
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(defaults));
  } catch (e) {}
  return defaults;
};

export const saveStoredProducts = (products) => {
  try {
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    notify('ahk_products_updated', { count: products.length });
  } catch (e) {
    console.error('Error saving products to storage:', e);
  }
};

export const addStoredProduct = (productData) => {
  const current = getStoredProducts();
  const maxId = current.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0);
  const newProduct = {
    ...productData,
    id: maxId + 1,
    in_stock: true,
    madeToOrder: productData.madeToOrder !== false,
    productionTime: productData.productionTime || '7–14 дней',
    created_at: new Date().toISOString()
  };
  const updated = [newProduct, ...current];
  saveStoredProducts(updated);
  return newProduct;
};

export const updateStoredProduct = (id, updates) => {
  const current = getStoredProducts();
  let updatedProduct = null;
  const updated = current.map((p) => {
    if (String(p.id) === String(id)) {
      updatedProduct = { ...p, ...updates };
      return updatedProduct;
    }
    return p;
  });
  saveStoredProducts(updated);
  return updatedProduct;
};

export const deleteStoredProduct = (id) => {
  const current = getStoredProducts();
  const filtered = current.filter((p) => String(p.id) !== String(id));
  saveStoredProducts(filtered);
  return true;
};

export const toggleStoredProductStock = (id) => {
  const current = getStoredProducts();
  let newStatus = true;
  const updated = current.map((p) => {
    if (String(p.id) === String(id)) {
      newStatus = !p.in_stock;
      return { ...p, in_stock: newStatus };
    }
    return p;
  });
  saveStoredProducts(updated);
  return newStatus;
};

export const getStoredOrders = () => {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEYS.ORDERS) ||
      localStorage.getItem(STORAGE_KEYS.LEGACY_ORDERS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map(normalizeOrder).filter(Boolean);
      }
    }
  } catch (e) {
    console.warn('Error reading orders from storage:', e);
  }
  return [];
};

export const filterUserOrders = (orders, user) => {
  if (!Array.isArray(orders) || !user) return [];
  const uId = String(user.id || '');
  const uEmail = (user.email || '').toLowerCase();
  const uPhone = (user.phone || '').replace(/\D/g, '');

  return orders.filter((o) => {
    const clientIds = getClientOrderIds();
    if (clientIds.includes(String(o.id))) return true;
    if (uId && String(o.user_id) === uId) return true;
    if (uEmail && (o.user_email || '').toLowerCase() === uEmail) return true;
    if (uPhone && (o.phone || '').replace(/\D/g, '') === uPhone) return true;
    return false;
  });
};

export const getStoredUserOrders = (user) => {
  return filterUserOrders(getStoredOrders(), user);
};

export const sendTelegramOrderNotification = async (order) => {
  if (!isTelegramConfigured() || !order) return false;

  try {
    const itemsLines = (order.items || [])
      .map((item, idx) => {
        const specs = [
          item.dimensions ? `размер: ${item.dimensions}` : '',
          item.wood_finish ? `дерево: ${item.wood_finish}` : '',
          item.fabric_type &&
          !item.fabric_type.toLowerCase().includes('не требуется') &&
          !item.fabric_type.toLowerCase().includes('none')
            ? `обивка: ${item.fabric_type}`
            : '',
          item.custom_notes ? `коммент: ${item.custom_notes}` : ''
        ]
          .filter(Boolean)
          .join(', ');

        const priceFormatted = Number(item.product_price || 0).toLocaleString('ru-RU');
        return `${idx + 1}. ${item.product_title} × ${item.quantity} (${priceFormatted} сум)${
          specs ? `\n   └ ${specs}` : ''
        }`;
      })
      .join('\n');

    const totalFormatted = Number(order.total_price || 0).toLocaleString('ru-RU');
    const deliveryText =
      Number(order.delivery_fee) === 0
        ? 'Бесплатно (промокод)'
        : `${Number(order.delivery_fee || 0).toLocaleString('ru-RU')} сум`;

    const text = [
      `🪑 <b>Новый заказ #${order.id} — Ahk Factory</b>`,
      ``,
      `👤 <b>Клиент:</b> ${order.user_name || 'Покупатель'}`,
      `📞 <b>Телефон:</b> ${order.phone || '—'}`,
      `📍 <b>Адрес:</b> ${order.address || '—'}`,
      `💳 <b>Оплата:</b> ${order.payment_method || 'При получении'}`,
      order.customer_notes ? `📝 <b>Пожелания:</b> ${order.customer_notes}` : '',
      ``,
      `📦 <b>Товары:</b>`,
      itemsLines || '—',
      ``,
      `🚚 <b>Доставка:</b> ${deliveryText}`,
      `💰 <b>Итого:</b> <b>${totalFormatted} сум</b>`
    ]
      .filter((line) => line !== '')
      .join('\n');

    const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text,
        parse_mode: 'HTML'
      })
    });

    return res.ok;
  } catch (err) {
    console.warn('Telegram notification failed:', err);
    return false;
  }
};

export const createStoredOrder = (orderData, user) => {
  const allOrders = getStoredOrders();
  const orderId = Math.floor(100000 + Math.random() * 900000);
  const fullName =
    (orderData.user_name && orderData.user_name.trim()) ||
    (user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : '') ||
    'Покупатель';
  const nowIso = new Date().toISOString();

  const newOrder = {
    id: orderId,
    user_id: user?.id || `guest_${Date.now()}`,
    user_name: fullName,
    user_email: orderData.user_email || user?.email || '',
    phone: orderData.phone || user?.phone || '',
    address: orderData.address || '',
    payment_method: orderData.payment_method || 'При получении',
    customer_notes: orderData.customer_notes || '',
    logistics_notes: '',
    adminNote: orderData.adminNote || '',
    updatedAt: nowIso,
    isCustomOrder: Boolean(orderData.isCustomOrder),
    customProject: orderData.customProject || null,
    promo_code: orderData.promo_code || null,
    delivery_fee: Number(orderData.delivery_fee) || 0,
    total_price: Number(orderData.total_price) || 0,
    status: 'Новый',
    synced: false,
    _pendingSync: true,
    created_at: nowIso,
    items: Array.isArray(orderData.items)
      ? orderData.items.map((item) => ({
          product_id: item.product_id || item.id,
          product_title: item.title || item.product_title || 'Изделие',
          product_price: Number(item.price || item.product_price) || 0,
          quantity: Number(item.quantity) || 1,
          dimensions: item.custom_dimensions || item.dimensions || '',
          wood_finish: item.wood_finish || '',
          fabric_type: item.fabric_type || '',
          custom_notes: item.custom_notes || '',
          is_custom: Boolean(item.is_custom || orderData.isCustomOrder),
          madeToOrder: Boolean(item.madeToOrder),
          productionTime: item.productionTime || '',
          image_url: item.image_url || item.image || ''
        }))
      : []
  };

  const updatedOrders = [newOrder, ...allOrders];
  writeOrdersCache(updatedOrders);
  registerClientOrderId(newOrder.id, newOrder);

  try {
    if (user?.id) {
      const userOrdersKey = `ahk_user_orders_${user.id}`;
      const userOrders = filterUserOrders(updatedOrders, user);
      localStorage.setItem(userOrdersKey, JSON.stringify(userOrders));
    }
    localStorage.setItem(STORAGE_KEYS.ACTIVE_ORDER, JSON.stringify(newOrder));
    localStorage.setItem('ahk_active_order_id', String(newOrder.id));
  } catch (e) {
    console.error('Storage write error on create order:', e);
  }

  notify('ahk_orders_updated', { order: newOrder });
  return newOrder;
};

export const saveOrder = async (orderData, user) => {
  const localOrder = createStoredOrder(orderData, user);
  const cloudResult = await pushCloudOrder(localOrder);
  sendTelegramOrderNotification(cloudResult.order || localOrder).catch(() => {});
  return cloudResult;
};

export const retryOrderSync = async (order) => {
  if (!order) return { order: null, synced: false, error: 'Заказ не найден' };
  const result = await pushCloudOrder(order);
  if (result.synced) {
    notify('ahk_orders_updated', { order: result.order });
  }
  return result;
};

export const fetchCloudOrders = async () => {
  return await fetchFirebaseOrders();
};

export const fetchCloudOrderById = async (orderId) => {
  return await fetchFirebaseOrderById(orderId);
};

export const updateStoredOrderStatus = (orderId, newStatus) => {
  const allOrders = getStoredOrders();
  let updatedOrder = null;
  const updatedOrders = allOrders.map((o) => {
    if (String(o.id) === String(orderId)) {
      updatedOrder = { ...o, status: newStatus };
      return updatedOrder;
    }
    return o;
  });

  writeOrdersCache(updatedOrders);
  try {
    const activeStr = localStorage.getItem(STORAGE_KEYS.ACTIVE_ORDER);
    if (activeStr && updatedOrder) {
      const active = JSON.parse(activeStr);
      if (String(active?.id) === String(orderId)) {
        localStorage.setItem(STORAGE_KEYS.ACTIVE_ORDER, JSON.stringify(updatedOrder));
      }
    }
  } catch (e) {}

  notify('ahk_orders_updated', { orderId, status: newStatus });
  return updatedOrder;
};

export const updateOrderStatusInCloud = async (orderId, newStatus, adminNote) => {
  return await updateCloudOrderStatus(orderId, newStatus, undefined, adminNote);
};

export const updateStoredOrderLogistics = (orderId, notes) => {
  const allOrders = getStoredOrders();
  let updatedOrder = null;
  const updatedOrders = allOrders.map((o) => {
    if (String(o.id) === String(orderId)) {
      updatedOrder = { ...o, logistics_notes: notes, note: notes };
      return updatedOrder;
    }
    return o;
  });

  writeOrdersCache(updatedOrders);
  notify('ahk_orders_updated', { orderId, logistics_notes: notes });
  return updatedOrder;
};

export const updateOrderLogisticsInCloud = async (orderId, notes) => {
  return await updateCloudOrderStatus(orderId, undefined, notes);
};

export const deleteStoredOrder = (orderId) => {
  const allOrders = getStoredOrders();
  const filtered = allOrders.filter((o) => String(o.id) !== String(orderId));

  writeOrdersCache(filtered);
  try {
    const activeStr = localStorage.getItem(STORAGE_KEYS.ACTIVE_ORDER);
    if (activeStr) {
      const active = JSON.parse(activeStr);
      if (String(active?.id) === String(orderId)) {
        localStorage.removeItem(STORAGE_KEYS.ACTIVE_ORDER);
        localStorage.removeItem('ahk_active_order_id');
      }
    }
  } catch (e) {}

  notify('ahk_orders_updated', { orderId, deleted: true });
  return true;
};

export const deleteOrderInCloud = async (orderId, reason = '') => {
  return await deleteCloudOrder(orderId, reason);
};

export const getStoredUsers = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USERS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return [];
};

export const registerStoredUser = ({ first_name, last_name, email, password, phone }) => {
  const users = getStoredUsers();
  const normalizedEmail = (email || '').trim().toLowerCase();
  const exists = users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (exists) {
    const err = new Error('Пользователь с таким email уже зарегистрирован');
    err.status = 409;
    throw err;
  }

  const newUser = {
    id: `user_${Date.now()}`,
    first_name: first_name?.trim() || '',
    last_name: last_name?.trim() || '',
    email: normalizedEmail,
    phone: phone?.trim() || '',
    password: password,
    role: 'customer',
    created_at: new Date().toISOString()
  };

  const updatedUsers = [...users, newUser];
  try {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(updatedUsers));
  } catch (e) {}

  const safeUser = { ...newUser };
  delete safeUser.password;
  const token = `ahk_token_${Date.now()}`;
  return { user: safeUser, token };
};

export const loginStoredUser = (email, password) => {
  const users = getStoredUsers();
  const normalizedEmail = (email || '').trim().toLowerCase();
  const found = users.find((u) => u.email.toLowerCase() === normalizedEmail);

  if (found) {
    if (found.password && found.password !== password) {
      const err = new Error('Неверный пароль');
      err.status = 401;
      throw err;
    }
    const safeUser = { ...found };
    delete safeUser.password;
    const token = `ahk_token_${Date.now()}`;
    return { user: safeUser, token };
  }

  const newUser = {
    id: `user_${Date.now()}`,
    first_name: normalizedEmail.split('@')[0],
    last_name: '',
    email: normalizedEmail,
    phone: '',
    password: password,
    role: 'customer',
    created_at: new Date().toISOString()
  };
  users.push(newUser);
  try {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  } catch (e) {}

  const safeUser = { ...newUser };
  delete safeUser.password;
  const token = `ahk_token_${Date.now()}`;
  return { user: safeUser, token };
};

export const getComputedAdminStats = (ordersList = null) => {
  const orders = Array.isArray(ordersList) ? ordersList : getStoredOrders();
  const products = getStoredProducts();
  const users = getStoredUsers();

  const totalRevenue = orders
    .filter((o) => !isCancelledStatus(o.status))
    .reduce((sum, o) => sum + (Number(o.total_price) || 0), 0);

  const activeOrdersCount = orders.filter((o) => isActiveOrderStatus(o.status)).length;

  return {
    totalRevenue,
    totalOrders: orders.length,
    activeOrders: activeOrdersCount,
    totalProducts: products.length,
    totalCustomers: Math.max(users.length, new Set(orders.map((o) => o.phone || o.user_id)).size)
  };
};

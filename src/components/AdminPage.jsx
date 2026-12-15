import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { useCurrency } from '../context/CurrencyContext';
import { getApiUrl, resolveAssetUrl } from '../config/api';
import { BrandLogo } from './BrandLogo';
import {
  ORDER_STATUSES,
  normalizeOrderStatus,
  isCancelledStatus,
  formatOrderNumber
} from '../utils/orderHelpers';
import {
  getStoredOrders,
  fetchCloudOrders,
  updateOrderStatusInCloud,
  updateOrderLogisticsInCloud,
  deleteOrderInCloud,
  getStoredProducts,
  addStoredProduct,
  updateStoredProduct,
  deleteStoredProduct,
  toggleStoredProductStock,
  getStoredUsers,
  getComputedAdminStats
} from '../services/storageService';
import {
  ShieldCheck,
  Lock,
  LogOut,
  Package,
  Users,
  DollarSign,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
  Truck,
  PlusCircle,
  RefreshCw,
  Search,
  Save,
  FileText,
  Edit3,
  Trash2,
  UploadCloud,
  Image as ImageIcon,
  Check,
  X,
  Filter,
  Layers,
  Sparkles,
  Ruler,
  ChevronDown,
  MessageSquare
} from 'lucide-react';

const PRESET_IMAGES = [
  { key: 'admin_preset_table_walnut', label: 'Обеденный стол (Орех)', url: '/images/table-walnut.jpg' },
  { key: 'admin_preset_table_oak', label: 'Рабочий стол (Дуб)', url: '/images/table-oak.jpg' },
  { key: 'admin_preset_table_black', label: 'Стол Графит (Черный дуб)', url: '/images/table-black.jpg' },
  { key: 'admin_preset_table_bleached', label: 'Стол Скандинавия (Беленый дуб)', url: '/images/table-bleached.jpg' },
  { key: 'admin_preset_wardrobe', label: 'Гардеробный шкаф (Дуб)', url: '/images/wardrobe-oak.jpg' },
  { key: 'admin_preset_showcase', label: 'Стеллаж-витрина (Ясень / Стекло)', url: '/images/showcase-amber.jpg' },
  { key: 'admin_preset_chair', label: 'Стул с букле (Ясень)', url: '/images/chair-boucle.jpg' },
  { key: 'admin_preset_chair_leather', label: 'Кресло Клаб (Кожа)', url: '/images/chair-leather.jpg' },
  { key: 'admin_preset_chair_emerald', label: 'Полукресло Верде (Изумруд)', url: '/images/chair-emerald.jpg' },
  { key: 'admin_preset_chair_terracotta', label: 'Стул Терра (Терракота)', url: '/images/chair-terracotta.jpg' },
  { key: 'admin_preset_sofa', label: 'Модульный диван (Нордик)', url: '/images/sofa-nordic.jpg' },
  { key: 'admin_preset_door_oak', label: 'Межкомнатная дверь (Элеганс)', url: '/images/door-oak.jpg' },
  { key: 'admin_preset_door_barn', label: 'Амбарная раздвижная дверь (Брутал)', url: '/images/door-barn.jpg' }
];

const detectMobileUploadDevice = () => {
  if (typeof window === 'undefined') return false;
  return (
    window.innerWidth <= 768 ||
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '')
  );
};

export const AdminPage = ({ setActivePage, products = [], refreshProducts }) => {
  const { isAdmin: authContextIsAdmin, loginAdmin, logoutAdmin, getAdminHeaders } = useAuth();
  const { showToast } = useCart();
  const { t } = useLanguage();
  const { formatPrice } = useCurrency();
  const knownOrderIdsRef = useRef(null);
  const [isMobileDevice, setIsMobileDevice] = useState(detectMobileUploadDevice);

  useEffect(() => {
    const handleResize = () => setIsMobileDevice(detectMobileUploadDevice());
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const uploadBtnLabel = t(isMobileDevice ? 'admin_upload_file_mobile' : 'admin_upload_file');
  const uploadDropLabel = t(isMobileDevice ? 'admin_click_upload_mobile' : 'admin_click_upload');

  // Hardcoded Admin Master Password & Lockout Limits
  const ADMIN_MASTER_PASSWORD = 'Ahk123';
  const MAX_ADMIN_ATTEMPTS = 5;
  const LOCK_DURATION_MINUTES = 3;

  // Session-only Admin Authentication (sessionStorage) — direct links always require login in a new session
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(() => {
    try {
      return (
        Boolean(authContextIsAdmin) ||
        sessionStorage.getItem('ahk_admin_authenticated') === 'true' ||
        Boolean(sessionStorage.getItem('furniture_admin_token'))
      );
    } catch {
      return false;
    }
  });

  const isAdmin = isAdminAuthenticated || Boolean(authContextIsAdmin);

  const getStatusLabel = (status) => {
    const norm = normalizeOrderStatus(status);
    switch (norm) {
      case 'Новый': return t('admin_status_new');
      case 'Подтверждён': return t('admin_status_confirmed');
      case 'В производстве (под заказ)': return t('admin_status_in_progress');
      case 'Готов к доставке': return t('admin_status_ready_delivery');
      case 'Выполнен': return t('admin_status_completed');
      case 'Отменён': return t('admin_status_cancelled');
      default: return status;
    }
  };

  const getCategoryLabel = (cat) => {
    switch (cat?.toLowerCase()) {
      case 'все': return t('cat_all');
      case 'столы': return t('cat_tables');
      case 'стулья': return t('cat_chairs');
      case 'шкафы': return t('cat_wardrobes');
      case 'диваны': return t('cat_sofas');
      case 'двери': return t('cat_doors');
      case 'аксессуары': return t('cat_accessories');
      default: return cat;
    }
  };

  // Login form state - strictly NO password hints shown
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Admin Lockout & Countdown Timer states (5 attempts -> 3 min lock)
  const [isLocked, setIsLocked] = useState(false);
  const [lockUntil, setLockUntil] = useState(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [attemptsLeft, setAttemptsLeft] = useState(MAX_ADMIN_ATTEMPTS);

  // Dashboard state
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'products' | 'customers'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'custom' | ORDER_STATUSES
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [stats, setStats] = useState(null);
  const [loadingData, setLoadingData] = useState(false);
  const [firebaseStatus, setFirebaseStatus] = useState('connecting');
  const [firebaseError, setFirebaseError] = useState('');
  const [lastSyncTime, setLastSyncTime] = useState(null);
  const [orderSearch, setOrderSearch] = useState('');

  // Per-order editing states
  const [editingStatuses, setEditingStatuses] = useState({});
  const [adminNotesState, setAdminNotesState] = useState({});
  const [statusErrorState, setStatusErrorState] = useState({});
  const [statusSavingId, setStatusSavingId] = useState(null);
  const [statusSuccessId, setStatusSuccessId] = useState(null);

  const [logisticsNotesState, setLogisticsNotesState] = useState({});
  const [logisticsSavingId, setLogisticsSavingId] = useState(null);
  const [logisticsSuccessId, setLogisticsSuccessId] = useState(null);

  // Catalog Products Management state
  const [adminProducts, setAdminProducts] = useState(products);
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('все');
  const [showAddForm, setShowAddForm] = useState(false);

  // New product form
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('столы');
  const [newPrice, setNewPrice] = useState('');
  const [newOldPrice, setNewOldPrice] = useState('');
  const [newDimensions, setNewDimensions] = useState('');
  const [newMaterial, setNewMaterial] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('/images/table-walnut.jpg');
  const [newImageMode, setNewImageMode] = useState('preset'); // 'preset' | 'upload' | 'url'
  const [newInStock, setNewInStock] = useState(true);
  const [newMadeToOrder, setNewMadeToOrder] = useState(false);
  const [newProductionTime, setNewProductionTime] = useState('7–14 рабочих дней');
  const [newBadge, setNewBadge] = useState('');
  const [newIsFeatured, setNewIsFeatured] = useState(false);
  const [productSuccessMsg, setProductSuccessMsg] = useState('');
  const [productErrorMsg, setProductErrorMsg] = useState('');
  const [isSubmittingProduct, setIsSubmittingProduct] = useState(false);

  // Edit product modal state
  const [editingProduct, setEditingProduct] = useState(null);
  const [editForm, setEditForm] = useState({
    title: '',
    category: 'столы',
    price: '',
    old_price: '',
    dimensions: '',
    material: '',
    description: '',
    image_url: '',
    in_stock: true,
    madeToOrder: false,
    productionTime: '7–14 рабочих дней',
    badge: '',
    is_featured: false
  });
  const [editImageMode, setEditImageMode] = useState('preset');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editErrorMsg, setEditErrorMsg] = useState('');

  // Stock toggle and delete loading states
  const [togglingStockId, setTogglingStockId] = useState(null);
  const [deletingProductId, setDeletingProductId] = useState(null);

  useEffect(() => {
    setAdminProducts(products);
  }, [products]);

  useEffect(() => {
    if (isAdmin) {
      loadAdminData();
      const onOrdersUpdated = () => {
        const local = getStoredOrders();
        setOrders(local);
        setStats(getComputedAdminStats(local));
      };
      window.addEventListener('ahk_orders_updated', onOrdersUpdated);

      const interval = setInterval(async () => {
        const { orders: latestOrders, fromCloud, error } = await fetchCloudOrders();
        setFirebaseStatus(fromCloud ? 'connected' : 'offline');
        setFirebaseError(fromCloud ? '' : (error || 'Нет соединения с Firebase'));
        if (fromCloud) setLastSyncTime(new Date());

        if (Array.isArray(latestOrders)) {
          if (knownOrderIdsRef.current !== null) {
            const newlyArrived = latestOrders.filter(
              (o) => !knownOrderIdsRef.current.has(String(o.id))
            );
            if (newlyArrived.length > 0 && showToast) {
              const msg =
                newlyArrived.length === 1
                  ? `Новый заказ #${newlyArrived[0].id} (${newlyArrived[0].user_name || 'Покупатель'})`
                  : `Поступило новых заказов: ${newlyArrived.length}`;
              showToast(msg, 'success');
            }
          }
          knownOrderIdsRef.current = new Set(latestOrders.map((o) => String(o.id)));
          setOrders(latestOrders);
          setStats(getComputedAdminStats(latestOrders));
        }
      }, 4000);

      return () => {
        clearInterval(interval);
        window.removeEventListener('ahk_orders_updated', onOrdersUpdated);
      };
    }
  }, [isAdmin]);

  // Read local lockout settings from localStorage on initial render (5 attempts / 3 min lock)
  useEffect(() => {
    try {
      const savedLock = localStorage.getItem('ahk_admin_lock_until');
      if (savedLock) {
        const lockTime = new Date(savedLock).getTime();
        const now = Date.now();
        if (lockTime > now) {
          setIsLocked(true);
          setLockUntil(savedLock);
          setRemainingSeconds(Math.max(1, Math.ceil((lockTime - now) / 1000)));
          setAttemptsLeft(0);
          return;
        } else {
          localStorage.removeItem('ahk_admin_lock_until');
          localStorage.removeItem('ahk_admin_attempts');
        }
      }

      const savedAttempts = localStorage.getItem('ahk_admin_attempts');
      if (savedAttempts !== null) {
        const att = parseInt(savedAttempts, 10);
        if (!isNaN(att) && att >= 0 && att <= MAX_ADMIN_ATTEMPTS) {
          setAttemptsLeft(att);
        }
      }
    } catch (e) {
      console.warn('Error reading admin lockout storage:', e);
    }
  }, []);

  // Real-time Countdown Timer (updates every second, auto-unlocks when expires)
  useEffect(() => {
    if (!isLocked || !lockUntil) return;

    const updateCountdown = () => {
      const now = Date.now();
      const target = new Date(lockUntil).getTime();
      const diff = Math.max(0, Math.ceil((target - now) / 1000));
      setRemainingSeconds(diff);

      if (diff <= 0) {
        setIsLocked(false);
        setLockUntil(null);
        setLoginError('');
        setAttemptsLeft(MAX_ADMIN_ATTEMPTS);
        try {
          localStorage.removeItem('ahk_admin_lock_until');
          localStorage.removeItem('ahk_admin_attempts');
        } catch (e) {}
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [isLocked, lockUntil]);

  // Format seconds into MM:SS
  const formatCountdown = (totalSecs) => {
    const m = Math.floor(totalSecs / 60);
    const s = totalSecs % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(m)}:${pad(s)}`;
  };

  const loadAdminData = async () => {
    setLoadingData(true);
    const localOrders = getStoredOrders();
    const localUsers = getStoredUsers();
    const localProducts = getStoredProducts();

    const applyOrdersState = (ordersList) => {
      if (!Array.isArray(ordersList)) return;
      if (knownOrderIdsRef.current === null) {
        knownOrderIdsRef.current = new Set(ordersList.map((o) => String(o.id)));
      } else {
        ordersList.forEach((o) => knownOrderIdsRef.current.add(String(o.id)));
      }
      setOrders(ordersList);
      const initialStatuses = {};
      const initialAdminNotes = {};
      const initialLogistics = {};
      ordersList.forEach((o) => {
        initialStatuses[o.id] = normalizeOrderStatus(o.status || 'Новый');
        initialAdminNotes[o.id] = o.adminNote || '';
        initialLogistics[o.id] = o.logistics_notes || '';
      });
      setEditingStatuses((prev) => ({ ...initialStatuses, ...prev }));
      setAdminNotesState((prev) => ({ ...initialAdminNotes, ...prev }));
      setLogisticsNotesState((prev) => ({ ...initialLogistics, ...prev }));
      setStats(getComputedAdminStats(ordersList));
    };

    applyOrdersState(localOrders);
    setCustomers(localUsers);
    if (Array.isArray(localProducts) && localProducts.length > 0) {
      setAdminProducts(localProducts);
    }

    try {
      const { orders: cloudOrLocalOrders, fromCloud, error } = await fetchCloudOrders();
      setFirebaseStatus(fromCloud ? 'connected' : 'offline');
      setFirebaseError(fromCloud ? '' : (error || 'Нет соединения с Firebase'));
      if (fromCloud) setLastSyncTime(new Date());
      applyOrdersState(cloudOrLocalOrders);
    } catch (e) {
      setFirebaseStatus('offline');
      setFirebaseError(e?.message || 'Нет соединения с Firebase');
    } finally {
      setLoadingData(false);
    }
  };

  // Login handler with password Ahk123, 5 attempts / 3 min lockout, and sessionStorage persistence
  const handleAdminLogin = async (e) => {
    e.preventDefault();
    if (isLocked) return;
    setLoginError('');
    setLoginLoading(true);

    const inputPassword = String(password).trim();

    if (inputPassword === ADMIN_MASTER_PASSWORD) {
      let backendAdminToken = null;
      try {
        const loginRes = await fetch(getApiUrl('/api/admin/login'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: inputPassword })
        });
        const data = await loginRes.json();
        if (loginRes.ok && data.adminToken) {
          backendAdminToken = data.adminToken;
        }
      } catch (beErr) {
        console.warn('Backend login network note:', beErr.message);
      }

      const activeToken = backendAdminToken || `ahk_session_${Date.now()}`;
      try {
        sessionStorage.setItem('furniture_admin_token', activeToken);
        sessionStorage.setItem('ahk_admin_authenticated', 'true');
        localStorage.removeItem('ahk_admin_attempts');
        localStorage.removeItem('ahk_admin_lock_until');
        localStorage.removeItem('ahk_admin_block_stage');
      } catch (err) {
        console.warn('Storage error:', err);
      }

      if (loginAdmin) {
        try {
          await loginAdmin(inputPassword);
        } catch (e) {}
      }

      setIsAdminAuthenticated(true);
      setPassword('');
      setIsLocked(false);
      setLockUntil(null);
      setRemainingSeconds(0);
      setAttemptsLeft(MAX_ADMIN_ATTEMPTS);
      setLoginLoading(false);
      return;
    }

    // Wrong password: decrement attempts (max 5 -> 3 minutes lock)
    const nextAttempts = Math.max(0, attemptsLeft - 1);
    setAttemptsLeft(nextAttempts);

    if (nextAttempts <= 0) {
      const lockDate = new Date(Date.now() + LOCK_DURATION_MINUTES * 60 * 1000).toISOString();

      setIsLocked(true);
      setLockUntil(lockDate);
      setRemainingSeconds(LOCK_DURATION_MINUTES * 60);
      setAttemptsLeft(0);
      setLoginError(t('admin_locked_desc'));

      try {
        localStorage.setItem('ahk_admin_lock_until', lockDate);
        localStorage.setItem('ahk_admin_attempts', '0');
      } catch (e) {
        console.warn(e);
      }
    } else {
      setLoginError(t('admin_attempts_left').replace('{count}', String(nextAttempts)));
      try {
        localStorage.setItem('ahk_admin_attempts', String(nextAttempts));
      } catch (e) {
        console.warn(e);
      }
    }

    setLoginLoading(false);
  };

  // Logout handler: clears sessionStorage state
  const handleAdminLogout = () => {
    try {
      sessionStorage.removeItem('ahk_admin_authenticated');
      sessionStorage.removeItem('furniture_admin_token');
      localStorage.removeItem('ahk_admin_authenticated');
      localStorage.removeItem('furniture_admin_token');
    } catch (e) {
      console.warn(e);
    }
    setIsAdminAuthenticated(false);
    if (logoutAdmin) logoutAdmin();
  };

  // Save Order Status + adminNote + updatedAt to Firebase & LocalStorage
  const handleSaveOrderStatus = async (orderId) => {
    const targetStatus = editingStatuses[orderId];
    if (!targetStatus) return;

    const noteValue = String(adminNotesState[orderId] ?? '').trim();
    if (isCancelledStatus(targetStatus) && !noteValue) {
      setStatusErrorState((prev) => ({ ...prev, [orderId]: t('admin_note_required_cancel') }));
      if (showToast) showToast(t('admin_note_required_cancel'), 'warning');
      return;
    }

    setStatusErrorState((prev) => ({ ...prev, [orderId]: '' }));
    setStatusSavingId(orderId);
    try {
      const updated = await updateOrderStatusInCloud(orderId, targetStatus, noteValue);
      const updatedAt = updated?.updatedAt || new Date().toISOString();
      setOrders((prev) => {
        const next = prev.map((o) =>
          o.id === orderId ? { ...o, status: targetStatus, adminNote: noteValue, updatedAt } : o
        );
        setStats(getComputedAdminStats(next));
        return next;
      });
      setStatusSuccessId(orderId);
      setTimeout(() => setStatusSuccessId(null), 3000);
      if (showToast) showToast(`${t('notif_order_prefix')} ${formatOrderNumber(orderId)}: ${getStatusLabel(targetStatus)}`, 'success');
    } catch (e) {
      console.error('Failed to update status:', e);
    } finally {
      setStatusSavingId(null);
    }
  };

  // Delete / Archive Order without window.confirm (Inline luxury UI confirmation)
  const [deletingOrderId, setDeletingOrderId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const handleExecuteDelete = async (orderId) => {
    setDeletingOrderId(orderId);
    try {
      await deleteOrderInCloud(orderId);
      if (knownOrderIdsRef.current) {
        knownOrderIdsRef.current.delete(String(orderId));
      }
      setOrders(prev => {
        const next = prev.filter(o => o.id !== orderId);
        setStats(getComputedAdminStats(next));
        return next;
      });
      setConfirmDeleteId(null);
      if (showToast) showToast(`Заказ #${orderId} удалён`, 'info');
    } catch (e) {
      console.error('Failed to delete order:', e);
    } finally {
      setDeletingOrderId(null);
    }
  };

  // Save Logistics Notes to Firebase & LocalStorage
  const handleSaveLogisticsNotes = async (orderId) => {
    const notes = logisticsNotesState[orderId] || '';
    setLogisticsSavingId(orderId);

    try {
      await updateOrderLogisticsInCloud(orderId, notes);
      setOrders(prev =>
        prev.map(o => (o.id === orderId ? { ...o, logistics_notes: notes } : o))
      );
      setLogisticsSuccessId(orderId);
      setTimeout(() => setLogisticsSuccessId(null), 3000);
    } catch (e) {
      console.error('Failed to update logistics notes:', e);
    } finally {
      setLogisticsSavingId(null);
    }
  };

  // Handle Image File Upload (converts local file to base64 Data URL)
  const handleFileUpload = (e, target = 'new') => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 8 * 1024 * 1024) {
      alert('Пожалуйста, выберите изображение размером до 8 МБ');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (target === 'new') {
        setNewImageUrl(reader.result);
      } else {
        setEditForm(prev => ({ ...prev, image_url: reader.result }));
      }
    };
    reader.readAsDataURL(file);
  };

  // Add Product to Catalog (LocalStorage + API)
  const handleAddProduct = async (e) => {
    e.preventDefault();
    setIsSubmittingProduct(true);
    setProductErrorMsg('');
    setProductSuccessMsg('');

    try {
      const payload = {
        title: newTitle.trim(),
        category: newCategory.toLowerCase(),
        price: Number(newPrice),
        old_price: newOldPrice ? Number(newOldPrice) : null,
        dimensions: newDimensions.trim(),
        material: newMaterial.trim(),
        description: newDescription.trim(),
        image_url: newImageUrl || (
          newCategory === 'столы' ? '/images/table-walnut.jpg' :
          newCategory === 'шкафы' ? '/images/wardrobe-oak.jpg' :
          newCategory === 'стулья' ? '/images/chair-boucle.jpg' :
          newCategory === 'диваны' ? '/images/chair-lounge.jpg' :
          '/images/door-oak.jpg'
        ),
        in_stock: Boolean(newInStock),
        madeToOrder: Boolean(newMadeToOrder),
        productionTime: newProductionTime.trim() || (newMadeToOrder ? '7–14 рабочих дней' : ''),
        badge: newBadge.trim() || null,
        is_featured: Boolean(newIsFeatured)
      };

      // 1. Add locally
      const createdProduct = addStoredProduct(payload);
      setProductSuccessMsg(t('admin_product_added'));
      setAdminProducts(prev => [createdProduct, ...prev.filter(p => p.id !== createdProduct.id)]);
      if (refreshProducts) refreshProducts();

      // Reset form
      setNewTitle('');
      setNewPrice('');
      setNewOldPrice('');
      setNewDimensions('');
      setNewMaterial('');
      setNewDescription('');
      setNewImageUrl('/images/table-walnut.jpg');
      setNewBadge('');
      setNewIsFeatured(false);
      setNewInStock(true);
      setNewMadeToOrder(false);
      setNewProductionTime('7–14 рабочих дней');
      setShowAddForm(false);
      setTimeout(() => setProductSuccessMsg(''), 4500);

      // 2. Sync with backend if available
      await fetch(getApiUrl('/api/admin/products'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAdminHeaders()
        },
        body: JSON.stringify(payload)
      }).catch(() => {});
    } catch (e) {
      console.error('Failed to add product:', e);
      setProductErrorMsg('Ошибка при сохранении изделия');
    } finally {
      setIsSubmittingProduct(false);
    }
  };

  // Live Toggle In-Stock Status (LocalStorage + API)
  const handleToggleInStock = async (product) => {
    const nextStatus = !product.in_stock;
    setTogglingStockId(product.id);

    // 1. Toggle locally
    toggleStoredProductStock(product.id);
    setAdminProducts(prev =>
      prev.map(p => (p.id === product.id ? { ...p, in_stock: nextStatus } : p))
    );
    if (refreshProducts) refreshProducts();

    try {
      await fetch(getApiUrl(`/api/admin/products/${product.id}`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...getAdminHeaders()
        },
        body: JSON.stringify({ in_stock: nextStatus })
      }).catch(() => {});
    } finally {
      setTogglingStockId(null);
    }
  };

  // Open Edit Product Modal
  const handleOpenEditModal = (product) => {
    setEditingProduct(product);
    setEditForm({
      title: product.title || '',
      category: product.category || 'столы',
      price: product.price || '',
      old_price: product.old_price || '',
      dimensions: product.dimensions || '',
      material: product.material || '',
      description: product.description || '',
      image_url: product.image_url || '',
      in_stock: product.in_stock !== false,
      madeToOrder: Boolean(product.madeToOrder),
      productionTime: product.productionTime || '7–14 рабочих дней',
      badge: product.badge || '',
      is_featured: Boolean(product.is_featured)
    });
    setEditImageMode('url');
    setEditErrorMsg('');
  };

  // Save Edited Product (LocalStorage + API)
  const handleSaveEditProduct = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;
    setIsSavingEdit(true);
    setEditErrorMsg('');

    try {
      const payload = {
        title: editForm.title.trim(),
        category: editForm.category.toLowerCase(),
        price: Number(editForm.price),
        old_price: editForm.old_price ? Number(editForm.old_price) : null,
        dimensions: editForm.dimensions.trim(),
        material: editForm.material.trim(),
        description: editForm.description.trim(),
        image_url: editForm.image_url.trim(),
        in_stock: Boolean(editForm.in_stock),
        madeToOrder: Boolean(editForm.madeToOrder),
        productionTime: editForm.productionTime.trim() || (editForm.madeToOrder ? '7–14 рабочих дней' : ''),
        badge: editForm.badge.trim() || null,
        is_featured: Boolean(editForm.is_featured)
      };

      // 1. Update locally
      const updated = updateStoredProduct(editingProduct.id, payload);
      setAdminProducts(prev =>
        prev.map(p => (p.id === editingProduct.id ? (updated || { ...p, ...payload }) : p))
      );
      if (refreshProducts) refreshProducts();
      setEditingProduct(null);

      // 2. Sync with backend if available
      await fetch(getApiUrl(`/api/admin/products/${editingProduct.id}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...getAdminHeaders()
        },
        body: JSON.stringify(payload)
      }).catch(() => {});
    } catch (err) {
      console.error('Failed to save edited product:', err);
      setEditErrorMsg('Ошибка при обновлении данных товара');
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Delete Product from Catalog (LocalStorage + API)
  const handleDeleteProduct = async (product) => {
    const promptText = (t('admin_delete_prompt') || 'Вы действительно хотите удалить «{title}» из каталога и базы данных?\nТовар сразу исчезнет с витрины магазина.')
      .replace('{title}', product.title);
    const confirmed = window.confirm(promptText);
    if (!confirmed) return;

    setDeletingProductId(product.id);
    try {
      // 1. Delete locally
      deleteStoredProduct(product.id);
      setAdminProducts(prev => prev.filter(p => p.id !== product.id));
      if (refreshProducts) refreshProducts();

      // 2. Sync with backend if available
      await fetch(getApiUrl(`/api/admin/products/${product.id}`), {
        method: 'DELETE',
        headers: getAdminHeaders()
      }).catch(() => {});
    } catch (err) {
      console.error('Failed to delete product:', err);
    } finally {
      setDeletingProductId(null);
    }
  };

  // Filtered products in Admin
  const filteredAdminProducts = adminProducts.filter(p => {
    if (productCategoryFilter !== 'все' && p.category.toLowerCase() !== productCategoryFilter.toLowerCase()) {
      return false;
    }
    if (productSearch) {
      const q = productSearch.toLowerCase();
      const match =
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.material && p.material.toLowerCase().includes(q)) ||
        (p.dimensions && p.dimensions.toLowerCase().includes(q)) ||
        String(p.id).includes(q);
      if (!match) return false;
    }
    return true;
  });

  // Filtered orders by status & search
  const filteredOrders = orders.filter(o => {
    const normStatus = normalizeOrderStatus(o.status || 'Новый');
    const isCustom = Boolean(o.isCustomOrder || o.items?.some((it) => it.is_custom));

    if (statusFilter === 'custom') {
      if (!isCustom) return false;
    } else if (statusFilter !== 'all' && normStatus !== statusFilter) {
      return false;
    }

    if (orderSearch) {
      const q = orderSearch.toLowerCase();
      const match =
        (o.user_name && o.user_name.toLowerCase().includes(q)) ||
        (o.user_email && o.user_email.toLowerCase().includes(q)) ||
        (o.phone && o.phone.toLowerCase().includes(q)) ||
        (o.adminNote && o.adminNote.toLowerCase().includes(q)) ||
        (o.items_summary && o.items_summary.toLowerCase().includes(q)) ||
        String(o.id).includes(q);
      if (!match) return false;
    }
    return true;
  });

  const statusOptions = ORDER_STATUSES;

  // Status badge styling helper
  const renderStatusBadge = (status) => {
    const norm = normalizeOrderStatus(status);
    const label = getStatusLabel(norm);
    switch (norm) {
      case 'Новый':
        return <span className="badge-pill badge-blue">{label}</span>;
      case 'Подтверждён':
        return (
          <span className="badge-pill" style={{ background: 'rgba(167, 139, 250, 0.2)', color: '#C4B5FD', border: '1px solid rgba(167, 139, 250, 0.4)' }}>
            {label}
          </span>
        );
      case 'В производстве (под заказ)':
        return <span className="badge-pill badge-gold">{label}</span>;
      case 'Готов к доставке':
        return (
          <span className="badge-pill" style={{ background: 'rgba(96, 165, 250, 0.2)', color: '#93C5FD', border: '1px solid rgba(96, 165, 250, 0.4)' }}>
            {label}
          </span>
        );
      case 'Выполнен':
        return <span className="badge-pill badge-green">{label}</span>;
      case 'Отменён':
        return (
          <span className="badge-pill" style={{ background: 'rgba(248, 113, 113, 0.2)', color: '#F87171', border: '1px solid rgba(248, 113, 113, 0.4)' }}>
            {label}
          </span>
        );
      default:
        return <span className="badge-pill">{label}</span>;
    }
  };

  // ========================================================
  // 1. SECURE LOGIN SCREEN (sessionStorage, 5 attempts -> 3 min lock)
  // ========================================================
  if (!isAdmin) {
    return (
      <div style={{ padding: '60px 0', minHeight: '80vh', display: 'flex', alignItems: 'center' }}>
        <div className="container" style={{ maxWidth: '440px' }}>
          <div
            className="glass-card animate-fade-in"
            style={{
              padding: '38px 28px',
              textAlign: 'center',
              border: '1px solid var(--border-accent)',
              boxShadow: '0 12px 50px rgba(0,0,0,0.7), var(--shadow-glow)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '18px' }}>
              <BrandLogo size={68} showText={false} />
            </div>

            <h1
              className="serif-title"
              style={{ fontSize: '24px', color: 'var(--text-heading)', marginBottom: '8px', fontWeight: '600' }}
            >
              {t('admin_gate_title')}
            </h1>

            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.5', marginBottom: '20px' }}>
              {t('admin_gate_desc')}
            </p>

            {/* Locked Countdown Timer Banner */}
            {isLocked ? (
              <div
                style={{
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  borderRadius: '16px',
                  padding: '20px 16px',
                  marginBottom: '24px',
                  boxShadow: '0 8px 30px rgba(239, 68, 68, 0.15)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', color: '#FCA5A5', marginBottom: '6px' }}>
                  <AlertCircle size={18} />
                  <span style={{ fontSize: '14px', fontWeight: '700' }}>
                    {t('admin_locked_title')}
                  </span>
                </div>

                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '14px' }}>
                  {t('admin_locked_desc')}
                </div>

                <div
                  style={{
                    fontSize: '42px',
                    fontWeight: '800',
                    fontFamily: 'monospace',
                    color: '#F87171',
                    letterSpacing: '0.08em',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px',
                    background: 'rgba(0, 0, 0, 0.3)',
                    padding: '10px 16px',
                    borderRadius: '10px',
                    border: '1px solid rgba(239, 68, 68, 0.2)'
                  }}
                >
                  <Clock size={26} />
                  <span>{formatCountdown(remainingSeconds)}</span>
                </div>

                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '12px' }}>
                  {t('admin_locked_auto_unlock')}
                </div>
              </div>
            ) : (
              <>
                {attemptsLeft < MAX_ADMIN_ATTEMPTS && attemptsLeft > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      fontSize: '12px',
                      color: '#F59E0B',
                      background: 'rgba(245, 158, 11, 0.12)',
                      border: '1px solid rgba(245, 158, 11, 0.3)',
                      borderRadius: '8px',
                      padding: '8px 12px',
                      marginBottom: '16px'
                    }}
                  >
                    <AlertCircle size={15} />
                    <span>{t('admin_attempts_left').replace('{count}', String(attemptsLeft))}</span>
                  </div>
                )}

                {loginError && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '12px',
                      background: 'rgba(248, 113, 113, 0.12)',
                      border: '1px solid rgba(248, 113, 113, 0.3)',
                      borderRadius: 'var(--radius-sm)',
                      color: '#F87171',
                      fontSize: '13px',
                      marginBottom: '18px',
                      textAlign: 'left'
                    }}
                  >
                    <AlertCircle size={18} style={{ flexShrink: 0 }} />
                    <span>{loginError}</span>
                  </div>
                )}
              </>
            )}

            <form onSubmit={handleAdminLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <input
                  type="password"
                  required
                  autoFocus={!isLocked}
                  disabled={isLocked}
                  placeholder={isLocked ? `${t('admin_locked_btn')} (${formatCountdown(remainingSeconds)})` : t('admin_pass_placeholder')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field"
                  style={{
                    textAlign: 'center',
                    letterSpacing: '0.15em',
                    fontSize: '16px',
                    opacity: isLocked ? 0.5 : 1,
                    cursor: isLocked ? 'not-allowed' : 'text'
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={loginLoading || isLocked}
                className="btn-primary"
                style={{
                  width: '100%',
                  padding: '14px',
                  opacity: isLocked ? 0.6 : 1,
                  cursor: isLocked ? 'not-allowed' : 'pointer'
                }}
              >
                {isLocked ? (
                  <>
                    <Lock size={16} />
                    <span>{t('admin_locked_btn')} ({formatCountdown(remainingSeconds)})</span>
                  </>
                ) : (
                  <>
                    <Lock size={16} />
                    <span>{loginLoading ? '...' : t('admin_login_btn')}</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ========================================================
  // 2. AUTHENTICATED DASHBOARD
  // ========================================================
  return (
    <div style={{ padding: '40px 0 80px 0' }}>
      <div className="container">
        {/* Top Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '32px',
            flexWrap: 'wrap',
            gap: '16px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <BrandLogo size={46} showText={false} />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                <span className="badge-pill badge-green">{t('admin_badge')}</span>
              <span
                className="badge-pill"
                title={firebaseError || 'Firebase Realtime Database'}
                style={{
                  background:
                    firebaseStatus === 'connected'
                      ? 'rgba(52, 211, 153, 0.14)'
                      : firebaseStatus === 'offline'
                      ? 'rgba(251, 191, 36, 0.16)'
                      : 'rgba(96, 165, 250, 0.16)',
                  color:
                    firebaseStatus === 'connected'
                      ? '#34D399'
                      : firebaseStatus === 'offline'
                      ? '#FBBF24'
                      : '#60A5FA',
                  border: '1px solid currentColor',
                  fontSize: '10px',
                  padding: '3px 9px'
                }}
              >
                {firebaseStatus === 'connected'
                  ? `● Firebase подключен${lastSyncTime ? ` • ${lastSyncTime.toLocaleTimeString('ru-RU')}` : ''}`
                  : firebaseStatus === 'offline'
                  ? '▲ Офлайн-кэш (нет ответа от Firebase)'
                  : '◌ Подключение к Firebase...'}
              </span>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{t('admin_system_title')}</span>
            </div>
            <h1 className="serif-title" style={{ fontSize: 'clamp(22px, 4vw, 36px)', color: 'var(--text-heading)' }}>
              {t('admin_title')}
            </h1>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={loadAdminData}
              title={t('admin_refresh_btn')}
              className="btn-icon"
              style={{ width: '40px', height: '40px' }}
            >
              <RefreshCw size={16} />
            </button>
            <button
              onClick={handleAdminLogout}
              className="btn-secondary"
              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', color: '#F87171' }}
            >
              <LogOut size={16} />
              <span>{t('nav_logout')}</span>
            </button>
          </div>
        </div>

        {/* Metric Cards with Active Currency (dynamically recalculated from current orders) */}
        {(() => {
          const totalOrdersCount = orders.length;
          const totalRevenueAmount = orders.reduce((sum, o) => sum + (Number(o.total_price) || 0), 0);
          const totalBuyersCount = customers.length || (stats?.totalUsers || 0);
          const averageCheckAmount = totalOrdersCount > 0 ? Math.round(totalRevenueAmount / totalOrdersCount) : 0;

          return (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: '12px',
                marginBottom: '28px'
              }}
            >
              <div className="glass-card" style={{ padding: '22px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', marginBottom: '10px' }}>
                  <span style={{ fontSize: '13px', fontWeight: '600' }}>{t('admin_rev')}</span>
                  <DollarSign size={20} color="var(--wood-light)" />
                </div>
                <div style={{ fontSize: '24px', fontWeight: '800', color: 'var(--wood-light)', fontFamily: 'var(--font-heading)' }}>
                  {formatPrice(totalRevenueAmount)}
                </div>
                <div style={{ fontSize: '12px', color: '#34D399', marginTop: '6px' }}>
                  {t('admin_rev_sub')}
                </div>
              </div>

              <div className="glass-card" style={{ padding: '22px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', marginBottom: '10px' }}>
                  <span style={{ fontSize: '13px', fontWeight: '600' }}>{t('admin_orders_count')}</span>
                  <Package size={20} color="#60A5FA" />
                </div>
                <div style={{ fontSize: '22px', fontWeight: '800', color: 'var(--text-heading)', fontFamily: 'var(--font-heading)' }}>
                  {totalOrdersCount}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>
                  {t('admin_orders_sub')}
                </div>
              </div>

              <div className="glass-card" style={{ padding: '22px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', marginBottom: '10px' }}>
                  <span style={{ fontSize: '13px', fontWeight: '600' }}>{t('admin_buyers_count')}</span>
                  <Users size={20} color="#34D399" />
                </div>
                <div style={{ fontSize: '22px', fontWeight: '800', color: 'var(--text-heading)', fontFamily: 'var(--font-heading)' }}>
                  {totalBuyersCount}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>
                  {t('admin_users_sub')}
                </div>
              </div>

              <div className="glass-card" style={{ padding: '22px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-muted)', marginBottom: '10px' }}>
                  <span style={{ fontSize: '13px', fontWeight: '600' }}>{t('admin_avg_check')}</span>
                  <TrendingUp size={20} color="var(--wood-warm)" />
                </div>
                <div style={{ fontSize: '22px', fontWeight: '800', color: 'var(--text-heading)', fontFamily: 'var(--font-heading)' }}>
                  {formatPrice(averageCheckAmount)}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>
                  {t('admin_avg_sub')}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Tab Navigation */}
        <div
          style={{
            display: 'flex',
            gap: '12px',
            marginBottom: '28px',
            borderBottom: '1px solid var(--border-subtle)',
            paddingBottom: '12px',
            flexWrap: 'wrap'
          }}
        >
          <button
            onClick={() => setActiveTab('orders')}
            style={{
              padding: '10px 20px',
              borderRadius: 'var(--radius-md)',
              background: activeTab === 'orders' ? 'var(--wood-warm)' : 'rgba(255, 255, 255, 0.04)',
              color: activeTab === 'orders' ? '#0C0D0F' : 'var(--text-secondary)',
              fontWeight: '700',
              fontSize: '14px',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <Package size={16} />
            <span>{t('admin_tab_orders')} ({orders.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('products')}
            style={{
              padding: '10px 20px',
              borderRadius: 'var(--radius-md)',
              background: activeTab === 'products' ? 'var(--wood-warm)' : 'rgba(255, 255, 255, 0.04)',
              color: activeTab === 'products' ? '#0C0D0F' : 'var(--text-secondary)',
              fontWeight: '700',
              fontSize: '14px',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <Layers size={16} />
            <span>{t('admin_tab_products')} ({adminProducts.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('customers')}
            style={{
              padding: '10px 20px',
              borderRadius: 'var(--radius-md)',
              background: activeTab === 'customers' ? 'var(--wood-warm)' : 'rgba(255, 255, 255, 0.04)',
              color: activeTab === 'customers' ? '#0C0D0F' : 'var(--text-secondary)',
              fontWeight: '700',
              fontSize: '14px',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <Users size={16} />
            <span>{t('admin_tab_customers')} ({customers.length})</span>
          </button>
        </div>

        {/* ======================================================== */}
        {/* TAB 1: ORDERS & WHO BOUGHT WHAT + LOGISTICS NOTES */}
        {/* ======================================================== */}
        {activeTab === 'orders' && (
          <div>
            {/* Search and Status Filters Strip */}
            <div style={{ marginBottom: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: '1 1 300px' }}>
                  <Search size={18} color="var(--text-muted)" style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    placeholder={t('admin_search_order_placeholder')}
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    className="input-field"
                    style={{ paddingLeft: '44px' }}
                  />
                </div>
              </div>

              {/* Status Filter Tabs (Requirement 4) */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflowX: 'auto', paddingBottom: '6px' }}>
                <button
                  onClick={() => setStatusFilter('all')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 'var(--radius-full)',
                    background: statusFilter === 'all' ? 'var(--wood-warm)' : 'rgba(255, 255, 255, 0.05)',
                    color: statusFilter === 'all' ? '#0C0D0F' : 'var(--text-secondary)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '13px',
                    fontWeight: statusFilter === 'all' ? '700' : '500',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {t('admin_filter_all')} ({orders.length})
                </button>

                {statusOptions.map((st) => {
                  const count = orders.filter(o => normalizeOrderStatus(o.status || 'Новый') === st).length;
                  const isSelected = statusFilter === st;
                  return (
                    <button
                      key={st}
                      onClick={() => setStatusFilter(st)}
                      style={{
                        padding: '6px 14px',
                        borderRadius: 'var(--radius-full)',
                        background: isSelected ? 'var(--wood-warm)' : 'rgba(255, 255, 255, 0.05)',
                        color: isSelected ? '#0C0D0F' : 'var(--text-secondary)',
                        border: '1px solid var(--border-subtle)',
                        fontSize: '13px',
                        fontWeight: isSelected ? '700' : '500',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <span>{getStatusLabel(st)}</span>
                      <span style={{ fontSize: '11px', opacity: 0.8 }}>({count})</span>
                    </button>
                  );
                })}

                <button
                  onClick={() => setStatusFilter('custom')}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 'var(--radius-full)',
                    background: statusFilter === 'custom' ? 'var(--wood-warm)' : 'rgba(200, 155, 109, 0.12)',
                    color: statusFilter === 'custom' ? '#0C0D0F' : 'var(--wood-light)',
                    border: '1px solid var(--border-accent)',
                    fontSize: '13px',
                    fontWeight: statusFilter === 'custom' ? '700' : '600',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Sparkles size={13} />
                  <span>{t('admin_filter_custom')} ({orders.filter(o => o.isCustomOrder || o.items?.some(it => it.is_custom)).length})</span>
                </button>
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="glass-card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                {t('admin_empty_orders')}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
                {filteredOrders.map((order) => {
                  const currentEditStatus = editingStatuses[order.id] || normalizeOrderStatus(order.status || 'Новый');
                  const currentAdminNote = adminNotesState[order.id] ?? (order.adminNote || '');
                  const statusError = statusErrorState[order.id] || '';
                  const isCancelSelected = isCancelledStatus(currentEditStatus);
                  const isCustomOrderCard = Boolean(order.isCustomOrder || order.items?.some((it) => it.is_custom));
                  const currentLogistics = logisticsNotesState[order.id] ?? (order.logistics_notes || '');
                  const isSavingStatus = statusSavingId === order.id;
                  const isSavedStatus = statusSuccessId === order.id;
                  const isSavingLogistics = logisticsSavingId === order.id;
                  const isSavedLogistics = logisticsSuccessId === order.id;

                  return (
                    <div
                      key={order.id}
                      className="glass-card"
                      style={{
                        padding: '22px 20px',
                        border: '1px solid var(--border-accent)'
                      }}
                    >
                      {/* Top Buyer Banner */}
                      <div
                        style={{
                          background: 'linear-gradient(90deg, rgba(200, 155, 109, 0.16) 0%, rgba(200, 155, 109, 0.04) 100%)',
                          border: '1px solid var(--border-accent)',
                          borderRadius: 'var(--radius-md)',
                          padding: '14px 18px',
                          marginBottom: '18px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '12px'
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '16px', fontWeight: '800', color: 'var(--text-heading)' }}>
                              {order.admin_quick_summary || `${order.user_name || 'Покупатель'} • ${formatOrderNumber(order.id)}`}
                            </span>
                            {isCustomOrderCard && (
                              <span
                                className="badge-pill"
                                style={{
                                  background: 'rgba(158, 11, 15, 0.85)',
                                  color: '#FFFFFF',
                                  border: '1px solid rgba(255,255,255,0.2)',
                                  fontSize: '10px',
                                  padding: '2px 8px'
                                }}
                              >
                                <Sparkles size={11} />
                                {t('admin_custom_order_badge')}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                            {t('admin_customer_label')} <strong style={{ color: 'var(--text-heading)' }}>{order.user_name}</strong>
                            {order.user_email ? ` • ${order.user_email}` : ''} • {order.phone}
                          </div>
                        </div>

                        {/* Order ID & Badge */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                            {formatOrderNumber(order.id)}
                          </span>
                          {renderStatusBadge(order.status)}
                        </div>
                      </div>

                      {/* Custom Project Specifications (when isCustomOrder) */}
                      {order.isCustomOrder && order.customProject && (
                        <div
                          style={{
                            background: 'rgba(158, 11, 15, 0.08)',
                            border: '1px solid rgba(200, 155, 109, 0.35)',
                            borderRadius: 'var(--radius-sm)',
                            padding: '12px 14px',
                            marginBottom: '16px',
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '12px'
                          }}
                        >
                          <div style={{ fontSize: '13px', color: 'var(--text-primary)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div style={{ fontWeight: '700', color: 'var(--wood-light)' }}>
                              ✨ {t('admin_custom_order_badge')}: {order.customProject.productTypeLabel || order.customProject.productType}
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                              <span>🪵 {t('custom_field_wood')}: <strong>{order.customProject.woodSpeciesLabel || order.customProject.woodSpecies}</strong></span>
                              <span>🎨 {t('custom_field_resin')}: <strong>{order.customProject.resinEffectLabel || order.customProject.resinEffect}</strong></span>
                              <span>📏 {t('custom_field_dims')}: <strong>{order.customProject.dimensionsText}</strong></span>
                            </div>
                          </div>
                          {order.customProject.referencePhoto && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              {order.customProject.referencePhoto.startsWith('data:') ||
                              /\.(png|jpe?g|webp|gif)(\?|$)/i.test(order.customProject.referencePhoto) ? (
                                <a href={order.customProject.referencePhoto} target="_blank" rel="noopener noreferrer">
                                  <img
                                    src={order.customProject.referencePhoto}
                                    alt="Reference"
                                    style={{ width: '64px', height: '48px', borderRadius: '6px', objectFit: 'cover', border: '1px solid var(--border-accent)' }}
                                  />
                                </a>
                              ) : (
                                <a
                                  href={order.customProject.referencePhoto}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{ fontSize: '12px', color: 'var(--wood-light)', textDecoration: 'underline' }}
                                >
                                  {t('custom_field_ref')} ↗
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Status Selector + Admin Note for Client + Save Button */}
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '12px',
                          background: 'rgba(255, 255, 255, 0.03)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 'var(--radius-sm)',
                          padding: '12px 16px',
                          marginBottom: '16px'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)' }}>
                            {t('admin_change_status')}
                          </span>

                          <select
                            value={currentEditStatus}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditingStatuses(prev => ({ ...prev, [order.id]: val }));
                              setStatusErrorState(prev => ({ ...prev, [order.id]: '' }));
                            }}
                            className="input-field"
                            style={{
                              padding: '8px 14px',
                              width: 'auto',
                              fontSize: '13px',
                              fontWeight: '600',
                              backgroundColor: 'var(--bg-elevated)',
                              cursor: 'pointer'
                            }}
                          >
                            {statusOptions.map(st => (
                              <option key={st} value={st}>{getStatusLabel(st)}</option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => handleSaveOrderStatus(order.id)}
                            disabled={isSavingStatus}
                            className="btn-primary"
                            style={{
                              padding: '8px 18px',
                              fontSize: '13px',
                              gap: '6px'
                            }}
                          >
                            <Save size={14} />
                            <span>{isSavingStatus ? t('admin_saving') : t('admin_status_save_btn')}</span>
                          </button>

                          {isSavedStatus && (
                            <span style={{ color: '#34D399', fontSize: '13px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <CheckCircle2 size={16} />
                              {t('admin_status_saved')}
                            </span>
                          )}

                        {/* Delete Order Button with Inline Luxury Confirmation (No window.confirm) */}
                        {confirmDeleteId === order.id ? (
                          <div
                            style={{
                              marginLeft: 'auto',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '8px',
                              background: 'rgba(239, 68, 68, 0.15)',
                              border: '1px solid rgba(239, 68, 68, 0.45)',
                              padding: '5px 12px',
                              borderRadius: 'var(--radius-sm)'
                            }}
                          >
                            <span style={{ fontSize: '12px', color: '#FCA5A5', fontWeight: '600' }}>
                              Удалить #{order.id}?
                            </span>
                            <button
                              type="button"
                              onClick={() => handleExecuteDelete(order.id)}
                              disabled={deletingOrderId === order.id}
                              style={{
                                background: '#DC2626',
                                color: '#FFFFFF',
                                border: 'none',
                                borderRadius: '4px',
                                padding: '5px 12px',
                                fontSize: '11px',
                                fontWeight: '700',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                            >
                              <Trash2 size={12} />
                              <span>{deletingOrderId === order.id ? '...' : 'Да'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              disabled={deletingOrderId === order.id}
                              style={{
                                background: 'rgba(255, 255, 255, 0.08)',
                                color: 'var(--text-secondary)',
                                border: '1px solid var(--border-subtle)',
                                borderRadius: '4px',
                                padding: '5px 10px',
                                fontSize: '11px',
                                fontWeight: '600',
                                cursor: 'pointer'
                              }}
                            >
                              Отмена
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(order.id)}
                            title="Удалить заказ из базы данных"
                            style={{
                              marginLeft: 'auto',
                              background: 'rgba(239, 68, 68, 0.12)',
                              border: '1px solid rgba(239, 68, 68, 0.35)',
                              color: '#FCA5A5',
                              padding: '8px 16px',
                              borderRadius: 'var(--radius-sm)',
                              fontSize: '13px',
                              fontWeight: '600',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              transition: 'all 0.2s ease'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.22)';
                              e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.6)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.12)';
                              e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.35)';
                            }}
                          >
                            <Trash2 size={14} />
                            <span>Удалить заказ</span>
                          </button>
                        )}
                        </div>

                        {/* Admin Comment / Reason for Client */}
                        <div>
                          <label
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              fontSize: '12px',
                              fontWeight: '600',
                              color: isCancelSelected ? '#FCA5A5' : 'var(--wood-light)',
                              marginBottom: '6px'
                            }}
                          >
                            <MessageSquare size={14} />
                            <span>
                              {t('admin_note_label')}
                              {isCancelSelected ? ' *' : ''}
                            </span>
                          </label>
                          <input
                            type="text"
                            placeholder={t('admin_note_placeholder')}
                            value={currentAdminNote}
                            onChange={(e) => {
                              const val = e.target.value;
                              setAdminNotesState((prev) => ({ ...prev, [order.id]: val }));
                              if (statusError) {
                                setStatusErrorState((prev) => ({ ...prev, [order.id]: '' }));
                              }
                            }}
                            className="input-field"
                            style={{
                              padding: '9px 12px',
                              fontSize: '13px',
                              borderColor: statusError
                                ? '#EF4444'
                                : isCancelSelected && !currentAdminNote.trim()
                                ? 'rgba(248, 113, 113, 0.55)'
                                : undefined
                            }}
                          />
                          {statusError && (
                            <div style={{ color: '#F87171', fontSize: '12px', marginTop: '5px', fontWeight: '600' }}>
                              {statusError}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Items Detailed List */}
                      <div
                        style={{
                          backgroundColor: 'rgba(255, 255, 255, 0.02)',
                          borderRadius: 'var(--radius-sm)',
                          padding: '14px',
                          marginBottom: '16px'
                        }}
                      >
                        <div style={{ fontSize: '12px', fontWeight: '600', textTransform: 'uppercase', color: 'var(--wood-light)', marginBottom: '8px' }}>
                          {t('admin_order_items')}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {order.items?.map((item, idx) => (
                            <div
                              key={idx}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                fontSize: '14px'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <img
                                  src={resolveAssetUrl(item.image_url)}
                                  alt={item.product_title}
                                  onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src = resolveAssetUrl('/images/table-walnut.jpg');
                                  }}
                                  style={{ width: '36px', height: '36px', borderRadius: '6px', objectFit: 'cover' }}
                                />
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                    <span style={{ color: '#F8F6F2', fontWeight: '600' }}>
                                      {item.product_title}
                                    </span>
                                    {item.is_custom && (
                                      <span
                                        className="badge-pill badge-gold"
                                        style={{ fontSize: '10px', padding: '1px 6px' }}
                                      >
                                        ✨ Индивидуальный заказ
                                      </span>
                                    )}
                                  </div>
                                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                    {item.dimensions && (
                                      <span style={{ color: item.is_custom ? 'var(--wood-light)' : 'inherit' }}>
                                        📏 {item.dimensions}
                                      </span>
                                    )}
                                    {item.wood_finish && (
                                      <span>🪵 {item.wood_finish}</span>
                                    )}
                                    {item.fabric_type &&
                                      !item.fabric_type.toLowerCase().includes('не требуется') &&
                                      !item.fabric_type.toLowerCase().includes('none') && (
                                        <span>🧵 {item.fabric_type}</span>
                                      )}
                                  </div>
                                  {item.custom_notes && (
                                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', fontStyle: 'italic', marginTop: '2px' }}>
                                      📝 Пожелания: «{item.custom_notes}»
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div style={{ textAlign: 'right' }}>
                                <span style={{ color: 'var(--wood-light)', fontWeight: '700' }}>
                                  {formatPrice(item.product_price * item.quantity)}
                                </span>
                                <span style={{ fontSize: '12px', color: 'var(--text-muted)', marginLeft: '8px' }}>
                                  ({item.quantity} {t('admin_pcs')})
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Customer Delivery info */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '12px',
                          fontSize: '13px',
                          color: 'var(--text-secondary)',
                          marginBottom: '16px'
                        }}
                      >
                        <div>
                          <strong>{t('admin_delivery_address')}</strong> {order.address}
                          {order.customer_notes && (
                            <span style={{ marginLeft: '12px', fontStyle: 'italic', color: 'var(--text-muted)' }}>
                              ({t('admin_customer_wish')} «{order.customer_notes}»)
                            </span>
                          )}
                        </div>

                        <div style={{ fontSize: '17px', fontWeight: '800', color: 'var(--wood-light)' }}>
                          {t('admin_order_sum')} {formatPrice(order.total_price)}
                        </div>
                      </div>

                      {/* Dedicated Logistics / Courier Notes Field (Requirement 4) */}
                      <div
                        style={{
                          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                          paddingTop: '14px'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: '700', color: 'var(--wood-light)', marginBottom: '8px' }}>
                          <Truck size={15} />
                          <span>{t('admin_logistics_title')}</span>
                        </div>

                        <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                          <textarea
                            rows={2}
                            placeholder={t('admin_logistics_placeholder')}
                            value={currentLogistics}
                            onChange={(e) => {
                              const val = e.target.value;
                              setLogisticsNotesState(prev => ({ ...prev, [order.id]: val }));
                            }}
                            className="input-field"
                            style={{ flex: 1, fontSize: '13px', resize: 'vertical' }}
                          />

                          <button
                            type="button"
                            onClick={() => handleSaveLogisticsNotes(order.id)}
                            disabled={isSavingLogistics}
                            className="btn-secondary"
                            style={{
                              padding: '10px 16px',
                              fontSize: '13px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            <FileText size={14} />
                            <span>{isSavingLogistics ? '...' : t('admin_logistics_save')}</span>
                          </button>
                        </div>

                        {isSavedLogistics && (
                          <div style={{ color: '#34D399', fontSize: '12px', marginTop: '6px', fontWeight: '600' }}>
                            {t('admin_logistics_success')}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: REGISTERED CUSTOMERS */}
        {/* ======================================================== */}
        {activeTab === 'customers' && (
          <div>
            <div className="glass-card" style={{ padding: '24px', overflowX: 'auto' }}>
              <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#F8F6F2', marginBottom: '16px' }}>
                {t('admin_tab_customers')}
              </h3>

              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)', fontSize: '12px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '12px 14px' }}>{t('admin_th_id')}</th>
                    <th style={{ padding: '12px 14px' }}>{t('admin_th_customer')}</th>
                    <th style={{ padding: '12px 14px' }}>{t('admin_th_email')}</th>
                    <th style={{ padding: '12px 14px' }}>{t('admin_th_phone')}</th>
                    <th style={{ padding: '12px 14px' }}>{t('admin_th_reg_date')}</th>
                    <th style={{ padding: '12px 14px' }}>{t('admin_th_total_orders')}</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => {
                    const userOrderCount = orders.filter(o => o.user_id === c.id).length;
                    return (
                      <tr key={c.id} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.04)' }}>
                        <td style={{ padding: '14px', color: 'var(--text-muted)' }}>#{c.id}</td>
                        <td style={{ padding: '14px', fontWeight: '600', color: '#F8F6F2' }}>
                          {c.first_name} {c.last_name}
                        </td>
                        <td style={{ padding: '14px', color: 'var(--text-secondary)' }}>{c.email}</td>
                        <td style={{ padding: '14px', color: 'var(--text-secondary)' }}>{c.phone || '—'}</td>
                        <td style={{ padding: '14px', color: 'var(--text-muted)', fontSize: '13px' }}>
                          {new Date(c.created_at).toLocaleDateString()}
                        </td>
                        <td style={{ padding: '14px' }}>
                          <span className="badge-pill badge-gold">
                            {userOrderCount} {t('admin_orders_count_badge')}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: PRODUCTS CATALOG MANAGEMENT & IN-STOCK CONTROL */}
        {/* ======================================================== */}
        {activeTab === 'products' && (
          <div>
            {/* Header with Title and Add Button */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '16px',
                marginBottom: '24px'
              }}
            >
              <div>
                <h2 className="serif-title" style={{ fontSize: '24px', color: '#F8F6F2', marginBottom: '4px' }}>
                  {t('admin_tab_products')}
                </h2>
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  {t('admin_catalog_subtitle')}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowAddForm(prev => !prev)}
                className="btn-primary"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '11px 22px',
                  fontSize: '14px',
                  boxShadow: showAddForm ? '0 0 15px rgba(200, 155, 109, 0.4)' : 'none'
                }}
              >
                <PlusCircle size={18} />
                <span>{showAddForm ? t('admin_hide_form') : t('admin_btn_add_product')}</span>
              </button>
            </div>

            {/* EXPANDABLE ADD PRODUCT FORM */}
            {showAddForm && (
              <div
                className="glass-card animate-fade-in"
                style={{
                  padding: '30px',
                  marginBottom: '32px',
                  border: '1px solid var(--border-accent)',
                  position: 'relative'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <PlusCircle size={22} color="var(--wood-light)" />
                    <h3 style={{ fontSize: '20px', fontWeight: '700', color: '#F8F6F2' }}>
                      {t('admin_add_title')}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="btn-icon"
                    style={{ width: '34px', height: '34px' }}
                  >
                    <X size={16} />
                  </button>
                </div>

                {productSuccessMsg && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '14px',
                      background: 'rgba(52, 211, 153, 0.15)',
                      border: '1px solid rgba(52, 211, 153, 0.3)',
                      borderRadius: 'var(--radius-sm)',
                      color: '#34D399',
                      fontSize: '14px',
                      marginBottom: '20px'
                    }}
                  >
                    <CheckCircle2 size={18} />
                    <span>{productSuccessMsg}</span>
                  </div>
                )}

                {productErrorMsg && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '14px',
                      background: 'rgba(239, 68, 68, 0.15)',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      borderRadius: 'var(--radius-sm)',
                      color: '#F87171',
                      fontSize: '14px',
                      marginBottom: '20px'
                    }}
                  >
                    <AlertCircle size={18} />
                    <span>{productErrorMsg}</span>
                  </div>
                )}

                <form onSubmit={handleAddProduct} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {/* Title */}
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                      {t('admin_product_name')}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Например: Обеденный стол «Монтана» из ореха"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="input-field"
                    />
                  </div>

                  {/* Category + Price + Old Price */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                        {t('admin_product_cat')}
                      </label>
                      <select
                        value={newCategory}
                        onChange={(e) => {
                          const cat = e.target.value;
                          setNewCategory(cat);
                          if (newImageMode === 'preset') {
                            if (cat === 'столы') setNewImageUrl('/images/table-walnut.jpg');
                            else if (cat === 'шкафы') setNewImageUrl('/images/wardrobe-oak.jpg');
                            else if (cat === 'стулья') setNewImageUrl('/images/chair-boucle.jpg');
                            else if (cat === 'диваны') setNewImageUrl('/images/chair-lounge.jpg');
                            else setNewImageUrl('/images/door-oak.jpg');
                          }
                        }}
                        className="input-field"
                      >
                        <option value="столы">{t('cat_tables')}</option>
                        <option value="стулья">{t('cat_chairs')}</option>
                        <option value="шкафы">{t('cat_wardrobes')}</option>
                        <option value="диваны">{t('cat_sofas')}</option>
                        <option value="двери">{t('cat_doors')}</option>
                        <option value="аксессуары">{t('cat_accessories')}</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                        {t('admin_product_price')}
                      </label>
                      <input
                        type="number"
                        required
                        min="1000"
                        placeholder="11800000"
                        value={newPrice}
                        onChange={(e) => setNewPrice(e.target.value)}
                        className="input-field"
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                        {t('admin_old_price')}
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="13500000"
                        value={newOldPrice}
                        onChange={(e) => setNewOldPrice(e.target.value)}
                        className="input-field"
                      />
                    </div>
                  </div>

                  {/* Dimensions + Materials */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                        {t('dimensions')} ({t('admin_field_dimensions')})
                      </label>
                      <input
                        type="text"
                        placeholder="200 × 95 × 76 см"
                        value={newDimensions}
                        onChange={(e) => setNewDimensions(e.target.value)}
                        className="input-field"
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                        {t('materials')} ({t('admin_field_materials')})
                      </label>
                      <input
                        type="text"
                        placeholder="Массив американского ореха, датское масло"
                        value={newMaterial}
                        onChange={(e) => setNewMaterial(e.target.value)}
                        className="input-field"
                      />
                    </div>
                  </div>

                  {/* Description */}
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                      {t('admin_field_desc')}
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Флагманский стол авторской геометрии со скругленной фаской столешницы. Выполнен вручную из цельных досок отборного ореха с неповторимой текстурой."
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      className="input-field"
                      style={{ resize: 'vertical' }}
                    />
                  </div>

                  {/* Image Selector: Preset, Upload from device, or direct URL */}
                  <div style={{ background: 'rgba(255, 255, 255, 0.02)', padding: '18px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: 'var(--wood-light)', marginBottom: '12px' }}>
                      {t('admin_image_label')}
                    </label>

                    {/* Mode selector buttons */}
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => setNewImageMode('preset')}
                        style={{
                          padding: '6px 14px',
                          fontSize: '12px',
                          fontWeight: '600',
                          borderRadius: 'var(--radius-sm)',
                          border: 'none',
                          cursor: 'pointer',
                          background: newImageMode === 'preset' ? 'var(--wood-warm)' : 'rgba(255, 255, 255, 0.05)',
                          color: newImageMode === 'preset' ? '#0C0D0F' : 'var(--text-secondary)'
                        }}
                      >
                        {t('admin_factory_presets')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewImageMode('upload')}
                        style={{
                          padding: '6px 14px',
                          fontSize: '12px',
                          fontWeight: '600',
                          borderRadius: 'var(--radius-sm)',
                          border: 'none',
                          cursor: 'pointer',
                          background: newImageMode === 'upload' ? 'var(--wood-warm)' : 'rgba(255, 255, 255, 0.05)',
                          color: newImageMode === 'upload' ? '#0C0D0F' : 'var(--text-secondary)'
                        }}
                      >
                        {uploadBtnLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewImageMode('url')}
                        style={{
                          padding: '6px 14px',
                          fontSize: '12px',
                          fontWeight: '600',
                          borderRadius: 'var(--radius-sm)',
                          border: 'none',
                          cursor: 'pointer',
                          background: newImageMode === 'url' ? 'var(--wood-warm)' : 'rgba(255, 255, 255, 0.05)',
                          color: newImageMode === 'url' ? '#0C0D0F' : 'var(--text-secondary)'
                        }}
                      >
                        {t('admin_or_url')}
                      </button>
                    </div>

                    {/* Mode 1: Preset */}
                    {newImageMode === 'preset' && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px', marginBottom: '14px' }}>
                        {PRESET_IMAGES.map((img) => (
                          <div
                            key={img.url}
                            onClick={() => setNewImageUrl(img.url)}
                            style={{
                              border: newImageUrl === img.url ? '2px solid var(--wood-light)' : '1px solid var(--border-subtle)',
                              borderRadius: 'var(--radius-sm)',
                              overflow: 'hidden',
                              cursor: 'pointer',
                              background: '#090A0D',
                              transition: 'all 0.2s ease'
                            }}
                          >
                            <img src={resolveAssetUrl(img.url)} alt={t(img.key)} style={{ width: '100%', height: '70px', objectFit: 'cover' }} />
                            <div style={{ padding: '6px', fontSize: '11px', color: newImageUrl === img.url ? 'var(--wood-light)' : 'var(--text-muted)', textAlign: 'center', fontWeight: '600' }}>
                              {t(img.key)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Mode 2: File upload */}
                    {newImageMode === 'upload' && (
                      <div style={{ marginBottom: '14px' }}>
                        <label
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            padding: '24px',
                            border: '2px dashed var(--border-accent)',
                            borderRadius: 'var(--radius-md)',
                            background: 'rgba(200, 155, 109, 0.04)',
                            cursor: 'pointer'
                          }}
                        >
                          <UploadCloud size={28} color="var(--wood-light)" />
                          <span style={{ fontSize: '13px', fontWeight: '600', color: '#F8F6F2' }}>
                            {uploadDropLabel}
                          </span>
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            PNG, JPG, WEBP до 8 МБ
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleFileUpload(e, 'new')}
                            style={{ display: 'none' }}
                          />
                        </label>
                      </div>
                    )}

                    {/* Mode 3: Custom URL */}
                    {newImageMode === 'url' && (
                      <div style={{ marginBottom: '14px' }}>
                        <input
                          type="text"
                          placeholder="https://example.com/images/table.jpg"
                          value={newImageUrl}
                          onChange={(e) => setNewImageUrl(e.target.value)}
                          className="input-field"
                        />
                      </div>
                    )}

                    {/* Live Preview Box */}
                    {newImageUrl && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginTop: '10px' }}>
                        <div style={{ width: '80px', height: '60px', borderRadius: 'var(--radius-sm)', overflow: 'hidden', border: '1px solid var(--border-subtle)', background: '#090A0D' }}>
                          <img src={resolveAssetUrl(newImageUrl)} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          <span style={{ color: '#34D399', fontWeight: '600' }}>{t('admin_photo_selected')}</span>
                          <br />
                          {newImageUrl.startsWith('data:') ? t('admin_photo_local') : newImageUrl.substring(0, 45) + '...'}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Stock status toggle, Badge, Featured */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', alignItems: 'center' }}>
                    {/* In-Stock Toggle */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <button
                        type="button"
                        onClick={() => setNewInStock(prev => !prev)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          background: newInStock ? 'rgba(52, 211, 153, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                          border: `1px solid ${newInStock ? 'rgba(52, 211, 153, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`,
                          borderRadius: '24px',
                          padding: '6px 14px 6px 6px',
                          cursor: 'pointer'
                        }}
                      >
                        <span
                          style={{
                            width: '36px',
                            height: '20px',
                            borderRadius: '10px',
                            background: newInStock ? '#059669' : '#4B5563',
                            position: 'relative',
                            display: 'inline-block',
                            transition: 'background 0.2s ease'
                          }}
                        >
                          <span
                            style={{
                              position: 'absolute',
                              top: '2px',
                              left: newInStock ? '18px' : '2px',
                              width: '16px',
                              height: '16px',
                              borderRadius: '50%',
                              background: '#FFF',
                              transition: 'left 0.2s ease',
                              boxShadow: '0 1px 3px rgba(0,0,0,0.4)'
                            }}
                          />
                        </span>
                        <span style={{ fontSize: '13px', fontWeight: '700', color: newInStock ? '#34D399' : '#F87171' }}>
                          {newInStock ? t('admin_in_stock') : t('admin_out_of_stock')}
                        </span>
                      </button>
                    </div>

                    {/* Badge */}
                    <div>
                      <input
                        type="text"
                        placeholder={t('admin_badge_placeholder')}
                        value={newBadge}
                        onChange={(e) => setNewBadge(e.target.value)}
                        className="input-field"
                        style={{ padding: '9px 14px', fontSize: '13px' }}
                      />
                    </div>

                    {/* Featured Checkbox */}
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-secondary)' }}>
                      <input
                        type="checkbox"
                        checked={newIsFeatured}
                        onChange={(e) => setNewIsFeatured(e.target.checked)}
                        style={{ width: '16px', height: '16px', accentColor: 'var(--wood-warm)' }}
                      />
                      <span>{t('admin_show_featured')}</span>
                    </label>
                  </div>

                  {/* Made to Order Toggle & Production Lead Time */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                      gap: '16px',
                      alignItems: 'center',
                      padding: '14px 16px',
                      borderRadius: 'var(--radius-md)',
                      background: 'rgba(158, 11, 15, 0.08)',
                      border: '1px solid var(--border-accent)'
                    }}
                  >
                    <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '13px', fontWeight: '700', color: 'var(--text-heading)' }}>
                      <input
                        type="checkbox"
                        checked={newMadeToOrder}
                        onChange={(e) => setNewMadeToOrder(e.target.checked)}
                        style={{ width: '18px', height: '18px', accentColor: '#9E0B0F' }}
                      />
                      <span>{t('admin_made_to_order')}</span>
                    </label>

                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                        {t('admin_production_time')}
                      </label>
                      <input
                        type="text"
                        placeholder={t('admin_production_time_placeholder')}
                        value={newProductionTime}
                        onChange={(e) => setNewProductionTime(e.target.value)}
                        className="input-field"
                        style={{ padding: '9px 12px', fontSize: '13px' }}
                      />
                    </div>
                  </div>

                  {/* Form Action Buttons */}
                  <div style={{ display: 'flex', gap: '12px', marginTop: '10px' }}>
                    <button
                      type="submit"
                      disabled={isSubmittingProduct}
                      className="btn-primary"
                      style={{ padding: '14px 28px', display: 'flex', alignItems: 'center', gap: '8px' }}
                    >
                      <PlusCircle size={18} />
                      <span>{isSubmittingProduct ? t('admin_saving') : t('admin_product_save')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="btn-secondary"
                      style={{ padding: '14px 22px' }}
                    >
                      {t('admin_btn_cancel')}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Catalog Filter Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '14px',
                marginBottom: '20px'
              }}
            >
              <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: '400px' }}>
                <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  placeholder={t('admin_search_product_placeholder')}
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="input-field"
                  style={{ paddingLeft: '40px', paddingRight: '14px', fontSize: '13px' }}
                />
              </div>

              {/* Category Filter Chips */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {['все', 'столы', 'стулья', 'шкафы', 'диваны', 'двери'].map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setProductCategoryFilter(cat)}
                    style={{
                      padding: '6px 14px',
                      borderRadius: 'var(--radius-full)',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: '600',
                      textTransform: 'capitalize',
                      background: productCategoryFilter === cat ? 'var(--wood-warm)' : 'rgba(255, 255, 255, 0.05)',
                      color: productCategoryFilter === cat ? '#0C0D0F' : 'var(--text-secondary)',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    {getCategoryLabel(cat)}
                  </button>
                ))}
              </div>
            </div>

            {/* PRODUCTS LIST */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {filteredAdminProducts.length === 0 ? (
                <div className="glass-card" style={{ padding: '50px 20px', textAlign: 'center' }}>
                  <Package size={40} color="var(--text-muted)" style={{ opacity: 0.5, marginBottom: '12px' }} />
                  <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>
                    {t('admin_empty_catalog')}
                  </p>
                </div>
              ) : (
                filteredAdminProducts.map(p => (
                  <div
                    key={p.id}
                    className="glass-card"
                    style={{
                      padding: '16px',
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                      gap: '16px',
                      alignItems: 'center',
                      border: p.in_stock ? '1px solid var(--border-subtle)' : '1px solid rgba(239, 68, 68, 0.25)',
                      background: p.in_stock ? 'rgba(25, 27, 31, 0.65)' : 'rgba(20, 15, 18, 0.65)',
                      transition: 'all 0.25s ease'
                    }}
                  >
                    {/* Left: Thumbnail + Badge + Info */}
                    <div style={{ display: 'flex', gap: '18px', alignItems: 'center' }}>
                      <div
                        style={{
                          width: '110px',
                          height: '90px',
                          borderRadius: 'var(--radius-md)',
                          overflow: 'hidden',
                          flexShrink: 0,
                          position: 'relative',
                          background: '#090A0D'
                        }}
                      >
                        <img
                          src={resolveAssetUrl(p.image_url)}
                          alt={p.title}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = resolveAssetUrl('/images/table-walnut.jpg');
                          }}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                        {p.badge && (
                          <span
                            className="badge-pill badge-gold"
                            style={{ position: 'absolute', top: '4px', left: '4px', fontSize: '10px', padding: '2px 6px' }}
                          >
                            {p.badge}
                          </span>
                        )}
                      </div>

                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--wood-light)', fontWeight: '700' }}>
                            {getCategoryLabel(p.category)}
                          </span>
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            #{p.id}
                          </span>
                          {p.madeToOrder && (
                            <span
                              className="badge-pill"
                              style={{
                                fontSize: '10px',
                                padding: '2px 7px',
                                background: 'rgba(158, 11, 15, 0.85)',
                                color: '#FFFFFF'
                              }}
                            >
                              {t('badge_made_to_order_prefix')} • {p.productionTime || t('default_production_time')}
                            </span>
                          )}
                        </div>

                        <h4 style={{ fontSize: '17px', fontWeight: '700', color: '#F8F6F2', marginBottom: '4px', lineHeight: '1.3' }}>
                          {p.title}
                        </h4>

                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                          {p.dimensions && <span>📏 {p.dimensions}</span>}
                          {p.material && <span>🪵 {p.material.substring(0, 32)}...</span>}
                        </div>
                      </div>
                    </div>

                    {/* Middle: Price */}
                    <div>
                      <div style={{ fontSize: '20px', fontWeight: '800', color: 'var(--wood-light)', fontFamily: 'var(--font-heading)' }}>
                        {formatPrice(p.price)}
                      </div>
                      {p.old_price && (
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', textDecoration: 'line-through' }}>
                          {formatPrice(p.old_price)}
                        </div>
                      )}
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                        {p.is_featured ? t('admin_tag_featured') : t('admin_tag_standard')}
                      </div>
                    </div>

                    {/* Right: Actions (Toggle In-Stock, Edit, Delete) */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
                      {/* INTERACTIVE IN-STOCK SWITCH */}
                      <button
                        type="button"
                        onClick={() => handleToggleInStock(p)}
                        disabled={togglingStockId === p.id}
                        title={p.in_stock ? 'Нажмите, чтобы переключить в "Нет в наличии"' : 'Нажмите, чтобы переключить в "В наличии"'}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          background: p.in_stock ? 'rgba(52, 211, 153, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                          border: `1px solid ${p.in_stock ? 'rgba(52, 211, 153, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`,
                          borderRadius: '24px',
                          padding: '6px 14px 6px 8px',
                          cursor: 'pointer',
                          transition: 'all 0.25s ease'
                        }}
                      >
                        <span
                          style={{
                            width: '34px',
                            height: '18px',
                            borderRadius: '10px',
                            background: p.in_stock ? '#059669' : '#4B5563',
                            position: 'relative',
                            display: 'inline-block',
                            transition: 'background 0.25s ease'
                          }}
                        >
                          <span
                            style={{
                              position: 'absolute',
                              top: '2px',
                              left: p.in_stock ? '18px' : '2px',
                              width: '14px',
                              height: '14px',
                              borderRadius: '50%',
                              background: '#FFFFFF',
                              transition: 'left 0.25s ease',
                              boxShadow: '0 1px 3px rgba(0,0,0,0.5)'
                            }}
                          />
                        </span>
                        <span style={{ fontSize: '12px', fontWeight: '700', color: p.in_stock ? '#34D399' : '#F87171' }}>
                          {p.in_stock ? t('admin_in_stock') : t('admin_out_of_stock')}
                        </span>
                      </button>

                      {/* EDIT BUTTON */}
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(p)}
                        className="btn-secondary"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '8px 14px',
                          fontSize: '13px'
                        }}
                        title={t('admin_edit_product')}
                      >
                        <Edit3 size={15} />
                        <span>{t('admin_edit_product')}</span>
                      </button>

                      {/* DELETE BUTTON */}
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p)}
                        disabled={deletingProductId === p.id}
                        title={t('admin_delete_product')}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '36px',
                          height: '36px',
                          borderRadius: 'var(--radius-sm)',
                          background: 'rgba(239, 68, 68, 0.1)',
                          border: '1px solid rgba(239, 68, 68, 0.3)',
                          color: '#F87171',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease'
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(239, 68, 68, 0.25)')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)')}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* EDIT PRODUCT MODAL */}
            {editingProduct && (
              <div
                style={{
                  position: 'fixed',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  zIndex: 9999,
                  background: 'rgba(0, 0, 0, 0.8)',
                  backdropFilter: 'blur(8px)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '20px'
                }}
              >
                <div
                  className="glass-card animate-fade-in"
                  style={{
                    width: '100%',
                    maxWidth: '680px',
                    maxHeight: '90vh',
                    overflowY: 'auto',
                    padding: '32px',
                    border: '1px solid var(--border-accent)',
                    position: 'relative',
                    boxShadow: 'var(--shadow-elevated)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <Edit3 size={20} color="var(--wood-light)" />
                      <h3 style={{ fontSize: '20px', fontWeight: '700', color: '#F8F6F2' }}>
                        {t('admin_edit_product')}: «{editForm.title}»
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingProduct(null)}
                      className="btn-icon"
                      style={{ width: '34px', height: '34px' }}
                    >
                      <X size={16} />
                    </button>
                  </div>

                  {editErrorMsg && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '12px',
                        background: 'rgba(239, 68, 68, 0.15)',
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                        borderRadius: 'var(--radius-sm)',
                        color: '#F87171',
                        fontSize: '13px',
                        marginBottom: '16px'
                      }}
                    >
                      <AlertCircle size={16} />
                      <span>{editErrorMsg}</span>
                    </div>
                  )}

                  <form onSubmit={handleSaveEditProduct} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {/* Title */}
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                        {t('admin_product_name')}
                      </label>
                      <input
                        type="text"
                        required
                        value={editForm.title}
                        onChange={(e) => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                        className="input-field"
                      />
                    </div>

                    {/* Category + Price + Old Price */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                          {t('admin_product_cat')}
                        </label>
                        <select
                          value={editForm.category}
                          onChange={(e) => setEditForm(prev => ({ ...prev, category: e.target.value }))}
                          className="input-field"
                        >
                          <option value="столы">{t('cat_tables')}</option>
                          <option value="стулья">{t('cat_chairs')}</option>
                          <option value="шкафы">{t('cat_wardrobes')}</option>
                          <option value="диваны">{t('cat_sofas')}</option>
                          <option value="двери">{t('cat_doors')}</option>
                          <option value="аксессуары">{t('cat_accessories')}</option>
                        </select>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                          {t('admin_product_price')}
                        </label>
                        <input
                          type="number"
                          required
                          min="1000"
                          value={editForm.price}
                          onChange={(e) => setEditForm(prev => ({ ...prev, price: e.target.value }))}
                          className="input-field"
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                          {t('admin_old_price')}
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={editForm.old_price}
                          onChange={(e) => setEditForm(prev => ({ ...prev, old_price: e.target.value }))}
                          className="input-field"
                        />
                      </div>
                    </div>

                    {/* Dimensions + Materials */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                          {t('dimensions')}
                        </label>
                        <input
                          type="text"
                          value={editForm.dimensions}
                          onChange={(e) => setEditForm(prev => ({ ...prev, dimensions: e.target.value }))}
                          className="input-field"
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                          {t('materials')}
                        </label>
                        <input
                          type="text"
                          value={editForm.material}
                          onChange={(e) => setEditForm(prev => ({ ...prev, material: e.target.value }))}
                          className="input-field"
                        />
                      </div>
                    </div>

                    {/* Description */}
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                        {t('admin_field_desc')}
                      </label>
                      <textarea
                        rows={3}
                        value={editForm.description}
                        onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                        className="input-field"
                        style={{ resize: 'vertical' }}
                      />
                    </div>

                    {/* Image Edit & Upload */}
                    <div style={{ background: 'rgba(255, 255, 255, 0.02)', padding: '16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: 'var(--wood-light)', marginBottom: '10px' }}>
                        {t('admin_image_label')}
                      </label>

                      <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                        <button
                          type="button"
                          onClick={() => setEditImageMode('url')}
                          style={{
                            padding: '6px 12px',
                            fontSize: '12px',
                            fontWeight: '600',
                            borderRadius: 'var(--radius-sm)',
                            border: 'none',
                            cursor: 'pointer',
                            background: editImageMode === 'url' ? 'var(--wood-warm)' : 'rgba(255, 255, 255, 0.05)',
                            color: editImageMode === 'url' ? '#0C0D0F' : 'var(--text-secondary)'
                          }}
                        >
                          {t('admin_or_url')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditImageMode('upload')}
                          style={{
                            padding: '6px 12px',
                            fontSize: '12px',
                            fontWeight: '600',
                            borderRadius: 'var(--radius-sm)',
                            border: 'none',
                            cursor: 'pointer',
                            background: editImageMode === 'upload' ? 'var(--wood-warm)' : 'rgba(255, 255, 255, 0.05)',
                            color: editImageMode === 'upload' ? '#0C0D0F' : 'var(--text-secondary)'
                          }}
                        >
                          {uploadBtnLabel}
                        </button>
                      </div>

                      {editImageMode === 'upload' ? (
                        <div style={{ marginBottom: '10px' }}>
                          <label
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                              padding: '16px 12px',
                              borderRadius: 'var(--radius-md)',
                              border: '1.5px dashed rgba(200, 155, 109, 0.45)',
                              background: 'rgba(200, 155, 109, 0.05)',
                              cursor: 'pointer',
                              textAlign: 'center'
                            }}
                          >
                            <UploadCloud size={22} color="var(--wood-light)" />
                            <span style={{ fontSize: '12px', fontWeight: '600', color: '#F8F6F2' }}>
                              {uploadDropLabel}
                            </span>
                            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                              PNG, JPG, WEBP до 8 МБ
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleFileUpload(e, 'edit')}
                              style={{ display: 'none' }}
                            />
                          </label>
                        </div>
                      ) : (
                        <div style={{ marginBottom: '10px' }}>
                          <input
                            type="text"
                            value={editForm.image_url}
                            onChange={(e) => setEditForm(prev => ({ ...prev, image_url: e.target.value }))}
                            className="input-field"
                            placeholder="URL изображения..."
                          />
                        </div>
                      )}

                      {editForm.image_url && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '8px' }}>
                          <div style={{ width: '70px', height: '50px', borderRadius: 'var(--radius-sm)', overflow: 'hidden', border: '1px solid var(--border-subtle)', background: '#090A0D' }}>
                            <img src={resolveAssetUrl(editForm.image_url)} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          </div>
                          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            {t('admin_current_photo')}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* In-Stock, Badge, Featured */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', alignItems: 'center' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={editForm.in_stock}
                          onChange={(e) => setEditForm(prev => ({ ...prev, in_stock: e.target.checked }))}
                          style={{ width: '18px', height: '18px', accentColor: '#059669' }}
                        />
                        <span style={{ fontSize: '13px', fontWeight: '700', color: editForm.in_stock ? '#34D399' : '#F87171' }}>
                          {editForm.in_stock ? t('admin_in_stock') : t('admin_out_of_stock')}
                        </span>
                      </label>

                      <div>
                        <input
                          type="text"
                          placeholder={t('admin_badge_placeholder')}
                          value={editForm.badge}
                          onChange={(e) => setEditForm(prev => ({ ...prev, badge: e.target.value }))}
                          className="input-field"
                          style={{ padding: '8px 12px', fontSize: '13px' }}
                        />
                      </div>

                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-secondary)' }}>
                        <input
                          type="checkbox"
                          checked={editForm.is_featured}
                          onChange={(e) => setEditForm(prev => ({ ...prev, is_featured: e.target.checked }))}
                          style={{ width: '16px', height: '16px', accentColor: 'var(--wood-warm)' }}
                        />
                        <span>{t('admin_show_featured')}</span>
                      </label>
                    </div>

                    {/* Made to Order Toggle & Production Time in Edit Modal */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                        gap: '14px',
                        alignItems: 'center',
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-md)',
                        background: 'rgba(158, 11, 15, 0.08)',
                        border: '1px solid var(--border-accent)'
                      }}
                    >
                      <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '13px', fontWeight: '700', color: 'var(--text-heading)' }}>
                        <input
                          type="checkbox"
                          checked={editForm.madeToOrder}
                          onChange={(e) => setEditForm(prev => ({ ...prev, madeToOrder: e.target.checked }))}
                          style={{ width: '18px', height: '18px', accentColor: '#9E0B0F' }}
                        />
                        <span>{t('admin_made_to_order')}</span>
                      </label>

                      <div>
                        <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                          {t('admin_production_time')}
                        </label>
                        <input
                          type="text"
                          placeholder={t('admin_production_time_placeholder')}
                          value={editForm.productionTime}
                          onChange={(e) => setEditForm(prev => ({ ...prev, productionTime: e.target.value }))}
                          className="input-field"
                          style={{ padding: '8px 12px', fontSize: '13px' }}
                        />
                      </div>
                    </div>

                    {/* Modal Buttons */}
                    <div style={{ display: 'flex', gap: '12px', marginTop: '14px' }}>
                      <button
                        type="submit"
                        disabled={isSavingEdit}
                        className="btn-primary"
                        style={{ padding: '12px 24px', display: 'flex', alignItems: 'center', gap: '8px' }}
                      >
                        <Save size={16} />
                        <span>{isSavingEdit ? t('admin_saving') : t('admin_save_changes')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingProduct(null)}
                        className="btn-secondary"
                        style={{ padding: '12px 20px' }}
                      >
                        {t('admin_btn_cancel')}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

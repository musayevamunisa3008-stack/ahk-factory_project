import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useCurrency } from '../context/CurrencyContext';
import { useOrderNotifications } from '../context/OrderNotificationsContext';
import { resolveAssetUrl } from '../config/api';
import {
  fetchCloudOrders,
  fetchCloudOrderById,
  filterUserOrders,
  getStoredOrders
} from '../services/storageService';
import { getClientOrderIds, getClientOrdersCache } from '../services/cloudOrdersService';
import {
  formatOrderNumber,
  normalizeOrderStatus,
  isCancelledStatus,
  isDeletedBySellerStatus,
  isCompletedStatus
} from '../utils/orderHelpers';
import { X, Package, Truck, Sparkles, RefreshCw, MessageSquare, AlertTriangle } from 'lucide-react';

export const MyOrdersModal = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { formatPrice } = useCurrency();
  const { getTranslatedOrderStatus } = useOrderNotifications();

  const collectLocalTrackedOrders = useCallback(() => {
    const allStored = getStoredOrders();
    const cachedClientOrders = getClientOrdersCache();
    const clientIds = new Set(getClientOrderIds().map(String));
    const userMatched = user ? filterUserOrders(allStored, user) : [];
    const byIdMap = new Map();

    for (const o of cachedClientOrders) {
      if (o && o.id !== undefined && o.id !== null) {
        byIdMap.set(String(o.id), o);
      }
    }
    for (const o of allStored) {
      if (clientIds.has(String(o.id))) {
        const existing = byIdMap.get(String(o.id));
        byIdMap.set(String(o.id), existing?.deletedBySeller ? existing : o);
      }
    }
    for (const o of userMatched) {
      const existing = byIdMap.get(String(o.id));
      byIdMap.set(String(o.id), existing?.deletedBySeller ? existing : o);
    }

    return Array.from(byIdMap.values()).sort((a, b) => {
      const ta = a?.created_at ? new Date(a.created_at).getTime() : 0;
      const tb = b?.created_at ? new Date(b.created_at).getTime() : 0;
      return tb - ta;
    });
  }, [user]);

  const [orders, setOrders] = useState(collectLocalTrackedOrders);
  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchOrders = useCallback(async (showSpinner = false) => {
    const localSnapshot = collectLocalTrackedOrders();
    if (localSnapshot.length > 0) {
      setOrders(localSnapshot);
      setLoading(false);
    } else if (showSpinner) {
      setLoading(true);
    }

    try {
      const clientIds = getClientOrderIds();
      if (clientIds.length > 0) {
        await Promise.allSettled(clientIds.map((id) => fetchCloudOrderById(id)));
      }
      if (user) {
        await fetchCloudOrders();
      }
      const updatedList = collectLocalTrackedOrders();
      setOrders(updatedList);
      if (user?.id) {
        localStorage.setItem(`ahk_user_orders_${user.id}`, JSON.stringify(updatedList));
      }
    } catch {
      // Keep local snapshot on network errors
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [collectLocalTrackedOrders, user]);

  useEffect(() => {
    if (!isOpen) return;
    fetchOrders(orders.length === 0);
    const interval = setInterval(() => {
      fetchOrders(false);
    }, 5000);

    const onUpdate = () => setOrders(collectLocalTrackedOrders());
    window.addEventListener('ahk_orders_updated', onUpdate);

    return () => {
      clearInterval(interval);
      window.removeEventListener('ahk_orders_updated', onUpdate);
    };
  }, [isOpen, fetchOrders, collectLocalTrackedOrders]);

  if (!isOpen) return null;

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    fetchOrders(false);
  };

  const getStatusBadge = (status) => {
    const norm = normalizeOrderStatus(status);
    const label = getTranslatedOrderStatus(norm);

    switch (norm) {
      case 'Новый':
        return <span className="badge-pill badge-blue">● {label}</span>;
      case 'Подтверждён':
        return (
          <span className="badge-pill" style={{ background: 'rgba(167, 139, 250, 0.2)', color: '#C4B5FD', border: '1px solid rgba(167, 139, 250, 0.4)' }}>
            ✓ {label}
          </span>
        );
      case 'В производстве (под заказ)':
        return <span className="badge-pill badge-gold">⚙ {label}</span>;
      case 'Готов к доставке':
        return (
          <span className="badge-pill" style={{ background: 'rgba(96, 165, 250, 0.2)', color: '#93C5FD', border: '1px solid rgba(96, 165, 250, 0.4)' }}>
            🚚 {label}
          </span>
        );
      case 'Выполнен':
        return <span className="badge-pill badge-green" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>✓ {label}</span>;
      case 'Отменён':
        return (
          <span className="badge-pill" style={{ background: 'rgba(248, 113, 113, 0.2)', color: '#F87171', border: '1px solid rgba(248, 113, 113, 0.4)' }}>
            ✕ {label}
          </span>
        );
      case 'Удалён продавцом':
        return (
          <span className="badge-pill" style={{ background: 'rgba(248, 113, 113, 0.2)', color: '#F87171', border: '1px solid rgba(248, 113, 113, 0.4)' }}>
            ✕ {label}
          </span>
        );
      default:
        return <span className="badge-pill" style={{ background: '#333', color: '#ccc' }}>{label}</span>;
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '680px',
          maxHeight: '85vh',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 18px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'rgba(200, 155, 109, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Package size={20} color="var(--wood-light)" />
            </div>
            <div style={{ minWidth: 0 }}>
              <h3 style={{ fontSize: '17px', fontWeight: '700', color: 'var(--text-heading)' }}>
                {t('nav_my_orders')}
              </h3>
              {user && (
                <p style={{ fontSize: '13px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user.first_name} {user.last_name} ({user.email})
                </p>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <button
              onClick={handleManualRefresh}
              title={t('admin_refresh_btn')}
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                color: isRefreshing ? 'var(--wood-light)' : 'var(--text-muted)',
                cursor: 'pointer',
                padding: '6px 10px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px'
              }}
            >
              <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} />
              <span className="desktop-only">{t('admin_refresh_btn')}</span>
            </button>
            <button
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                padding: '6px'
              }}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Content list */}
        <div style={{ padding: '18px', overflowY: 'auto', flex: 1 }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
              {t('auth_loading')}
            </div>
          ) : orders.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <Package size={48} color="var(--text-muted)" style={{ marginBottom: '14px', opacity: 0.5 }} />
              <div style={{ fontSize: '16px', fontWeight: '600', color: 'var(--text-heading)', marginBottom: '6px' }}>
                {t('notif_empty')}
              </div>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                {t('cart_empty_desc')}
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {orders.map((order) => {
                const isDeletedOrder = Boolean(order.deletedBySeller || isDeletedBySellerStatus(order.status));
                const normStatus = isDeletedOrder ? 'Удалён продавцом' : normalizeOrderStatus(order.status);
                const isCancel = isCancelledStatus(normStatus) || isDeletedOrder;
                const isDone = isCompletedStatus(normStatus);

                return (
                  <div
                    key={order.id}
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.03)',
                      border: `1px solid ${isCancel ? 'rgba(239, 68, 68, 0.35)' : 'var(--border-subtle)'}`,
                      borderRadius: 'var(--radius-md)',
                      padding: '16px'
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: '12px',
                        flexWrap: 'wrap',
                        gap: '8px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '15px', fontWeight: '700', color: 'var(--text-heading)' }}>
                          {t('notif_order_prefix')} {formatOrderNumber(order.id)}
                        </span>
                        {order.isCustomOrder && (
                          <span className="badge-pill badge-gold" style={{ fontSize: '10px', padding: '2px 7px' }}>
                            <Sparkles size={10} />
                            {t('admin_custom_order_badge')}
                          </span>
                        )}
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {order.created_at ? new Date(order.created_at).toLocaleDateString() : ''}
                        </span>
                      </div>
                      {getStatusBadge(order.status)}
                    </div>

                    {/* Seller Note / Cancellation Reason */}
                    {order.adminNote && (
                      <div
                        style={{
                          background: isCancel ? 'rgba(239, 68, 68, 0.12)' : 'rgba(200, 155, 109, 0.12)',
                          border: `1px solid ${isCancel ? 'rgba(239, 68, 68, 0.4)' : 'var(--border-accent)'}`,
                          borderRadius: '8px',
                          padding: '10px 12px',
                          marginBottom: '12px',
                          fontSize: '12px',
                          color: isCancel ? '#FCA5A5' : 'var(--text-primary)',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '8px'
                        }}
                      >
                        {isCancel ? (
                          <AlertTriangle size={15} color="#F87171" style={{ flexShrink: 0, marginTop: '1px' }} />
                        ) : (
                          <MessageSquare size={15} color="var(--wood-light)" style={{ flexShrink: 0, marginTop: '1px' }} />
                        )}
                        <div>
                          <strong>{isCancel ? t('notif_reason_prefix') : t('notif_comment_prefix')}</strong>{' '}
                          {order.adminNote}
                        </div>
                      </div>
                    )}

                    {/* Visual Timeline Stepper for Active Orders */}
                    {!isCancel && !isDone && (
                      <div
                        style={{
                          background: 'rgba(255, 255, 255, 0.02)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 'var(--radius-sm)',
                          padding: '10px 12px',
                          marginBottom: '14px'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                          <span style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--wood-light)', fontWeight: '700', letterSpacing: '0.5px' }}>
                            Firebase Live
                          </span>
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            ● Sync 5s
                          </span>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                          {[
                            {
                              key: 'step1',
                              title: normStatus === 'Подтверждён' ? t('status_confirmed') : t('status_new'),
                              isCurrent: ['Новый', 'Подтверждён'].includes(normStatus),
                              isPast: ['В производстве (под заказ)', 'Готов к доставке'].includes(normStatus)
                            },
                            {
                              key: 'step2',
                              title: t('status_in_prod'),
                              isCurrent: normStatus === 'В производстве (под заказ)',
                              isPast: normStatus === 'Готов к доставке'
                            },
                            {
                              key: 'step3',
                              title: t('status_ready_delivery'),
                              isCurrent: normStatus === 'Готов к доставке',
                              isPast: false
                            }
                          ].map((step) => (
                            <div
                              key={step.key}
                              style={{
                                padding: '8px 6px',
                                borderRadius: '6px',
                                background: step.isCurrent
                                  ? 'rgba(200, 155, 109, 0.16)'
                                  : step.isPast
                                  ? 'rgba(52, 211, 153, 0.1)'
                                  : 'rgba(255, 255, 255, 0.02)',
                                border: step.isCurrent
                                  ? '1px solid var(--wood-light)'
                                  : step.isPast
                                  ? '1px solid rgba(52, 211, 153, 0.3)'
                                  : '1px solid var(--border-subtle)',
                                textAlign: 'center'
                              }}
                            >
                              <div
                                style={{
                                  fontSize: '10px',
                                  fontWeight: '700',
                                  color: step.isCurrent
                                    ? 'var(--wood-light)'
                                    : step.isPast
                                    ? '#34D399'
                                    : 'var(--text-muted)'
                                }}
                              >
                                {step.isPast ? `✓ ${step.title}` : step.title}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Custom Project Reference Photo if present */}
                    {order.isCustomOrder && order.customProject?.referencePhoto && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                        <img
                          src={order.customProject.referencePhoto}
                          alt="Reference"
                          style={{ width: '56px', height: '46px', borderRadius: '6px', objectFit: 'cover', border: '1px solid var(--border-subtle)' }}
                        />
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          {t('custom_field_ref')}
                        </span>
                      </div>
                    )}

                    {/* Items */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '14px' }}>
                      {order.items?.map((item, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px',
                            fontSize: '14px'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', minWidth: 0 }}>
                            <img
                              src={resolveAssetUrl(item.image || item.image_url)}
                              alt={item.product_title}
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = resolveAssetUrl('/images/table-walnut.jpg');
                              }}
                              style={{
                                width: '44px',
                                height: '44px',
                                borderRadius: '6px',
                                objectFit: 'cover',
                                marginTop: '2px',
                                flexShrink: 0
                              }}
                            />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: '600', color: 'var(--text-heading)', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <span>{item.product_title}</span>
                                {item.is_custom && (
                                  <span
                                    className="badge-pill badge-gold"
                                    style={{
                                      fontSize: '10px',
                                      padding: '1px 6px',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '3px'
                                    }}
                                  >
                                    <Sparkles size={10} />
                                    {t('custom_badge_cart')}
                                  </span>
                                )}
                              </div>

                              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                {item.dimensions && (
                                  <span style={{ color: item.is_custom ? 'var(--wood-light)' : 'inherit' }}>
                                    📏 {item.dimensions}
                                  </span>
                                )}
                                {item.wood_finish && <span>🪵 {item.wood_finish}</span>}
                                {item.fabric_type &&
                                  !item.fabric_type.toLowerCase().includes('не требуется') &&
                                  !item.fabric_type.toLowerCase().includes('none') && (
                                    <span>🎨 {item.fabric_type}</span>
                                  )}
                              </div>
                              {item.custom_notes && (
                                <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontStyle: 'italic', marginTop: '2px' }}>
                                  📝 «{item.custom_notes}»
                                </div>
                              )}
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <div style={{ color: 'var(--wood-light)', fontWeight: '600' }}>
                              {item.product_price > 0
                                ? formatPrice(item.product_price * item.quantity)
                                : t('admin_custom_order_badge')}
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{item.quantity} {t('admin_pcs')}</div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Logistics info if available */}
                    {order.logistics_notes && (
                      <div
                        style={{
                          background: 'rgba(200, 155, 109, 0.08)',
                          border: '1px solid rgba(200, 155, 109, 0.2)',
                          borderRadius: '6px',
                          padding: '10px 14px',
                          marginBottom: '12px',
                          fontSize: '12px',
                          color: 'var(--wood-light)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px'
                        }}
                      >
                        <Truck size={14} />
                        <span><strong>{t('admin_logistics_title')}</strong> {order.logistics_notes}</span>
                      </div>
                    )}

                    <div
                      style={{
                        borderTop: '1px solid rgba(255, 255, 255, 0.05)',
                        paddingTop: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '8px',
                        fontSize: '13px',
                        color: 'var(--text-secondary)'
                      }}
                    >
                      <div>
                        {order.address}
                      </div>
                      <div style={{ fontSize: '15px', fontWeight: '700', color: 'var(--wood-light)' }}>
                        {order.total_price > 0 ? formatPrice(order.total_price) : t('admin_custom_order_badge')}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

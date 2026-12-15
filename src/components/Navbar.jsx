import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useFavorites } from '../context/FavoritesContext';
import { useLanguage } from '../context/LanguageContext';
import { useCurrency } from '../context/CurrencyContext';
import { useDeviceMode } from '../context/DeviceModeContext';
import { useTheme } from '../context/ThemeContext';
import { useOrderNotifications } from '../context/OrderNotificationsContext';
import { BrandLogo } from './BrandLogo';
import { formatOrderNumber, isCancelledStatus, isDeletedBySellerStatus } from '../utils/orderHelpers';
import {
  ShoppingBag,
  Heart,
  User,
  Shield,
  LogOut,
  Package,
  ChevronDown,
  Smartphone,
  Monitor,
  Sun,
  Moon,
  Bell,
  CheckCheck,
  Trash2
} from 'lucide-react';

export const Navbar = ({ activePage, setActivePage, openMyOrders }) => {
  const { user, isLoggedIn, logout, openAuthModal } = useAuth();
  const { cartCount, totalAmount } = useCart();
  const { favoritesCount } = useFavorites();
  const { lang, changeLanguage, t } = useLanguage();
  const { currency, setCurrency, formatPrice } = useCurrency();
  const { isMobile, toggleDeviceMode } = useDeviceMode();
  const { isDark, toggleTheme } = useTheme();
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    clearNotifications,
    getTranslatedOrderStatus
  } = useOrderNotifications();

  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);

  const notifRef = useRef(null);
  const langRef = useRef(null);
  const userRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifDropdownOpen(false);
      }
      if (langRef.current && !langRef.current.contains(e.target)) {
        setLangDropdownOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const languages = [
    { code: 'uz', label: "O'zbekcha", flag: '🇺🇿' },
    { code: 'ru', label: 'Русский', flag: '🇷🇺' },
    { code: 'en', label: 'English', flag: '🇬🇧' },
    { code: 'tr', label: 'Türkçe', flag: '🇹🇷' }
  ];

  const currentLangObj = languages.find((l) => l.code === lang) || languages[1];

  const formatNotifTime = (isoStr) => {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      const now = new Date();
      const sameDay =
        d.getDate() === now.getDate() &&
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear();
      const timePart = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (sameDay) return timePart;
      return `${d.toLocaleDateString()} ${timePart}`;
    } catch {
      return '';
    }
  };

  return (
    <header className="site-header">
      <div className="container header-inner">
        {/* Brand Logo */}
        <div
          onClick={() => setActivePage('home')}
          style={{
            display: 'flex',
            alignItems: 'center',
            cursor: 'pointer',
            userSelect: 'none',
            flexShrink: 0,
            minWidth: 0
          }}
        >
          <div className="desktop-only" style={{ display: 'flex', alignItems: 'center' }}>
            <BrandLogo size={42} showText={true} subtitle={t('brand_sub')} />
          </div>
          <div className="mobile-only" style={{ alignItems: 'center' }}>
            <BrandLogo size={34} showText={false} />
          </div>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="desktop-only" style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
          <button
            onClick={() => setActivePage('home')}
            style={{
              background: 'none',
              border: 'none',
              color: activePage === 'home' ? 'var(--wood-light)' : 'var(--text-secondary)',
              fontSize: '15px',
              fontWeight: activePage === 'home' ? '600' : '500',
              cursor: 'pointer',
              position: 'relative',
              padding: '8px 0',
              whiteSpace: 'nowrap'
            }}
          >
            {t('nav_home')}
            {activePage === 'home' && (
              <span
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  width: '100%',
                  height: '2px',
                  background: 'var(--wood-warm)',
                  borderRadius: '2px'
                }}
              />
            )}
          </button>

          <button
            onClick={() => setActivePage('catalog')}
            style={{
              background: 'none',
              border: 'none',
              color: activePage === 'catalog' ? 'var(--wood-light)' : 'var(--text-secondary)',
              fontSize: '15px',
              fontWeight: activePage === 'catalog' ? '600' : '500',
              cursor: 'pointer',
              position: 'relative',
              padding: '8px 0',
              whiteSpace: 'nowrap'
            }}
          >
            {t('nav_catalog')}
            {activePage === 'catalog' && (
              <span
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  width: '100%',
                  height: '2px',
                  background: 'var(--wood-warm)',
                  borderRadius: '2px'
                }}
              />
            )}
          </button>

          <button
            onClick={() => {
              if (activePage !== 'home') setActivePage('home');
              setTimeout(() => {
                const el = document.getElementById('workshop-section');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }, 100);
            }}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              fontSize: '15px',
              fontWeight: '500',
              cursor: 'pointer',
              padding: '8px 0',
              whiteSpace: 'nowrap'
            }}
          >
            {t('nav_about')}
          </button>
        </nav>

        {/* Right Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          {/* Device Mode Toggle (Desktop only) */}
          <button
            onClick={toggleDeviceMode}
            className="desktop-only"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 10px',
              background: isMobile ? 'rgba(200, 155, 109, 0.2)' : 'var(--bg-surface-subtle)',
              border: `1px solid ${isMobile ? 'var(--wood-warm)' : 'var(--border-subtle)'}`,
              borderRadius: 'var(--radius-sm)',
              color: isMobile ? 'var(--wood-light)' : 'var(--text-secondary)',
              fontSize: '12px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
            title={isMobile ? 'Desktop' : 'Mobile'}
          >
            {isMobile ? <Smartphone size={14} color="var(--wood-light)" /> : <Monitor size={14} />}
            <span>{isMobile ? 'Mobile' : 'Desktop'}</span>
          </button>

          {/* Compact Currency Switcher (UZS / USD) */}
          <button
            onClick={() => setCurrency(currency === 'UZS' ? 'USD' : 'UZS')}
            className="mobile-only"
            style={{
              height: '30px',
              padding: '0 8px',
              background: 'var(--bg-surface-subtle)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '999px',
              color: 'var(--wood-light)',
              fontSize: '11px',
              fontWeight: '700',
              cursor: 'pointer',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            aria-label="Currency"
          >
            {currency}
          </button>

          <div
            className="desktop-only"
            style={{
              display: 'flex',
              background: 'var(--bg-surface-subtle)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              padding: '2px'
            }}
          >
            <button
              onClick={() => setCurrency('UZS')}
              style={{
                background: currency === 'UZS' ? 'var(--wood-warm)' : 'none',
                color: currency === 'UZS' ? '#0C0D0F' : 'var(--text-secondary)',
                border: 'none',
                borderRadius: '6px',
                padding: '5px 8px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer'
              }}
            >
              UZS
            </button>
            <button
              onClick={() => setCurrency('USD')}
              style={{
                background: currency === 'USD' ? 'var(--wood-warm)' : 'none',
                color: currency === 'USD' ? '#0C0D0F' : 'var(--text-secondary)',
                border: 'none',
                borderRadius: '6px',
                padding: '5px 8px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer'
              }}
            >
              USD
            </button>
          </div>

          {/* Language Selector Dropdown */}
          <div ref={langRef} style={{ position: 'relative' }}>
            <button
              onClick={() => {
                setLangDropdownOpen(!langDropdownOpen);
                setNotifDropdownOpen(false);
                setUserDropdownOpen(false);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                height: '30px',
                padding: '0 8px',
                background: 'var(--bg-surface-subtle)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '999px',
                color: 'var(--text-primary)',
                fontSize: '11px',
                fontWeight: '700',
                cursor: 'pointer'
              }}
            >
              <span style={{ fontSize: '13px', lineHeight: 1 }}>{currentLangObj.flag}</span>
              <span style={{ textTransform: 'uppercase' }}>{currentLangObj.code}</span>
              <ChevronDown size={11} color="var(--text-muted)" />
            </button>

            {langDropdownOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  right: 0,
                  width: '146px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-accent)',
                  borderRadius: 'var(--radius-md)',
                  padding: '6px',
                  boxShadow: 'var(--shadow-elevated)',
                  zIndex: 1000
                }}
              >
                {languages.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => {
                      changeLanguage(l.code);
                      setLangDropdownOpen(false);
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 10px',
                      background: lang === l.code ? 'rgba(200, 155, 109, 0.15)' : 'none',
                      color: lang === l.code ? 'var(--wood-light)' : 'var(--text-primary)',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '13px',
                      fontWeight: lang === l.code ? '700' : '500',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <span>{l.flag}</span>
                    <span>{l.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Theme Toggle Pill */}
          <button
            onClick={toggleTheme}
            aria-label={isDark ? 'Светлая тема' : 'Тёмная тема'}
            title={isDark ? 'Светлая тема' : 'Тёмная тема'}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '30px',
              height: '30px',
              borderRadius: '999px',
              background: 'var(--bg-surface-subtle)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--wood-light)',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            {isDark ? <Sun size={14} /> : <Moon size={14} />}
          </button>

          {/* Real-time Order Notifications Bell (Desktop & Mobile) */}
          <div ref={notifRef} style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => {
                setNotifDropdownOpen((prev) => !prev);
                setLangDropdownOpen(false);
                setUserDropdownOpen(false);
              }}
              aria-label={t('notif_title')}
              title={t('notif_title')}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '32px',
                height: '32px',
                borderRadius: '999px',
                background: unreadCount > 0 ? 'rgba(158, 11, 15, 0.16)' : 'var(--bg-surface-subtle)',
                border: `1px solid ${unreadCount > 0 ? 'rgba(158, 11, 15, 0.55)' : 'var(--border-subtle)'}`,
                color: unreadCount > 0 ? '#F87171' : 'var(--wood-light)',
                cursor: 'pointer',
                position: 'relative',
                flexShrink: 0
              }}
            >
              <Bell size={15} />
              {unreadCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-4px',
                    minWidth: '16px',
                    height: '16px',
                    padding: '0 4px',
                    borderRadius: '999px',
                    background: '#9E0B0F',
                    color: '#FFFFFF',
                    fontSize: '10px',
                    fontWeight: '800',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    lineHeight: 1,
                    border: '1.5px solid var(--bg-card)'
                  }}
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {notifDropdownOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 8px)',
                  right: 0,
                  width: 'min(336px, calc(100vw - 24px))',
                  maxHeight: '420px',
                  display: 'flex',
                  flexDirection: 'column',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-accent)',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: 'var(--shadow-elevated)',
                  zIndex: 1200,
                  overflow: 'hidden'
                }}
              >
                <div
                  style={{
                    padding: '12px 14px',
                    borderBottom: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px'
                  }}
                >
                  <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-heading)' }}>
                    {t('notif_title')}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllAsRead}
                        title={t('notif_mark_all')}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--wood-light)',
                          fontSize: '11px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                      >
                        <CheckCheck size={13} />
                        <span>{t('notif_mark_all')}</span>
                      </button>
                    )}
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={clearNotifications}
                        title={t('notif_clear')}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          padding: '2px',
                          display: 'inline-flex'
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ overflowY: 'auto', maxHeight: '340px', padding: '8px' }}>
                  {notifications.length === 0 ? (
                    <div style={{ padding: '26px 14px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                      {t('notif_empty')}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {notifications.map((n) => {
                        const isDeletedNotif = Boolean(n.deletedBySeller || isDeletedBySellerStatus(n.status));
                        const isCancel = isCancelledStatus(n.status) || isDeletedNotif;
                        const orderNum = formatOrderNumber(n.orderId);
                        const statusText = getTranslatedOrderStatus(n.status);

                        return (
                          <div
                            key={n.id}
                            onClick={() => {
                              markAsRead(n.id);
                              setNotifDropdownOpen(false);
                              openMyOrders();
                            }}
                            style={{
                              padding: '10px 12px',
                              borderRadius: '10px',
                              cursor: 'pointer',
                              background: n.read
                                ? 'var(--bg-surface-subtle)'
                                : isCancel
                                ? 'rgba(239, 68, 68, 0.1)'
                                : 'rgba(200, 155, 109, 0.12)',
                              border: `1px solid ${
                                !n.read
                                  ? isCancel
                                    ? 'rgba(239, 68, 68, 0.4)'
                                    : 'var(--border-accent)'
                                  : 'var(--border-subtle)'
                              }`
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '4px' }}>
                              <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-heading)' }}>
                                {isDeletedNotif
                                  ? t('notif_order_deleted_tpl').replace('{id}', String(n.orderId))
                                  : `${t('notif_order_prefix')} ${orderNum}`}
                              </span>
                              <span style={{ fontSize: '10px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                {formatNotifTime(n.createdAt)}
                              </span>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: n.adminNote ? '6px' : 0 }}>
                              <span
                                className="badge-pill"
                                style={{
                                  fontSize: '10px',
                                  padding: '2px 7px',
                                  background: isCancel ? 'rgba(239, 68, 68, 0.2)' : 'rgba(52, 211, 153, 0.16)',
                                  color: isCancel ? '#F87171' : '#34D399',
                                  border: '1px solid currentColor'
                                }}
                              >
                                {statusText}
                              </span>
                              {!n.read && (
                                <span
                                  style={{
                                    width: '7px',
                                    height: '7px',
                                    borderRadius: '50%',
                                    background: '#9E0B0F'
                                  }}
                                />
                              )}
                            </div>

                            {n.adminNote && (
                              <div
                                style={{
                                  fontSize: '12px',
                                  lineHeight: 1.4,
                                  color: isCancel ? '#FCA5A5' : 'var(--text-secondary)'
                                }}
                              >
                                <strong>{isCancel ? t('notif_reason_prefix') : t('notif_comment_prefix')}</strong>{' '}
                                {n.adminNote}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Desktop Favorites Button */}
          <button
            type="button"
            onClick={() => {
              setActivePage('favorites');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="desktop-only"
            title={t('nav_favorites')}
            aria-label={t('nav_favorites')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 11px',
              borderRadius: 'var(--radius-md)',
              background: activePage === 'favorites' ? 'rgba(239, 68, 68, 0.14)' : 'var(--bg-surface-subtle)',
              border: `1px solid ${activePage === 'favorites' ? 'rgba(239, 68, 68, 0.5)' : 'var(--border-subtle)'}`,
              color: activePage === 'favorites' ? '#EF4444' : 'var(--text-primary)',
              cursor: 'pointer',
              position: 'relative',
              whiteSpace: 'nowrap',
              flexShrink: 0
            }}
          >
            <Heart
              size={18}
              fill={favoritesCount > 0 ? '#EF4444' : 'none'}
              color={favoritesCount > 0 || activePage === 'favorites' ? '#EF4444' : 'var(--text-primary)'}
            />
            {favoritesCount > 0 && (
              <span
                style={{
                  minWidth: '18px',
                  height: '18px',
                  padding: '0 5px',
                  borderRadius: '999px',
                  background: '#EF4444',
                  color: '#FFFFFF',
                  fontSize: '11px',
                  fontWeight: '700',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  lineHeight: 1
                }}
              >
                {favoritesCount}
              </span>
            )}
          </button>

          {/* Desktop Cart Button */}
          <button
            onClick={() => setActivePage('cart')}
            className="desktop-only"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 12px',
              borderRadius: 'var(--radius-md)',
              background: activePage === 'cart' ? 'rgba(200, 155, 109, 0.18)' : 'var(--bg-surface-subtle)',
              border: `1px solid ${activePage === 'cart' ? 'var(--wood-warm)' : 'var(--border-subtle)'}`,
              color: 'var(--text-primary)',
              cursor: 'pointer',
              position: 'relative',
              whiteSpace: 'nowrap'
            }}
          >
            <div style={{ position: 'relative', display: 'flex' }}>
              <ShoppingBag size={17} color={activePage === 'cart' ? 'var(--wood-light)' : 'var(--wood-warm)'} />
              {cartCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-7px',
                    right: '-8px',
                    backgroundColor: 'var(--wood-warm)',
                    color: '#0C0D0F',
                    fontSize: '10px',
                    fontWeight: '800',
                    width: '16px',
                    height: '16px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  {cartCount}
                </span>
              )}
            </div>
            <span style={{ fontSize: '13px', fontWeight: '600' }}>
              {totalAmount > 0 ? formatPrice(totalAmount) : t('nav_cart')}
            </span>
          </button>

          {/* Desktop User Profile / Login */}
          {isLoggedIn ? (
            <div ref={userRef} className="desktop-only" style={{ position: 'relative' }}>
              <button
                onClick={() => {
                  setUserDropdownOpen(!userDropdownOpen);
                  setNotifDropdownOpen(false);
                  setLangDropdownOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '7px 12px',
                  background: 'var(--bg-surface-subtle)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--text-primary)',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                <div
                  style={{
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    background: 'var(--wood-warm)',
                    color: '#0C0D0F',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '11px',
                    fontWeight: '700'
                  }}
                >
                  {user.first_name ? user.first_name[0].toUpperCase() : 'U'}
                </div>
                <span>{user.first_name}</span>
                <ChevronDown size={13} color="var(--text-muted)" />
              </button>

              {userDropdownOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 8px)',
                    right: 0,
                    width: '220px',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-accent)',
                    borderRadius: 'var(--radius-md)',
                    padding: '8px',
                    boxShadow: 'var(--shadow-elevated)',
                    zIndex: 1000
                  }}
                >
                  <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border-subtle)', marginBottom: '6px' }}>
                    <div style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-primary)' }}>
                      {user.first_name} {user.last_name}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {user.email}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setUserDropdownOpen(false);
                      openMyOrders();
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '9px 12px',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-primary)',
                      fontSize: '13px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <Package size={15} color="var(--wood-warm)" />
                    {t('nav_my_orders')}
                  </button>

                  <button
                    onClick={() => {
                      setUserDropdownOpen(false);
                      logout();
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '9px 12px',
                      background: 'none',
                      border: 'none',
                      color: 'var(--accent-red)',
                      fontSize: '13px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <LogOut size={15} />
                    {t('nav_logout')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={() => openAuthModal('login')}
              className="desktop-only"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 12px',
                background: 'var(--bg-surface-subtle)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-primary)',
                fontSize: '13px',
                fontWeight: '600',
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              <User size={15} />
              <span>{t('nav_login')}</span>
            </button>
          )}

          {/* Desktop Admin Entry */}
          <button
            onClick={() => setActivePage('admin')}
            title={t('nav_admin')}
            className="desktop-only"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '36px',
              height: '36px',
              background: activePage === 'admin' ? 'rgba(200, 155, 109, 0.25)' : 'var(--bg-surface-subtle)',
              border: `1px solid ${activePage === 'admin' ? 'var(--wood-warm)' : 'var(--border-subtle)'}`,
              borderRadius: 'var(--radius-md)',
              color: activePage === 'admin' ? 'var(--wood-light)' : 'var(--text-muted)',
              cursor: 'pointer'
            }}
          >
            <Shield size={16} />
          </button>
        </div>
      </div>
    </header>
  );
};

import React, { useState } from 'react';
import { Home, LayoutGrid, ShoppingBag, Heart, Package, User, LogOut, Shield, X, MapPin, Phone } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useFavorites } from '../context/FavoritesContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { BrandLogo } from './BrandLogo';
import { InstagramLink } from './InstagramLink';

const BOTTOM_LABELS = {
  ru: { home: 'Главная', catalog: 'Каталог', cart: 'Корзина', favorites: 'Избранное', orders: 'Заказы', profile: 'Меню', account: 'Личный кабинет' },
  uz: { home: 'Bosh sahifa', catalog: 'Katalog', cart: 'Savat', favorites: 'Sevimlilar', orders: 'Buyurtma', profile: 'Menyu', account: 'Shaxsiy kabinet' },
  en: { home: 'Home', catalog: 'Catalog', cart: 'Cart', favorites: 'Favorites', orders: 'Orders', profile: 'Menu', account: 'Account' },
  tr: { home: 'Ana sayfa', catalog: 'Katalog', cart: 'Sepet', favorites: 'Favoriler', orders: 'Sipariş', profile: 'Menü', account: 'Hesabım' }
};

export const BottomNav = ({ activePage, setActivePage, openMyOrders }) => {
  const { cartCount } = useCart();
  const { favoritesCount } = useFavorites();
  const { user, isLoggedIn, openAuthModal, logout } = useAuth();
  const { lang, t } = useLanguage();
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);

  const labels = BOTTOM_LABELS[lang] || BOTTOM_LABELS.ru;

  const navigate = (page) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleProfileClick = () => {
    setProfileSheetOpen(true);
  };

  const itemStyle = (isActive) => ({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3px',
    flex: 1,
    background: 'none',
    border: 'none',
    color: isActive ? 'var(--wood-light)' : 'var(--text-secondary)',
    cursor: 'pointer',
    padding: '4px 2px',
    minWidth: 0,
    position: 'relative',
    transition: 'color 0.2s ease'
  });

  const labelStyle = (isActive) => ({
    fontSize: '10px',
    fontWeight: isActive ? '700' : '500',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    maxWidth: '100%'
  });

  return (
    <>
      <nav className="mobile-bottom-nav" aria-label="Мобильная навигация">
        <button onClick={() => navigate('home')} style={itemStyle(activePage === 'home')}>
          <Home size={20} strokeWidth={activePage === 'home' ? 2.4 : 1.9} />
          <span style={labelStyle(activePage === 'home')}>{labels.home}</span>
        </button>

        <button onClick={() => navigate('catalog')} style={itemStyle(activePage === 'catalog')}>
          <LayoutGrid size={20} strokeWidth={activePage === 'catalog' ? 2.4 : 1.9} />
          <span style={labelStyle(activePage === 'catalog')}>{labels.catalog}</span>
        </button>

        <button onClick={() => navigate('cart')} style={itemStyle(activePage === 'cart')}>
          <div style={{ position: 'relative', display: 'flex' }}>
            <ShoppingBag size={20} strokeWidth={activePage === 'cart' ? 2.4 : 1.9} />
            {cartCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: '-5px',
                  right: '-9px',
                  backgroundColor: 'var(--wood-warm)',
                  color: '#0C0D0F',
                  fontSize: '10px',
                  fontWeight: '800',
                  minWidth: '16px',
                  height: '16px',
                  padding: '0 4px',
                  borderRadius: '999px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  lineHeight: 1
                }}
              >
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </div>
          <span style={labelStyle(activePage === 'cart')}>{labels.cart}</span>
        </button>

        <button
          onClick={() => {
            setProfileSheetOpen(false);
            setActivePage('favorites');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          style={{ ...itemStyle(activePage === 'favorites'), position: 'relative' }}
        >
          <Heart
            size={20}
            strokeWidth={activePage === 'favorites' ? 2.3 : 1.9}
            fill={activePage === 'favorites' || favoritesCount > 0 ? '#EF4444' : 'none'}
            color={activePage === 'favorites' || favoritesCount > 0 ? '#EF4444' : 'currentColor'}
          />
          {favoritesCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: '5px',
                right: 'calc(50% - 17px)',
                minWidth: '16px',
                height: '16px',
                padding: '0 4px',
                borderRadius: '999px',
                background: '#EF4444',
                color: '#FFFFFF',
                fontSize: '10px',
                fontWeight: '700',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                lineHeight: 1,
                border: '1.5px solid var(--bg-surface-strong, #111216)'
              }}
            >
              {favoritesCount > 99 ? '99+' : favoritesCount}
            </span>
          )}
          <span style={labelStyle(activePage === 'favorites')}>{labels.favorites}</span>
        </button>

        <button onClick={handleProfileClick} style={itemStyle(profileSheetOpen || activePage === 'admin')}>
          <User size={20} strokeWidth={isLoggedIn ? 2.3 : 1.9} />
          <span style={labelStyle(profileSheetOpen || activePage === 'admin')}>
            {isLoggedIn && user?.first_name ? user.first_name : labels.profile}
          </span>
        </button>
      </nav>

      {profileSheetOpen && (
        <div className="modal-overlay" onClick={() => setProfileSheetOpen(false)}>
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '380px',
              padding: '22px 18px',
              borderRadius: '18px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              {isLoggedIn ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '50%',
                      background: 'var(--wood-warm)',
                      color: '#0C0D0F',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: '800',
                      flexShrink: 0
                    }}
                  >
                    {user.first_name ? user.first_name[0].toUpperCase() : 'U'}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '15px', fontWeight: '700', color: 'var(--text-heading)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {user.first_name} {user.last_name}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {user.email}
                    </div>
                  </div>
                </div>
              ) : (
                <BrandLogo size={38} showText={true} subtitle={t('brand_sub')} />
              )}
              <button
                onClick={() => setProfileSheetOpen(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {!isLoggedIn && (
                <button
                  onClick={() => {
                    setProfileSheetOpen(false);
                    openAuthModal('login');
                  }}
                  className="btn-primary"
                  style={{ width: '100%', padding: '12px 14px', fontSize: '14px' }}
                >
                  <User size={16} />
                  <span>{t('checkout_auth_btn')}</span>
                </button>
              )}

              <button
                onClick={() => {
                  setProfileSheetOpen(false);
                  openMyOrders();
                }}
                className="btn-secondary"
                style={{ width: '100%', justifyContent: 'flex-start', padding: '12px 14px', fontSize: '14px' }}
              >
                <Package size={16} color="var(--wood-warm)" />
                <span>{t('nav_my_orders')}</span>
              </button>

              <InstagramLink variant="card" style={{ width: '100%', padding: '10px 12px' }} />

              <div
                style={{
                  background: 'var(--bg-surface-subtle)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: '10px 12px',
                  fontSize: '12px',
                  color: 'var(--text-secondary)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Phone size={14} color="var(--wood-warm)" style={{ flexShrink: 0 }} />
                  <span>+998 (71) 200-45-67</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                  <MapPin size={14} color="var(--wood-warm)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>г. Ташкент, ул. Нукус, 29</span>
                </div>
              </div>

              <button
                onClick={() => {
                  setProfileSheetOpen(false);
                  navigate('admin');
                }}
                className="btn-secondary"
                style={{ width: '100%', justifyContent: 'flex-start', padding: '12px 14px', fontSize: '14px' }}
              >
                <Shield size={16} color="var(--wood-warm)" />
                <span>{t('nav_admin')}</span>
              </button>

              {isLoggedIn && (
                <button
                  onClick={() => {
                    setProfileSheetOpen(false);
                    logout();
                  }}
                  className="btn-secondary"
                  style={{
                    width: '100%',
                    justifyContent: 'flex-start',
                    padding: '12px 14px',
                    fontSize: '14px',
                    color: 'var(--accent-red)'
                  }}
                >
                  <LogOut size={16} />
                  <span>{t('nav_logout')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

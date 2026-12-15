import React from 'react';
import { Heart, ShoppingBag, ArrowRight, Eye, Ruler, Trash2 } from 'lucide-react';
import { useFavorites } from '../context/FavoritesContext';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { useCurrency } from '../context/CurrencyContext';
import { resolveAssetUrl } from '../config/api';
import { FavoriteButton } from './FavoriteButton';

export const FavoritesPage = ({
  products = [],
  setActivePage,
  onQuickView,
  onOpenProduct
}) => {
  const { favoriteIds, clearFavorites } = useFavorites();
  const { addToCart } = useCart();
  const { t, tProduct } = useLanguage();
  const { formatPrice } = useCurrency();

  const favoriteProducts = favoriteIds
    .map((favId) => products.find((p) => String(p.id) === String(favId)))
    .filter(Boolean);

  return (
    <div style={{ padding: '24px 0 60px 0', minHeight: '70vh' }}>
      <div className="container">
        <div style={{ marginBottom: '22px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
            {t('nav_home')} / {t('nav_favorites')}
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h1 className="serif-title" style={{ fontSize: 'clamp(24px, 4vw, 40px)', color: 'var(--text-heading)' }}>
                {t('nav_favorites')}
              </h1>
              {favoriteProducts.length > 0 && (
                <span className="badge-pill badge-gold">{favoriteProducts.length}</span>
              )}
            </div>

            {favoriteProducts.length > 0 && (
              <button
                onClick={clearFavorites}
                className="btn-secondary"
                style={{ padding: '8px 14px', fontSize: '13px', color: 'var(--accent-red)' }}
              >
                <Trash2 size={14} />
                <span>{t('fav_clear')}</span>
              </button>
            )}
          </div>
        </div>

        {favoriteProducts.length === 0 ? (
          <div
            className="glass-card animate-fade-in"
            style={{
              maxWidth: '520px',
              margin: '36px auto',
              padding: '48px 24px',
              textAlign: 'center'
            }}
          >
            <div
              style={{
                width: '68px',
                height: '68px',
                borderRadius: '50%',
                background: 'rgba(200, 155, 109, 0.14)',
                border: '1px solid var(--border-accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 18px auto'
              }}
            >
              <Heart size={30} color="var(--wood-warm)" />
            </div>
            <h2 className="serif-title" style={{ fontSize: '26px', color: 'var(--text-heading)', marginBottom: '10px' }}>
              {t('fav_empty_title')}
            </h2>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.6', marginBottom: '24px' }}>
              {t('fav_empty_desc')}
            </p>
            <button
              onClick={() => setActivePage('catalog')}
              className="btn-primary"
              style={{ padding: '13px 26px', fontSize: '14px' }}
            >
              <span>{t('cart_go_catalog')}</span>
              <ArrowRight size={17} />
            </button>
          </div>
        ) : (
          <div className="grid-catalog">
            {favoriteProducts.map((rawP) => {
              const p = tProduct(rawP);
              return (
                <div key={rawP.id} className="glass-card product-card">
                  <div className="product-card-img-wrap">
                    <img
                      src={resolveAssetUrl(p.image_url)}
                      alt={p.title}
                      onClick={() => (onOpenProduct ? onOpenProduct(rawP) : onQuickView(rawP))}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = resolveAssetUrl('/images/table-walnut.jpg');
                      }}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        cursor: 'pointer',
                        transition: 'transform 0.4s ease'
                      }}
                    />

                    <FavoriteButton product={rawP} />

                    <div
                      style={{
                        position: 'absolute',
                        top: '8px',
                        left: '8px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                        maxWidth: 'calc(100% - 54px)'
                      }}
                    >
                      {p.badge && (
                        <span className="badge-pill badge-gold" style={{ fontSize: '10px', padding: '2px 7px' }}>
                          {p.badge}
                        </span>
                      )}
                      {rawP.madeToOrder ? (
                        <span
                          className="badge-pill"
                          style={{
                            fontSize: '10px',
                            padding: '2px 7px',
                            background: 'rgba(158, 11, 15, 0.88)',
                            color: '#FFFFFF',
                            border: '1px solid rgba(255, 255, 255, 0.25)'
                          }}
                        >
                          {t('badge_made_to_order_prefix')} • {rawP.productionTime || t('default_production_time')}
                        </span>
                      ) : p.in_stock ? (
                        <span className="badge-pill badge-green" style={{ fontSize: '10px', padding: '2px 7px' }}>
                          {t('in_stock')}
                        </span>
                      ) : (
                        <span
                          className="badge-pill"
                          style={{
                            fontSize: '10px',
                            padding: '2px 7px',
                            background: '#3F1515',
                            color: '#FCA5A5',
                            border: '1px solid rgba(239, 68, 68, 0.4)'
                          }}
                        >
                          {t('out_of_stock')}
                        </span>
                      )}
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickView(rawP);
                      }}
                      aria-label={t('quick_view')}
                      style={{
                        position: 'absolute',
                        bottom: '8px',
                        right: '8px',
                        background: 'rgba(12, 13, 15, 0.85)',
                        backdropFilter: 'blur(8px)',
                        border: '1px solid rgba(255, 255, 255, 0.14)',
                        borderRadius: '8px',
                        padding: '6px 9px',
                        color: '#F8F6F2',
                        fontSize: '11px',
                        fontWeight: '600',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                        cursor: 'pointer'
                      }}
                    >
                      <Eye size={13} />
                      <span className="desktop-only">{t('quick_view')}</span>
                    </button>
                  </div>

                  <div className="product-card-body">
                    <div
                      style={{ minWidth: 0, cursor: 'pointer' }}
                      onClick={() => (onOpenProduct ? onOpenProduct(rawP) : onQuickView(rawP))}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '6px',
                          fontSize: '11px',
                          color: 'var(--text-muted)',
                          marginBottom: '5px'
                        }}
                      >
                        <span
                          style={{
                            textTransform: 'uppercase',
                            letterSpacing: '0.06em',
                            color: 'var(--wood-light)',
                            fontWeight: '600',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {p.category}
                        </span>
                        <span
                          className="desktop-only"
                          style={{ display: 'flex', alignItems: 'center', gap: '3px', whiteSpace: 'nowrap' }}
                        >
                          <Ruler size={12} />
                          {p.dimensions}
                        </span>
                      </div>

                      <h3 className="product-card-title">{p.title}</h3>
                      <p className="product-card-material">{p.material}</p>
                    </div>

                    <div className="product-card-footer">
                      <div style={{ minWidth: 0 }}>
                        <div className="product-card-price">{formatPrice(p.price)}</div>
                        {p.old_price && (
                          <div
                            style={{
                              fontSize: '11px',
                              color: 'var(--text-muted)',
                              textDecoration: 'line-through'
                            }}
                          >
                            {formatPrice(p.old_price)}
                          </div>
                        )}
                      </div>

                      <button
                        onClick={() => (rawP.in_stock || rawP.madeToOrder) && addToCart(rawP, 1)}
                        className="btn-primary product-card-btn"
                        disabled={!rawP.in_stock && !rawP.madeToOrder}
                        style={
                          !rawP.in_stock && !rawP.madeToOrder
                            ? {
                                background: 'var(--bg-surface-subtle)',
                                color: 'var(--text-muted)',
                                border: '1px solid var(--border-subtle)',
                                cursor: 'not-allowed',
                                opacity: 0.65,
                                boxShadow: 'none'
                              }
                            : undefined
                        }
                      >
                        <ShoppingBag size={14} />
                        <span>
                          {rawP.madeToOrder
                            ? t('btn_order_made_to_order')
                            : rawP.in_stock
                            ? t('add_to_cart')
                            : t('out_of_stock')}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

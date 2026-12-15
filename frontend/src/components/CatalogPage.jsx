import React, { useState, useMemo } from 'react';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { useCurrency } from '../context/CurrencyContext';
import { resolveAssetUrl } from '../config/api';
import { FavoriteButton } from './FavoriteButton';
import { CustomOrderBanner } from './CustomOrderBanner';
import {
  Search,
  Filter,
  SlidersHorizontal,
  Eye,
  ShoppingBag,
  Ruler,
  RotateCcw
} from 'lucide-react';

export const CatalogPage = ({
  products = [],
  selectedCategory = 'все',
  setSelectedCategory,
  onQuickView,
  onOpenProduct,
  onOpenCustomOrder
}) => {
  const { addToCart } = useCart();
  const { t, tProduct } = useLanguage();
  const { formatPrice } = useCurrency();

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [maxPrice, setMaxPrice] = useState(25000000);

  const categories = [
    { id: 'все', label: t('cat_all') },
    { id: 'столы', label: t('cat_tables') },
    { id: 'шкафы', label: t('cat_wardrobes') },
    { id: 'стулья', label: t('cat_chairs') },
    { id: 'диваны', label: t('cat_sofas') },
    { id: 'двери', label: t('cat_doors') }
  ];

  const filteredProducts = useMemo(() => {
    return products
      .filter((rawP) => {
        const p = tProduct(rawP);
        if (selectedCategory !== 'все' && rawP.category.toLowerCase() !== selectedCategory.toLowerCase()) {
          return false;
        }
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          const matches =
            rawP.title.toLowerCase().includes(q) ||
            p.title.toLowerCase().includes(q) ||
            rawP.material.toLowerCase().includes(q) ||
            p.material.toLowerCase().includes(q) ||
            (rawP.dimensions && rawP.dimensions.toLowerCase().includes(q));
          if (!matches) return false;
        }
        if (rawP.price > maxPrice) return false;
        if (onlyInStock && !rawP.in_stock) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price-asc') return a.price - b.price;
        if (sortBy === 'price-desc') return b.price - a.price;
        return (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0);
      });
  }, [products, selectedCategory, searchQuery, sortBy, onlyInStock, maxPrice, tProduct]);

  const resetFilters = () => {
    setSelectedCategory('все');
    setSearchQuery('');
    setSortBy('featured');
    setOnlyInStock(false);
    setMaxPrice(25000000);
  };

  return (
    <div style={{ padding: '24px 0 60px 0' }}>
      <div className="container">
        <div style={{ marginBottom: '20px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
            {t('nav_home')} / {t('nav_catalog')}
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px'
            }}
          >
            <h1 className="serif-title" style={{ fontSize: 'clamp(24px, 4vw, 40px)', color: 'var(--text-heading)' }}>
              {t('catalog_title')}
            </h1>
            <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              {t('catalog_found')} <strong style={{ color: 'var(--wood-light)' }}>{filteredProducts.length}</strong>{' '}
              {t('catalog_items')}
            </span>
          </div>
        </div>

        {/* Categories Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            overflowX: 'auto',
            paddingBottom: '10px',
            marginBottom: '20px',
            borderBottom: '1px solid var(--border-subtle)',
            WebkitOverflowScrolling: 'touch'
          }}
        >
          {categories.map((cat) => {
            const count =
              cat.id === 'все'
                ? products.length
                : products.filter((p) => p.category.toLowerCase() === cat.id).length;
            const isSelected = selectedCategory === cat.id;

            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  borderRadius: 'var(--radius-full)',
                  background: isSelected ? 'var(--wood-warm)' : 'var(--bg-surface-subtle)',
                  color: isSelected ? '#0C0D0F' : 'var(--text-primary)',
                  fontWeight: isSelected ? '700' : '500',
                  fontSize: '13px',
                  border: `1px solid ${isSelected ? 'var(--wood-warm)' : 'var(--border-subtle)'}`,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                <span>{cat.label}</span>
                <span
                  style={{
                    fontSize: '11px',
                    padding: '1px 6px',
                    borderRadius: 'var(--radius-full)',
                    background: isSelected ? 'rgba(0,0,0,0.18)' : 'var(--bg-surface-hover)',
                    color: isSelected ? '#0C0D0F' : 'var(--text-muted)'
                  }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search, Filter Bar and Sorting */}
        <div
          className="glass-card"
          style={{
            padding: '14px 16px',
            marginBottom: '24px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px'
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 0, width: '100%' }}>
            <Search
              size={16}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              placeholder={t('filter_search_placeholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input-field"
              style={{ paddingLeft: '38px', paddingTop: '10px', paddingBottom: '10px', fontSize: '14px' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 200px', minWidth: 0, width: '100%' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
              {t('filter_price_up_to')} {formatPrice(maxPrice)}
            </span>
            <input
              type="range"
              min="2000000"
              max="25000000"
              step="500000"
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              style={{ flex: 1, minWidth: 0, accentColor: 'var(--wood-warm)', cursor: 'pointer' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: 'auto', maxWidth: '100%' }}>
            <SlidersHorizontal size={15} color="var(--wood-warm)" style={{ flexShrink: 0 }} />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="input-field"
              style={{
                padding: '9px 12px',
                width: 'auto',
                maxWidth: '100%',
                fontSize: '13px',
                cursor: 'pointer'
              }}
            >
              <option value="featured">{t('sort_featured')}</option>
              <option value="price-asc">{t('sort_price_asc')}</option>
              <option value="price-desc">{t('sort_price_desc')}</option>
            </select>

            {(searchQuery || selectedCategory !== 'все' || maxPrice < 25000000) && (
              <button
                onClick={resetFilters}
                title={t('filter_reset')}
                style={{
                  background: 'none',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--text-muted)',
                  padding: '9px',
                  display: 'flex',
                  alignItems: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <RotateCcw size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Custom Bespoke Order Banner */}
        <CustomOrderBanner compact onOpenCustomOrder={onOpenCustomOrder} />

        {/* Products Grid */}
        {filteredProducts.length === 0 ? (
          <div
            className="glass-card"
            style={{
              padding: '48px 18px',
              textAlign: 'center',
              maxWidth: '520px',
              margin: '28px auto'
            }}
          >
            <Filter size={42} color="var(--text-muted)" style={{ marginBottom: '12px', opacity: 0.5 }} />
            <h3 style={{ fontSize: '18px', fontWeight: '700', color: 'var(--text-heading)', marginBottom: '8px' }}>
              {t('filter_empty_title')}
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
              {t('filter_empty_desc')}
            </p>
            <button onClick={resetFilters} className="btn-secondary">
              {t('filter_reset')}
            </button>
          </div>
        ) : (
          <div className="grid-catalog">
            {filteredProducts.map((rawP) => {
              const p = tProduct(rawP);
              const handleOpen = () => (onOpenProduct ? onOpenProduct(rawP) : onQuickView(rawP));
              return (
                <div key={rawP.id} className="glass-card product-card">
                  <div className="product-card-img-wrap">
                    <FavoriteButton product={rawP} />
                    <img
                      src={resolveAssetUrl(p.image_url)}
                      alt={p.title}
                      onClick={handleOpen}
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
                      onClick={() => onQuickView(rawP)}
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
                    <div style={{ minWidth: 0 }}>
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

                      <h3 className="product-card-title" onClick={handleOpen} style={{ cursor: 'pointer' }}>{p.title}</h3>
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
                        title={
                          rawP.madeToOrder
                            ? t('btn_order_made_to_order')
                            : !rawP.in_stock
                            ? t('out_of_stock')
                            : t('add_to_cart')
                        }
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

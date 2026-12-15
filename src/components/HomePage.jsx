import React from 'react';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { useCurrency } from '../context/CurrencyContext';
import { resolveAssetUrl } from '../config/api';
import { FavoriteButton } from './FavoriteButton';
import { CustomOrderBanner } from './CustomOrderBanner';
import { InstagramLink } from './InstagramLink';
import {
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Hammer,
  TreeDeciduous,
  Eye,
  ShoppingBag
} from 'lucide-react';

export const HomePage = ({
  setActivePage,
  setSelectedCategory,
  onQuickView,
  onOpenProduct,
  onOpenCustomOrder,
  products = []
}) => {
  const { addToCart } = useCart();
  const { t, tProduct } = useLanguage();
  const { formatPrice } = useCurrency();

  const handleCategoryClick = (cat) => {
    setSelectedCategory(cat);
    setActivePage('catalog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const featuredProducts = products.filter((p) => p.is_featured).slice(0, 4);

  const categoryCards = [
    { id: 'столы', title: t('cat_tables'), image: '/images/table-walnut.jpg' },
    { id: 'шкафы', title: t('cat_wardrobes'), image: '/images/wardrobe-oak.jpg' },
    { id: 'стулья', title: t('cat_chairs'), image: '/images/chair-boucle.jpg' },
    { id: 'двери', title: t('cat_doors'), image: '/images/door-oak.jpg' }
  ];

  return (
    <div style={{ overflow: 'hidden' }}>
      {/* 1. HERO SECTION */}
      <section
        className="hero-section"
        style={{
          backgroundImage: `linear-gradient(to right, rgba(12, 13, 15, 0.94) 20%, rgba(12, 13, 15, 0.65) 65%, rgba(12, 13, 15, 0.88) 100%), url("${resolveAssetUrl('/images/hero.jpg')}")`
        }}
      >
        <div className="container hero-inner">
          <div style={{ maxWidth: '760px' }} className="animate-fade-in">
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px',
                borderRadius: 'var(--radius-full)',
                backgroundColor: 'rgba(200, 155, 109, 0.16)',
                border: '1px solid rgba(200, 155, 109, 0.32)',
                color: '#e0b68a',
                fontSize: '12px',
                fontWeight: '600',
                marginBottom: '14px',
                maxWidth: '100%'
              }}
            >
              <Sparkles size={14} style={{ flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{t('hero_badge')}</span>
            </div>

            <h1 className="serif-title hero-title">{t('hero_title')}</h1>

            <p className="hero-subtitle">{t('hero_subtitle')}</p>

            <div className="hero-actions">
              <button
                onClick={() => {
                  setSelectedCategory('все');
                  setActivePage('catalog');
                }}
                className="btn-primary hero-btn"
              >
                <span>{t('hero_btn_catalog')}</span>
                <ArrowRight size={18} />
              </button>

              <button
                onClick={() => {
                  const el = document.getElementById('workshop-section');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                className="btn-secondary hero-btn"
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  color: '#f8f6f2',
                  borderColor: 'rgba(255, 255, 255, 0.18)'
                }}
              >
                <span>{t('hero_btn_about')}</span>
              </button>
            </div>
          </div>
        </div>

        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: '64px',
            background: 'linear-gradient(to top, var(--bg-primary), transparent)',
            pointerEvents: 'none'
          }}
        />
      </section>

      {/* 2. STATS STRIP (2x2 on mobile) */}
      <section className="stats-strip">
        <div className="container">
          <div className="stats-grid">
            <div>
              <div className="stat-val">{t('stat_1_val')}</div>
              <div className="stat-lbl">{t('stat_1_lbl')}</div>
            </div>
            <div>
              <div className="stat-val">{t('stat_2_val')}</div>
              <div className="stat-lbl">{t('stat_2_lbl')}</div>
            </div>
            <div>
              <div className="stat-val">{t('stat_3_val')}</div>
              <div className="stat-lbl">{t('stat_3_lbl')}</div>
            </div>
            <div>
              <div className="stat-val">{t('stat_4_val')}</div>
              <div className="stat-lbl">{t('stat_4_lbl')}</div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. CORE CATEGORIES GATEWAY (2 columns on mobile) */}
      <section className="section-pad">
        <div className="container">
          <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 28px auto' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: '700',
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: 'var(--wood-warm)'
              }}
            >
              {t('cat_title')}
            </span>
            <h2
              className="serif-title"
              style={{ fontSize: 'clamp(24px, 4vw, 40px)', color: 'var(--text-heading)', marginTop: '6px' }}
            >
              {t('cat_title')}
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '8px' }}>
              {t('cat_subtitle')}
            </p>
          </div>

          <div className="grid-categories">
            {categoryCards.map((cat) => (
              <div
                key={cat.id}
                onClick={() => handleCategoryClick(cat.id)}
                className="glass-card category-card"
                style={{
                  backgroundImage: `linear-gradient(to top, rgba(12, 13, 15, 0.94) 10%, rgba(12, 13, 15, 0.25) 68%), url("${resolveAssetUrl(cat.image)}")`
                }}
              >
                <div style={{ position: 'relative', zIndex: 2, minWidth: 0 }}>
                  <span
                    className="badge-pill badge-gold"
                    style={{ marginBottom: '6px', fontSize: '10px', padding: '3px 8px', color: '#e0b68a' }}
                  >
                    2 {t('home_models_count')}
                  </span>
                  <h3
                    style={{
                      fontSize: 'clamp(16px, 2.5vw, 24px)',
                      fontWeight: '700',
                      color: '#F8F6F2',
                      marginBottom: '4px',
                      lineHeight: 1.2
                    }}
                  >
                    {cat.title}
                  </h3>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      color: '#e0b68a',
                      fontSize: '12px',
                      fontWeight: '600',
                      marginTop: '6px'
                    }}
                  >
                    <span>{t('cat_view_btn')}</span>
                    <ArrowRight size={14} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3.5 CUSTOM BESPOKE ORDER BANNER */}
      <CustomOrderBanner onOpenCustomOrder={onOpenCustomOrder} />

      {/* 4. WORKSHOP & CRAFTSMANSHIP PRESENTATION */}
      <section
        id="workshop-section"
        className="section-pad"
        style={{
          backgroundColor: 'var(--bg-workshop)',
          borderTop: '1px solid var(--border-subtle)',
          borderBottom: '1px solid var(--border-subtle)'
        }}
      >
        <div className="container">
          <div className="workshop-grid">
            <div style={{ position: 'relative', minWidth: 0 }}>
              <div
                style={{
                  borderRadius: 'var(--radius-lg)',
                  overflow: 'hidden',
                  border: '1px solid var(--border-accent)',
                  boxShadow: 'var(--shadow-elevated)'
                }}
              >
                <img
                  src={resolveAssetUrl('/images/craftsman.jpg')}
                  alt="Столярное производство Ahk Factory"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = resolveAssetUrl('/images/table-walnut.jpg');
                  }}
                  className="workshop-img"
                />
              </div>

              <div
                className="desktop-only animate-float"
                style={{
                  position: 'absolute',
                  bottom: '-22px',
                  right: '22px',
                  background: 'var(--bg-card)',
                  backdropFilter: 'blur(16px)',
                  border: '1px solid var(--border-accent)',
                  borderRadius: 'var(--radius-md)',
                  padding: '16px 20px',
                  boxShadow: 'var(--shadow-glow)',
                  maxWidth: '250px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                  <Hammer size={17} color="var(--wood-light)" />
                  <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-heading)' }}>
                    {t('home_craft_badge')}
                  </span>
                </div>
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                  {t('home_craft_desc')}
                </p>
              </div>
            </div>

            <div style={{ minWidth: 0 }}>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: '700',
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  color: 'var(--wood-warm)'
                }}
              >
                {t('nav_about')}
              </span>
              <h2
                className="serif-title"
                style={{
                  fontSize: 'clamp(24px, 4vw, 42px)',
                  color: 'var(--text-heading)',
                  marginTop: '8px',
                  marginBottom: '14px',
                  lineHeight: 1.2
                }}
              >
                {t('home_philosophy_title')}
              </h2>
              <p
                style={{
                  fontSize: '14px',
                  lineHeight: '1.6',
                  color: 'var(--text-secondary)',
                  marginBottom: '22px'
                }}
              >
                {t('home_philosophy_desc')}
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '10px',
                      background: 'rgba(200, 155, 109, 0.15)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <TreeDeciduous size={18} color="var(--wood-light)" />
                  </div>
                  <div>
                    <h4 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--text-heading)', marginBottom: '2px' }}>
                      {t('home_feat1_title')}
                    </h4>
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.45' }}>
                      {t('home_feat1_desc')}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '10px',
                      background: 'rgba(200, 155, 109, 0.15)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <Sparkles size={18} color="var(--wood-light)" />
                  </div>
                  <div>
                    <h4 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--text-heading)', marginBottom: '2px' }}>
                      {t('home_feat2_title')}
                    </h4>
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.45' }}>
                      {t('home_feat2_desc')}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '10px',
                      background: 'rgba(200, 155, 109, 0.15)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <ShieldCheck size={18} color="var(--wood-light)" />
                  </div>
                  <div>
                    <h4 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--text-heading)', marginBottom: '2px' }}>
                      {t('home_feat3_title')}
                    </h4>
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.45' }}>
                      {t('home_feat3_desc')}
                    </p>
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '22px' }}>
                <InstagramLink variant="card" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. FEATURED SIGNATURE PRODUCTS (2 columns on mobile) */}
      <section className="section-pad">
        <div className="container">
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              marginBottom: '24px',
              flexWrap: 'wrap',
              gap: '12px'
            }}
          >
            <div>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: '700',
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  color: 'var(--wood-warm)'
                }}
              >
                {t('cat_title')}
              </span>
              <h2
                className="serif-title"
                style={{ fontSize: 'clamp(24px, 4vw, 38px)', color: 'var(--text-heading)', marginTop: '6px' }}
              >
                {t('home_featured_hits')}
              </h2>
            </div>

            <button
              onClick={() => {
                setSelectedCategory('все');
                setActivePage('catalog');
              }}
              className="btn-secondary"
              style={{ padding: '10px 16px', fontSize: '13px' }}
            >
              <span>{t('hero_btn_catalog')}</span>
              <ArrowRight size={15} />
            </button>
          </div>

          <div className="grid-catalog">
            {featuredProducts.map((rawP) => {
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
                      ) : !p.in_stock && (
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
                        background: 'rgba(12, 13, 15, 0.82)',
                        backdropFilter: 'blur(8px)',
                        border: '1px solid rgba(255, 255, 255, 0.14)',
                        borderRadius: '8px',
                        padding: '6px 9px',
                        color: '#F8F6F2',
                        fontSize: '11px',
                        fontWeight: '600',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        cursor: 'pointer'
                      }}
                    >
                      <Eye size={13} />
                      <span className="desktop-only">{t('quick_view')}</span>
                    </button>
                  </div>

                  <div className="product-card-body">
                    <div style={{ minWidth: 0 }}>
                      <div className="product-card-meta">
                        {p.category} • {p.dimensions}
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
        </div>
      </section>
    </div>
  );
};

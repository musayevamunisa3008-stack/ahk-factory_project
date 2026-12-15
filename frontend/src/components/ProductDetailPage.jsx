import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Heart,
  ShoppingBag,
  Ruler,
  Plus,
  Minus,
  Check,
  ShieldCheck,
  Truck,
  Eye,
  Clock
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useFavorites } from '../context/FavoritesContext';
import { useLanguage } from '../context/LanguageContext';
import { useCurrency } from '../context/CurrencyContext';
import { resolveAssetUrl } from '../config/api';
import {
  WOOD_OPTIONS,
  FABRIC_OPTIONS,
  getProductImage
} from '../data/customizationOptions';
import { FavoriteButton } from './FavoriteButton';
import { BuyerProtectionBadge } from './BuyerProtectionBadge';

export const ProductDetailPage = ({
  product,
  allProducts = [],
  onBack,
  onSelectProduct,
  onQuickView
}) => {
  const { addToCart } = useCart();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { t, tProduct, lang } = useLanguage();
  const { formatPrice } = useCurrency();

  const [qty, setQty] = useState(1);
  const [selectedWood, setSelectedWood] = useState('american_walnut');
  const [selectedFabric, setSelectedFabric] = useState('none');
  const [isCustomDimensions, setIsCustomDimensions] = useState(false);
  const [customLength, setCustomLength] = useState('');
  const [customWidth, setCustomWidth] = useState('');
  const [customHeight, setCustomHeight] = useState('');
  const [customNotes, setCustomNotes] = useState('');

  useEffect(() => {
    if (!product) return;
    const cat = (product.category || '').toLowerCase();
    setSelectedWood('american_walnut');
    setSelectedFabric(
      cat.includes('стул') || cat.includes('диван') || cat.includes('chair')
        ? 'boucle_cream'
        : 'none'
    );
    setQty(1);
    setIsCustomDimensions(false);
    setCustomLength('');
    setCustomWidth('');
    setCustomHeight('');
    setCustomNotes('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product?.id]);

  if (!product) return null;

  const item = tProduct(product);
  const currentLang = lang || 'ru';
  const categoryLower = (product.category || '').toLowerCase();
  const showFabric =
    categoryLower.includes('стул') ||
    categoryLower.includes('диван') ||
    categoryLower.includes('chair') ||
    categoryLower.includes('sofa');

  const currentPreviewImage = getProductImage(product, selectedWood, selectedFabric);
  const selectedWoodObj = WOOD_OPTIONS.find((w) => w.id === selectedWood) || WOOD_OPTIONS[0];
  const selectedFabricObj = FABRIC_OPTIONS.find((f) => f.id === selectedFabric) || FABRIC_OPTIONS[0];
  const favorited = isFavorite(product.id);

  const similarProducts = allProducts
    .filter(
      (p) =>
        String(p.id) !== String(product.id) &&
        (p.category || '').toLowerCase() === (product.category || '').toLowerCase()
    )
    .slice(0, 4);

  const fallbackSimilar =
    similarProducts.length > 0
      ? similarProducts
      : allProducts.filter((p) => String(p.id) !== String(product.id)).slice(0, 4);

  const handleAddToCart = () => {
    const hasCustomSize =
      isCustomDimensions && (customLength.trim() || customWidth.trim() || customHeight.trim());
    const customDimString = hasCustomSize
      ? `${customLength.trim() || '—'} × ${customWidth.trim() || '—'} × ${customHeight.trim() || '—'} мм`
      : null;

    const woodName = selectedWoodObj.name[currentLang] || selectedWoodObj.name.ru;
    const fabricName =
      selectedFabric !== 'none'
        ? selectedFabricObj.name[currentLang] || selectedFabricObj.name.ru
        : null;

    const isCustom = Boolean(
      selectedWood !== 'american_walnut' ||
        (selectedFabric && selectedFabric !== 'none') ||
        hasCustomSize ||
        customNotes.trim()
    );

    addToCart(product, qty, {
      is_custom: isCustom,
      custom_dimensions: customDimString || product.dimensions,
      wood_finish: woodName,
      fabric_type: fabricName,
      custom_notes: customNotes.trim(),
      image_url: currentPreviewImage
    });
  };

  return (
    <div style={{ padding: '24px 0 70px 0' }}>
      <div className="container">
        <button
          onClick={onBack}
          className="btn-secondary"
          style={{ padding: '8px 14px', fontSize: '13px', marginBottom: '20px' }}
        >
          <ArrowLeft size={16} />
          <span>{t('product_back_catalog')}</span>
        </button>

        <div className="glass-card" style={{ overflow: 'hidden', marginBottom: '48px' }}>
          <div className="workshop-grid" style={{ gap: 0, alignItems: 'stretch' }}>
            {/* Image Preview */}
            <div
              style={{
                position: 'relative',
                background: '#07080A',
                minHeight: '300px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden'
              }}
            >
              <img
                src={resolveAssetUrl(currentPreviewImage)}
                alt={item.title}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = resolveAssetUrl('/images/table-walnut.jpg');
                }}
                style={{ width: '100%', height: '100%', maxHeight: '540px', objectFit: 'cover', display: 'block' }}
              />

              <FavoriteButton product={product} size={18} style={{ top: '14px', right: '14px', width: '40px', height: '40px' }} />

              {item.badge && (
                <div
                  style={{
                    position: 'absolute',
                    top: '14px',
                    left: '14px',
                    maxWidth: 'calc(100% - 60px)',
                    zIndex: 5
                  }}
                >
                  <span
                    className="badge-pill"
                    style={{
                      background: 'rgba(15, 15, 15, 0.72)',
                      backdropFilter: 'blur(4px)',
                      WebkitBackdropFilter: 'blur(4px)',
                      color: '#F8F6F2',
                      border: '1px solid rgba(255, 255, 255, 0.16)',
                      maxWidth: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {item.badge}
                  </span>
                </div>
              )}
            </div>

            {/* Product Specs & Customizer */}
            <div style={{ padding: '24px 20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minWidth: 0 }}>
              <div>
                <div
                  style={{
                    textTransform: 'uppercase',
                    fontSize: '11px',
                    letterSpacing: '0.12em',
                    color: 'var(--wood-light)',
                    marginBottom: '6px',
                    fontWeight: '700'
                  }}
                >
                  {item.category} • AHK FACTORY
                </div>

                <h1
                  className="serif-title"
                  style={{
                    fontSize: 'clamp(24px, 3.5vw, 34px)',
                    color: 'var(--text-heading)',
                    marginBottom: '10px',
                    lineHeight: 1.2
                  }}
                >
                  {item.title}
                </h1>

                <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', marginBottom: '14px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '26px', fontWeight: '800', color: 'var(--wood-light)', fontFamily: 'var(--font-heading)' }}>
                    {formatPrice(item.price)}
                  </span>
                  {item.old_price && (
                    <span style={{ fontSize: '15px', color: 'var(--text-muted)', textDecoration: 'line-through' }}>
                      {formatPrice(item.old_price)}
                    </span>
                  )}
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <span
                    className="badge-pill"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: 'rgba(158, 11, 15, 0.16)',
                      color: '#F29CA0',
                      border: '1px solid rgba(158, 11, 15, 0.42)',
                      padding: '5px 11px',
                      fontSize: '12px'
                    }}
                  >
                    <Clock size={13} style={{ flexShrink: 0 }} />
                    <span>
                      {t('badge_only_made_to_order')} • {product.productionTime || t('default_production_time')}
                    </span>
                  </span>
                </div>

                {item.description && (
                  <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.6', marginBottom: '18px' }}>
                    {item.description}
                  </p>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '18px' }}>
                  {item.dimensions && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <Ruler size={14} color="var(--wood-warm)" />
                      {item.dimensions}
                    </span>
                  )}
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <ShieldCheck size={14} color="var(--wood-warm)" />
                    {t('warranty_val')}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <Truck size={14} color="#34D399" />
                    Ташкент
                  </span>
                </div>

                {/* Wood Finish */}
                <div style={{ marginBottom: '18px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '8px' }}>
                    <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-heading)' }}>
                      🪵 {t('custom_wood_label')}
                    </span>
                    <span style={{ fontSize: '12px', color: 'var(--wood-light)', fontWeight: '600' }}>
                      {selectedWoodObj.name[currentLang] || selectedWoodObj.name.ru}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {WOOD_OPTIONS.map((w) => {
                      const isSelected = selectedWood === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setSelectedWood(w.id)}
                          title={w.name[currentLang] || w.name.ru}
                          style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: '50%',
                            background: w.texture || w.color,
                            border: isSelected ? '2px solid var(--wood-light)' : '2px solid transparent',
                            outline: isSelected ? '2px solid rgba(200, 155, 109, 0.4)' : 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          {isSelected && <Check size={14} color="#FFFFFF" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Fabric Selector */}
                {showFabric && (
                  <div style={{ marginBottom: '18px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '8px' }}>
                      <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-heading)' }}>
                        🧵 {t('custom_fabric_label')}
                      </span>
                      <span style={{ fontSize: '12px', color: 'var(--wood-light)', fontWeight: '600' }}>
                        {selectedFabricObj.name[currentLang] || selectedFabricObj.name.ru}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {FABRIC_OPTIONS.map((f) => {
                        const isSelected = selectedFabric === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setSelectedFabric(f.id)}
                            title={f.name[currentLang] || f.name.ru}
                            style={{
                              width: '34px',
                              height: '34px',
                              borderRadius: '50%',
                              background: f.color || '#333',
                              border: isSelected ? '2px solid var(--wood-light)' : '2px solid rgba(255,255,255,0.1)',
                              outline: isSelected ? '2px solid rgba(200, 155, 109, 0.4)' : 'none',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                          >
                            {isSelected && <Check size={14} color="#FFFFFF" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Custom Dimensions */}
                <div
                  style={{
                    background: 'var(--bg-surface-subtle)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-md)',
                    padding: '12px',
                    marginBottom: '14px'
                  }}
                >
                  <div
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                    onClick={() => setIsCustomDimensions(!isCustomDimensions)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Ruler size={15} color="var(--wood-warm)" />
                      <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-heading)' }}>
                        {t('custom_badge_cart')}
                      </span>
                    </div>
                    <span style={{ fontSize: '12px', color: isCustomDimensions ? 'var(--wood-light)' : 'var(--text-muted)', textDecoration: 'underline' }}>
                      {isCustomDimensions ? 'Скрыть' : (item.dimensions || 'Указать свои')}
                    </span>
                  </div>

                  {isCustomDimensions && (
                    <div style={{ marginTop: '10px', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
                      <input
                        type="text"
                        placeholder="Длина (мм)"
                        value={customLength}
                        onChange={(e) => setCustomLength(e.target.value)}
                        className="input-field"
                        style={{ padding: '7px 8px', fontSize: '12px', width: '100%', minWidth: 0 }}
                      />
                      <input
                        type="text"
                        placeholder="Ширина (мм)"
                        value={customWidth}
                        onChange={(e) => setCustomWidth(e.target.value)}
                        className="input-field"
                        style={{ padding: '7px 8px', fontSize: '12px', width: '100%', minWidth: 0 }}
                      />
                      <input
                        type="text"
                        placeholder="Высота (мм)"
                        value={customHeight}
                        onChange={(e) => setCustomHeight(e.target.value)}
                        className="input-field"
                        style={{ padding: '7px 8px', fontSize: '12px', width: '100%', minWidth: 0 }}
                      />
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  placeholder={t('custom_notes_placeholder')}
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  className="input-field"
                  style={{ padding: '9px 12px', fontSize: '13px', marginBottom: '18px' }}
                />
              </div>

              {/* Actions */}
              <div
                style={{
                  borderTop: '1px solid var(--border-subtle)',
                  paddingTop: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap'
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-md)',
                    padding: '4px'
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setQty(Math.max(1, qty - 1))}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-secondary)',
                      width: '34px',
                      height: '34px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer'
                    }}
                  >
                    <Minus size={15} />
                  </button>
                  <span style={{ width: '30px', textAlign: 'center', fontWeight: '700', fontSize: '15px' }}>{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty(qty + 1)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-secondary)',
                      width: '34px',
                      height: '34px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer'
                    }}
                  >
                    <Plus size={15} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="btn-primary"
                  style={{
                    flex: '1 1 180px',
                    padding: '13px 18px',
                    cursor: 'pointer'
                  }}
                >
                  <ShoppingBag size={18} />
                  <span>{t('btn_order_made_to_order')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleFavorite(product)}
                  className="btn-secondary"
                  style={{
                    padding: '12px 16px',
                    borderColor: favorited ? 'rgba(239, 68, 68, 0.55)' : 'var(--border-subtle)',
                    color: favorited ? '#EF4444' : 'var(--text-primary)'
                  }}
                >
                  <Heart size={18} fill={favorited ? '#EF4444' : 'none'} />
                  <span>{favorited ? t('fav_added') : t('fav_add')}</span>
                </button>
              </div>

              <BuyerProtectionBadge compact />
            </div>
          </div>
        </div>

        {/* Similar Products */}
        {fallbackSimilar.length > 0 && (
          <div>
            <h2
              className="serif-title"
              style={{
                fontSize: 'clamp(22px, 3.5vw, 32px)',
                color: 'var(--text-heading)',
                marginBottom: '20px'
              }}
            >
              {t('similar_products')}
            </h2>
            <div className="grid-catalog">
              {fallbackSimilar.map((rawSim) => {
                const sim = tProduct(rawSim);
                return (
                  <div key={rawSim.id} className="glass-card product-card">
                    <div className="product-card-img-wrap">
                      <img
                        src={resolveAssetUrl(sim.image_url)}
                        alt={sim.title}
                        onClick={() => onSelectProduct && onSelectProduct(rawSim)}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = resolveAssetUrl('/images/table-walnut.jpg');
                        }}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'pointer' }}
                      />
                      <FavoriteButton product={rawSim} />
                      {sim.badge && (
                        <div
                          style={{
                            position: 'absolute',
                            top: '8px',
                            left: '8px',
                            zIndex: 5,
                            maxWidth: 'calc(100% - 46px)'
                          }}
                        >
                          <span
                            className="badge-pill"
                            style={{
                              fontSize: '10px',
                              padding: '3px 8px',
                              background: 'rgba(15, 15, 15, 0.72)',
                              backdropFilter: 'blur(4px)',
                              WebkitBackdropFilter: 'blur(4px)',
                              color: '#F8F6F2',
                              border: '1px solid rgba(255, 255, 255, 0.16)',
                              maxWidth: '100%',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            {sim.badge}
                          </span>
                        </div>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onQuickView && onQuickView(rawSim);
                        }}
                        aria-label={t('quick_view')}
                        style={{
                          position: 'absolute',
                          bottom: '8px',
                          right: '8px',
                          background: 'rgba(12, 13, 15, 0.85)',
                          border: '1px solid rgba(255, 255, 255, 0.14)',
                          borderRadius: '8px',
                          padding: '6px 9px',
                          color: '#F8F6F2',
                          fontSize: '11px',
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
                      <div
                        style={{ minWidth: 0, cursor: 'pointer' }}
                        onClick={() => onSelectProduct && onSelectProduct(rawSim)}
                      >
                        <div className="product-card-meta">
                          {sim.category} • {sim.dimensions}
                        </div>
                        <h3 className="product-card-title">{sim.title}</h3>
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            fontSize: '11px',
                            fontWeight: '600',
                            color: '#E08A8E',
                            marginTop: '2px',
                            lineHeight: 1.3
                          }}
                        >
                          <Clock size={12} style={{ flexShrink: 0 }} />
                          <span>
                            {t('badge_made_to_order_prefix')} • {rawSim.productionTime || t('default_production_time')}
                          </span>
                        </div>
                      </div>
                      <div className="product-card-footer">
                        <div className="product-card-price">{formatPrice(sim.price)}</div>
                        <button
                          onClick={() => addToCart(rawSim, 1)}
                          className="btn-primary product-card-btn"
                        >
                          <ShoppingBag size={14} />
                          <span>{t('btn_order_made_to_order')}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

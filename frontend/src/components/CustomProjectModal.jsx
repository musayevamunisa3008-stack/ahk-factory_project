import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Ruler,
  UploadCloud,
  Link as LinkIcon,
  User,
  Phone,
  CheckCircle2,
  Clock,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { useOrderNotifications } from '../context/OrderNotificationsContext';
import { createStoredOrder, sendTelegramOrderNotification } from '../services/storageService';
import { pushCloudOrder } from '../services/cloudOrdersService';
import {
  formatUzPhone,
  isValidUzPhone,
  isValidCustomerName,
  getRemainingCooldownSeconds,
  triggerOrderCooldown,
  compressImageFile,
  formatOrderNumber
} from '../utils/orderHelpers';

export const CustomProjectModal = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const { showToast } = useCart();
  const { t } = useLanguage();
  const { registerClientOrder } = useOrderNotifications();

  const productTypes = [
    { id: 'river_table', labelKey: 'custom_type_river_table', value: 'Стол-река' },
    { id: 'clock', labelKey: 'custom_type_clock', value: 'Дизайнерские часы' },
    { id: 'coffee_table', labelKey: 'custom_type_coffee_table', value: 'Журнальный столик' },
    { id: 'bar_other', labelKey: 'custom_type_bar_other', value: 'Барная стойка / Другое' }
  ];

  const woodOptions = [
    { id: 'elm', labelKey: 'custom_wood_elm', value: 'Карагач' },
    { id: 'walnut', labelKey: 'custom_wood_walnut', value: 'Американский орех' },
    { id: 'oak', labelKey: 'custom_wood_oak', value: 'Дуб' },
    { id: 'plane', labelKey: 'custom_wood_plane', value: 'Чинара' }
  ];

  const resinEffects = [
    { id: 'clear', labelKey: 'custom_resin_clear', value: 'Прозрачная', swatch: 'linear-gradient(135deg, #E2E8F0, #94A3B8)' },
    { id: 'ocean', labelKey: 'custom_resin_ocean', value: 'Глубокий океан', swatch: 'linear-gradient(135deg, #0284C7, #0F172A)' },
    { id: 'black', labelKey: 'custom_resin_black', value: 'Чёрный глянец', swatch: 'linear-gradient(135deg, #334155, #090A0D)' },
    { id: 'pearl', labelKey: 'custom_resin_pearl', value: 'Перламутр', swatch: 'linear-gradient(135deg, #F8FAFC, #CBD5E1)' },
    { id: 'led', labelKey: 'custom_resin_led', value: 'С подсветкой', swatch: 'linear-gradient(135deg, #F59E0B, #B45309)' }
  ];

  const [productType, setProductType] = useState(productTypes[0].value);
  const [woodSpecies, setWoodSpecies] = useState(woodOptions[0].value);
  const [resinEffect, setResinEffect] = useState(resinEffects[1].value);
  const [dimLength, setDimLength] = useState('200');
  const [dimWidth, setDimWidth] = useState('90');
  const [dimThickness, setDimThickness] = useState('4.5');
  const [refMode, setRefMode] = useState('upload');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [referencePhotoData, setReferencePhotoData] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('+998 ');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedOrder, setSubmittedOrder] = useState(null);
  const [cooldownSec, setCooldownSec] = useState(getRemainingCooldownSeconds);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSubmittedOrder(null);
    const defaultName = user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : '';
    if (defaultName && !customerName) setCustomerName(defaultName);
    if (user?.phone && phone.trim() === '+998') {
      setPhone(formatUzPhone(user.phone));
    }
    setCooldownSec(getRemainingCooldownSeconds());
  }, [isOpen, user]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setInterval(() => {
      setCooldownSec(getRemainingCooldownSeconds());
    }, 500);
    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setError('Размер фото не должен превышать 12 МБ');
      return;
    }
    try {
      const compressed = await compressImageFile(file, 800, 0.72);
      setReferencePhotoData(compressed);
      setError('');
    } catch {
      setError('Не удалось обработать изображение');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const rem = getRemainingCooldownSeconds();
    if (rem > 0) {
      setCooldownSec(rem);
      setError(t('checkout_cooldown_msg').replace('{sec}', String(rem)));
      return;
    }

    if (!isValidCustomerName(customerName)) {
      setError(t('checkout_name_error'));
      return;
    }

    if (!isValidUzPhone(phone)) {
      setError(t('checkout_phone_error'));
      return;
    }

    const lenStr = String(dimLength || '').trim() || '—';
    const widStr = String(dimWidth || '').trim() || '—';
    const thkStr = String(dimThickness || '').trim() || '—';
    const dimsString = `${lenStr} × ${widStr} × ${thkStr} см`;
    const activeReference = refMode === 'upload' ? referencePhotoData : referenceUrl.trim();

    setSubmitting(true);
    try {
      const selectedTypeObj = productTypes.find((item) => item.value === productType);
      const selectedWoodObj = woodOptions.find((item) => item.value === woodSpecies);
      const selectedResinObj = resinEffects.find((item) => item.value === resinEffect);

      const typeDisplay = selectedTypeObj ? t(selectedTypeObj.labelKey) : productType;
      const woodDisplay = selectedWoodObj ? t(selectedWoodObj.labelKey) : woodSpecies;
      const resinDisplay = selectedResinObj ? t(selectedResinObj.labelKey) : resinEffect;

      const orderPayload = {
        user_name: customerName.trim(),
        user_email: user?.email || '',
        phone: phone.trim(),
        address: t('admin_custom_order_badge'),
        payment_method: 'Индивидуальный расчёт',
        customer_notes: notes.trim(),
        isCustomOrder: true,
        customProject: {
          productType,
          productTypeLabel: typeDisplay,
          woodSpecies,
          woodSpeciesLabel: woodDisplay,
          resinEffect,
          resinEffectLabel: resinDisplay,
          dimensions: {
            length: lenStr,
            width: widStr,
            thickness: thkStr
          },
          dimensionsText: dimsString,
          referenceType: refMode,
          referencePhoto: activeReference || ''
        },
        delivery_fee: 0,
        total_price: 0,
        items: [
          {
            product_id: 'custom_project',
            product_title: `${t('admin_custom_order_badge')}: ${typeDisplay}`,
            product_price: 0,
            quantity: 1,
            dimensions: dimsString,
            wood_finish: woodDisplay,
            fabric_type: resinDisplay,
            custom_notes: notes.trim(),
            is_custom: true,
            image_url: '/images/table-walnut.jpg'
          }
        ]
      };

      const localOrder = createStoredOrder(orderPayload, user);
      const cloudResult = await pushCloudOrder(localOrder);
      const finalOrder = cloudResult.order || localOrder;
      registerClientOrder(finalOrder);
      sendTelegramOrderNotification(finalOrder).catch(() => {});

      triggerOrderCooldown();
      setCooldownSec(30);
      setSubmittedOrder(finalOrder);
      if (showToast) {
        showToast(`${t('custom_success_title')} ${formatOrderNumber(finalOrder.id)}`, 'success');
      }
    } catch (err) {
      setError(err?.message || 'Ошибка при отправке заявки');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '640px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            background: 'linear-gradient(135deg, rgba(158, 11, 15, 0.14) 0%, rgba(200, 155, 109, 0.08) 100%)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '11px',
                background: 'rgba(200, 155, 109, 0.18)',
                border: '1px solid var(--border-accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Sparkles size={18} color="var(--wood-light)" />
            </div>
            <div style={{ minWidth: 0 }}>
              <h3 style={{ fontSize: '17px', fontWeight: '700', color: 'var(--text-heading)', lineHeight: 1.25 }}>
                {t('custom_modal_title')}
              </h3>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                {t('custom_modal_sub')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: '6px',
              flexShrink: 0
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '20px', overflowY: 'auto', flex: 1 }}>
          {submittedOrder ? (
            <div style={{ textAlign: 'center', padding: '24px 10px' }} className="animate-fade-in">
              <div
                style={{
                  width: '68px',
                  height: '68px',
                  borderRadius: '50%',
                  background: 'rgba(52, 211, 153, 0.15)',
                  border: '2px solid rgba(52, 211, 153, 0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 18px auto'
                }}
              >
                <CheckCircle2 size={34} color="#34D399" />
              </div>

              <div className="badge-pill badge-gold" style={{ marginBottom: '12px' }}>
                {formatOrderNumber(submittedOrder.id)} • {t('admin_custom_order_badge')}
              </div>

              <h3 className="serif-title" style={{ fontSize: '26px', color: 'var(--text-heading)', marginBottom: '10px' }}>
                {t('custom_success_title')}
              </h3>

              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '22px' }}>
                {t('custom_success_desc')}
              </p>

              <button type="button" onClick={onClose} className="btn-primary" style={{ padding: '12px 26px' }}>
                OK
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* 1. Product Type */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--wood-light)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  1. {t('custom_field_type')}
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
                  {productTypes.map((pt) => {
                    const active = productType === pt.value;
                    return (
                      <button
                        key={pt.id}
                        type="button"
                        onClick={() => setProductType(pt.value)}
                        style={{
                          padding: '10px 10px',
                          borderRadius: 'var(--radius-sm)',
                          background: active ? 'rgba(200, 155, 109, 0.2)' : 'var(--bg-input)',
                          border: `1px solid ${active ? 'var(--wood-warm)' : 'var(--border-subtle)'}`,
                          color: active ? 'var(--wood-light)' : 'var(--text-primary)',
                          fontSize: '12px',
                          fontWeight: active ? '700' : '500',
                          cursor: 'pointer',
                          textAlign: 'center'
                        }}
                      >
                        {t(pt.labelKey)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Wood Species */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--wood-light)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  2. {t('custom_field_wood')}
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '8px' }}>
                  {woodOptions.map((w) => {
                    const active = woodSpecies === w.value;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setWoodSpecies(w.value)}
                        style={{
                          padding: '10px 10px',
                          borderRadius: 'var(--radius-sm)',
                          background: active ? 'rgba(200, 155, 109, 0.2)' : 'var(--bg-input)',
                          border: `1px solid ${active ? 'var(--wood-warm)' : 'var(--border-subtle)'}`,
                          color: active ? 'var(--wood-light)' : 'var(--text-primary)',
                          fontSize: '12px',
                          fontWeight: active ? '700' : '500',
                          cursor: 'pointer',
                          textAlign: 'center'
                        }}
                      >
                        {t(w.labelKey)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Resin Color & Effect */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: 'var(--wood-light)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  3. {t('custom_field_resin')}
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {resinEffects.map((r) => {
                    const active = resinEffect === r.value;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setResinEffect(r.value)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '7px',
                          padding: '8px 12px',
                          borderRadius: 'var(--radius-full)',
                          background: active ? 'rgba(200, 155, 109, 0.22)' : 'var(--bg-input)',
                          border: `1px solid ${active ? 'var(--wood-warm)' : 'var(--border-subtle)'}`,
                          color: active ? 'var(--wood-light)' : 'var(--text-primary)',
                          fontSize: '12px',
                          fontWeight: active ? '700' : '500',
                          cursor: 'pointer'
                        }}
                      >
                        <span
                          style={{
                            width: '14px',
                            height: '14px',
                            borderRadius: '50%',
                            background: r.swatch,
                            border: '1px solid rgba(255,255,255,0.25)',
                            flexShrink: 0
                          }}
                        />
                        <span>{t(r.labelKey)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Dimensions (L x W x T in cm) */}
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '700', color: 'var(--wood-light)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  <Ruler size={14} />
                  <span>4. {t('custom_field_dims')}</span>
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>{t('custom_dim_len')}</div>
                    <input
                      type="text"
                      value={dimLength}
                      onChange={(e) => setDimLength(e.target.value)}
                      placeholder="200"
                      className="input-field"
                      style={{ padding: '9px 10px', fontSize: '13px' }}
                    />
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>{t('custom_dim_wid')}</div>
                    <input
                      type="text"
                      value={dimWidth}
                      onChange={(e) => setDimWidth(e.target.value)}
                      placeholder="90"
                      className="input-field"
                      style={{ padding: '9px 10px', fontSize: '13px' }}
                    />
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>{t('custom_dim_thk')}</div>
                    <input
                      type="text"
                      value={dimThickness}
                      onChange={(e) => setDimThickness(e.target.value)}
                      placeholder="4.5"
                      className="input-field"
                      style={{ padding: '9px 10px', fontSize: '13px' }}
                    />
                  </div>
                </div>
              </div>

              {/* 5. Reference Photo (Upload or URL) */}
              <div
                style={{
                  background: 'var(--bg-surface-subtle)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: '12px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--wood-light)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    5. {t('custom_field_ref')}
                  </label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => setRefMode('upload')}
                      style={{
                        padding: '4px 10px',
                        fontSize: '11px',
                        fontWeight: '600',
                        borderRadius: '6px',
                        border: 'none',
                        cursor: 'pointer',
                        background: refMode === 'upload' ? 'var(--wood-warm)' : 'var(--bg-surface-hover)',
                        color: refMode === 'upload' ? '#0C0D0F' : 'var(--text-secondary)'
                      }}
                    >
                      {t('custom_ref_tab_upload')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRefMode('url')}
                      style={{
                        padding: '4px 10px',
                        fontSize: '11px',
                        fontWeight: '600',
                        borderRadius: '6px',
                        border: 'none',
                        cursor: 'pointer',
                        background: refMode === 'url' ? 'var(--wood-warm)' : 'var(--bg-surface-hover)',
                        color: refMode === 'url' ? '#0C0D0F' : 'var(--text-secondary)'
                      }}
                    >
                      {t('custom_ref_tab_url')}
                    </button>
                  </div>
                </div>

                {refMode === 'upload' ? (
                  <div>
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        padding: '14px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1.5px dashed var(--border-accent)',
                        cursor: 'pointer',
                        fontSize: '12px',
                        color: 'var(--text-secondary)',
                        textAlign: 'center'
                      }}
                    >
                      <UploadCloud size={18} color="var(--wood-light)" style={{ flexShrink: 0 }} />
                      <span>{t('custom_ref_upload_hint')}</span>
                      <input type="file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />
                    </label>
                    {referencePhotoData && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '10px' }}>
                        <img
                          src={referencePhotoData}
                          alt="Reference preview"
                          style={{ width: '58px', height: '44px', borderRadius: '6px', objectFit: 'cover', border: '1px solid var(--border-subtle)' }}
                        />
                        <span style={{ fontSize: '12px', color: '#34D399', fontWeight: '600' }}>
                          {t('admin_photo_selected')}
                        </span>
                        <button
                          type="button"
                          onClick={() => setReferencePhotoData('')}
                          style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#F87171', fontSize: '12px', cursor: 'pointer' }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ position: 'relative' }}>
                    <LinkIcon size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input
                      type="url"
                      placeholder={t('custom_ref_url_placeholder')}
                      value={referenceUrl}
                      onChange={(e) => setReferenceUrl(e.target.value)}
                      className="input-field"
                      style={{ paddingLeft: '36px', paddingTop: '9px', paddingBottom: '9px', fontSize: '13px' }}
                    />
                  </div>
                )}
              </div>

              {/* 6. Client Name & Phone (+998) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    {t('checkout_name')}
                  </label>
                  <div style={{ position: 'relative' }}>
                    <User size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input
                      type="text"
                      required
                      placeholder={t('checkout_name_placeholder')}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="input-field"
                      style={{ paddingLeft: '36px', paddingTop: '10px', paddingBottom: '10px', fontSize: '13px' }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    {t('checkout_phone')}
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Phone size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input
                      type="tel"
                      required
                      placeholder="+998 XX XXX XX XX"
                      value={phone}
                      onChange={(e) => setPhone((prev) => formatUzPhone(e.target.value, prev))}
                      className="input-field"
                      style={{ paddingLeft: '36px', paddingTop: '10px', paddingBottom: '10px', fontSize: '13px' }}
                    />
                  </div>
                </div>
              </div>

              {/* Additional Notes */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  {t('custom_field_comment')}
                </label>
                <textarea
                  rows={2}
                  placeholder={t('custom_comment_placeholder')}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="input-field"
                  style={{ padding: '9px 12px', fontSize: '13px', resize: 'vertical' }}
                />
              </div>

              {error && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '10px 12px',
                    background: 'rgba(248, 113, 113, 0.12)',
                    border: '1px solid rgba(248, 113, 113, 0.35)',
                    borderRadius: 'var(--radius-sm)',
                    color: '#F87171',
                    fontSize: '12px'
                  }}
                >
                  <AlertCircle size={15} style={{ flexShrink: 0 }} />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || cooldownSec > 0}
                className="btn-primary"
                style={{
                  width: '100%',
                  padding: '14px',
                  fontSize: '14px',
                  opacity: submitting || cooldownSec > 0 ? 0.65 : 1,
                  cursor: submitting || cooldownSec > 0 ? 'not-allowed' : 'pointer'
                }}
              >
                {submitting ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    <span>{t('checkout_loading')}</span>
                  </>
                ) : cooldownSec > 0 ? (
                  <>
                    <Clock size={16} />
                    <span>{t('checkout_cooldown_btn').replace('{sec}', String(cooldownSec))}</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />
                    <span>{t('custom_submit_btn')}</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

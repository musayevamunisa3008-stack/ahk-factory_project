import React from 'react';
import { Sparkles, Ruler, Layers, ArrowRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { resolveAssetUrl } from '../config/api';

export const CustomOrderBanner = ({ onOpenCustomOrder, compact = false }) => {
  const { t } = useLanguage();

  return (
    <section
      style={{
        margin: compact ? '0 0 24px 0' : '0',
        padding: compact ? '0' : '24px 0'
      }}
    >
      <div className={compact ? '' : 'container'}>
        <div
          className="glass-card"
          style={{
            position: 'relative',
            overflow: 'hidden',
            padding: compact ? '20px 18px' : '32px 28px',
            border: '1px solid var(--border-accent)',
            background:
              'linear-gradient(135deg, rgba(158, 11, 15, 0.16) 0%, rgba(25, 28, 32, 0.92) 45%, rgba(200, 155, 109, 0.14) 100%)',
            boxShadow: 'var(--shadow-elevated)'
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '22px',
              alignItems: 'center'
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '4px 11px',
                  borderRadius: 'var(--radius-full)',
                  background: 'rgba(158, 11, 15, 0.28)',
                  border: '1px solid rgba(255, 255, 255, 0.18)',
                  color: '#FDE8E8',
                  fontSize: '11px',
                  fontWeight: '700',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  marginBottom: '12px'
                }}
              >
                <Sparkles size={13} color="#E0B68A" />
                <span>{t('custom_banner_eyebrow')}</span>
              </div>

              <h2
                className="serif-title"
                style={{
                  fontSize: compact ? 'clamp(20px, 3vw, 28px)' : 'clamp(24px, 3.6vw, 36px)',
                  color: '#F8F6F2',
                  lineHeight: 1.18,
                  marginBottom: '10px',
                  fontWeight: '600'
                }}
              >
                {t('custom_banner_title')}
              </h2>

              <p
                style={{
                  fontSize: compact ? '13px' : '14px',
                  color: '#D3CEC6',
                  lineHeight: 1.55,
                  marginBottom: '16px',
                  maxWidth: '640px'
                }}
              >
                {t('custom_banner_desc')}
              </p>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px',
                  marginBottom: '18px'
                }}
              >
                {[
                  { icon: <Layers size={13} color="#E0B68A" />, text: t('custom_type_river_table') },
                  { icon: <Sparkles size={13} color="#E0B68A" />, text: t('custom_type_clock') },
                  { icon: <Ruler size={13} color="#E0B68A" />, text: t('custom_field_dims') }
                ].map((chip) => (
                  <span
                    key={chip.text}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '5px 10px',
                      borderRadius: 'var(--radius-full)',
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid rgba(255, 255, 255, 0.14)',
                      color: '#F8F6F2',
                      fontSize: '11px',
                      fontWeight: '600'
                    }}
                  >
                    {chip.icon}
                    <span>{chip.text}</span>
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={onOpenCustomOrder}
                className="btn-primary"
                style={{
                  padding: compact ? '12px 20px' : '14px 24px',
                  fontSize: compact ? '13px' : '14px',
                  fontWeight: '700',
                  borderRadius: 'var(--radius-md)'
                }}
              >
                <Sparkles size={16} />
                <span>{t('custom_banner_btn')}</span>
                <ArrowRight size={16} />
              </button>
            </div>

            {!compact && (
              <div
                className="desktop-only"
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end'
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    maxWidth: '380px',
                    height: '220px',
                    borderRadius: 'var(--radius-md)',
                    overflow: 'hidden',
                    border: '1px solid rgba(200, 155, 109, 0.35)',
                    boxShadow: '0 12px 35px rgba(0, 0, 0, 0.45)'
                  }}
                >
                  <img
                    src={resolveAssetUrl('/images/table-walnut.jpg')}
                    alt={t('custom_banner_title')}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background: 'linear-gradient(to top, rgba(12,13,15,0.85) 5%, transparent 65%)'
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      bottom: '12px',
                      left: '14px',
                      right: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      color: '#F8F6F2',
                      fontSize: '12px',
                      fontWeight: '600'
                    }}
                  >
                    <span>{t('custom_wood_walnut')} • {t('custom_resin_ocean')}</span>
                    <span className="badge-pill badge-gold" style={{ fontSize: '10px', padding: '2px 8px' }}>
                      AHK BESPOKE
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

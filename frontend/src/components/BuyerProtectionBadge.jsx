import React from 'react';
import { ShieldCheck, Camera, Award, Truck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const BuyerProtectionBadge = ({ compact = false, style = {} }) => {
  const { t } = useLanguage();

  return (
    <div
      style={{
        background: 'linear-gradient(135deg, rgba(52, 211, 153, 0.08) 0%, rgba(200, 155, 109, 0.1) 100%)',
        border: '1px solid rgba(52, 211, 153, 0.3)',
        borderRadius: 'var(--radius-md)',
        padding: compact ? '12px 14px' : '14px 16px',
        marginTop: compact ? '14px' : '16px',
        ...style
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
        <div
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '9px',
            background: 'rgba(52, 211, 153, 0.16)',
            border: '1px solid rgba(52, 211, 153, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            marginTop: '1px'
          }}
        >
          <ShieldCheck size={17} color="#34D399" />
        </div>

        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontSize: '13px',
              fontWeight: '700',
              color: 'var(--text-heading)',
              marginBottom: '4px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              flexWrap: 'wrap'
            }}
          >
            <span>{t('buyer_protection_title')}</span>
            <span
              className="badge-pill badge-green"
              style={{ fontSize: '9px', padding: '1px 7px' }}
            >
              AHK SAFE
            </span>
          </div>

          <p
            style={{
              fontSize: '12px',
              lineHeight: '1.5',
              color: 'var(--text-secondary)',
              margin: 0
            }}
          >
            {t('buyer_protection_desc')}
          </p>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '10px',
              marginTop: '8px',
              fontSize: '11px',
              color: 'var(--text-muted)'
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Camera size={12} color="var(--wood-light)" />
              {t('buyer_protection_pill_media')}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Award size={12} color="var(--wood-light)" />
              {t('buyer_protection_pill_warranty')}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Truck size={12} color="#34D399" />
              {t('buyer_protection_pill_delivery')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

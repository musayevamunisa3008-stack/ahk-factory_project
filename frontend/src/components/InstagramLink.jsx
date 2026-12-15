import React from 'react';
import { useLanguage } from '../context/LanguageContext';

export const INSTAGRAM_URL = 'https://www.instagram.com/ahk_uz';
export const INSTAGRAM_HANDLE = '@ahk_uz';

export const InstagramIcon = ({ size = 18, color = 'currentColor' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
  >
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

export const InstagramLink = ({ variant = 'pill', style = {} }) => {
  const { t } = useLanguage();

  if (variant === 'card') {
    return (
      <a
        href={INSTAGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '12px',
          padding: '12px 16px',
          borderRadius: 'var(--radius-md)',
          background: 'linear-gradient(135deg, rgba(158, 11, 15, 0.14) 0%, rgba(200, 155, 109, 0.14) 100%)',
          border: '1px solid var(--border-accent)',
          color: 'var(--text-heading)',
          textDecoration: 'none',
          transition: 'all 0.2s ease',
          ...style
        }}
      >
        <div
          style={{
            width: '36px',
            height: '36px',
            borderRadius: '10px',
            background: 'linear-gradient(135deg, #F58529 0%, #DD2A7B 50%, #8134AF 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            boxShadow: '0 4px 12px rgba(221, 42, 123, 0.3)'
          }}
        >
          <InstagramIcon size={18} color="#FFFFFF" />
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-heading)' }}>
            {t('instagram_follow_title')}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--wood-light)', fontWeight: '600' }}>
            {INSTAGRAM_HANDLE} • {t('instagram_follow_sub')}
          </div>
        </div>
      </a>
    );
  }

  return (
    <a
      href={INSTAGRAM_URL}
      target="_blank"
      rel="noopener noreferrer"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        padding: '8px 13px',
        borderRadius: 'var(--radius-full)',
        background: 'var(--bg-surface-subtle)',
        border: '1px solid var(--border-accent)',
        color: 'var(--text-heading)',
        fontSize: '13px',
        fontWeight: '600',
        textDecoration: 'none',
        transition: 'all 0.2s ease',
        ...style
      }}
    >
      <span
        style={{
          width: '22px',
          height: '22px',
          borderRadius: '6px',
          background: 'linear-gradient(135deg, #F58529 0%, #DD2A7B 55%, #8134AF 100%)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}
      >
        <InstagramIcon size={13} color="#FFFFFF" />
      </span>
      <span>{t('instagram_label')} {INSTAGRAM_HANDLE}</span>
    </a>
  );
};

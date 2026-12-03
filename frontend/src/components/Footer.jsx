import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import { Sparkles, MapPin, Phone, Mail, Clock, ShieldCheck, Award } from 'lucide-react';

export const Footer = ({ setActivePage }) => {
  const { t } = useLanguage();

  return (
    <footer
      style={{
        backgroundColor: 'var(--bg-footer)',
        borderTop: '1px solid var(--border-subtle)',
        padding: '44px 0 28px 0',
        marginTop: '48px',
        color: 'var(--text-secondary)'
      }}
    >
      <div className="container">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: '28px',
            marginBottom: '36px'
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, #E0B68A 0%, #C89B6D 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Sparkles size={18} color="#0C0D0F" />
              </div>
              <span
                style={{
                  fontFamily: 'var(--font-heading)',
                  fontSize: '19px',
                  fontWeight: '800',
                  color: 'var(--text-heading)',
                  letterSpacing: '0.06em'
                }}
              >
                Ahk Factory
              </span>
            </div>
            <p style={{ fontSize: '13px', lineHeight: '1.6', color: 'var(--text-muted)', marginBottom: '14px' }}>
              {t('footer_text')}
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--wood-light)', fontSize: '13px' }}>
              <ShieldCheck size={16} />
              <span>{t('warranty_val')}</span>
            </div>
          </div>

          <div>
            <h4 style={{ color: 'var(--text-heading)', fontSize: '15px', fontWeight: '600', marginBottom: '14px' }}>
              {t('cat_title')}
            </h4>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
              {[t('cat_tables'), t('cat_wardrobes'), t('cat_chairs'), t('cat_doors')].map((label) => (
                <li key={label}>
                  <button
                    onClick={() => setActivePage('catalog')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                      padding: 0
                    }}
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 style={{ color: 'var(--text-heading)', fontSize: '15px', fontWeight: '600', marginBottom: '14px' }}>
              {t('nav_about')}
            </h4>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
              <li style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                <MapPin size={15} color="var(--wood-warm)" style={{ marginTop: '2px', flexShrink: 0 }} />
                <span>г. Ташкент, Мирабадский район, ул. Нукус, 29 ({t('footer_showroom')})</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={15} color="var(--wood-warm)" style={{ flexShrink: 0 }} />
                <span>10:00 - 21:00</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Phone size={15} color="var(--wood-warm)" style={{ flexShrink: 0 }} />
                <span>+998 (71) 200-45-67</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Mail size={15} color="var(--wood-warm)" style={{ flexShrink: 0 }} />
                <span>atelier@ahkfactory.uz</span>
              </li>
            </ul>
          </div>

          <div>
            <h4 style={{ color: 'var(--text-heading)', fontSize: '15px', fontWeight: '600', marginBottom: '14px' }}>
              Стандарты качества
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Award size={15} color="var(--wood-warm)" style={{ flexShrink: 0 }} />
                <span>Европейская фурнитура Blum и AGB</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={15} color="var(--wood-warm)" style={{ flexShrink: 0 }} />
                <span>Эко-масла Rubio Monocoat</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={15} color="var(--wood-warm)" style={{ flexShrink: 0 }} />
                <span>Контроль влажности 8±2%</span>
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            fontSize: '12px',
            color: 'var(--text-muted)'
          }}
        >
          <div>© {new Date().getFullYear()} Ahk Factory. {t('footer_rights')}</div>
          <div style={{ display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span>Политика конфиденциальности</span>
            <span>Договор оферты</span>
            <button
              onClick={() => setActivePage('admin')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                fontSize: '12px',
                textDecoration: 'underline'
              }}
            >
              {t('footer_admin_link')}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

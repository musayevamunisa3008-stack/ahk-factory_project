import React from 'react';
import { Heart } from 'lucide-react';
import { useFavorites } from '../context/FavoritesContext';
import { useLanguage } from '../context/LanguageContext';

export const FavoriteButton = ({ product, size = 16, style = {} }) => {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { t } = useLanguage();

  if (!product) return null;
  const active = isFavorite(product.id);

  const handleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleFavorite(product);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={active ? t('fav_added') : t('fav_add')}
      title={active ? t('fav_added') : t('fav_add')}
      style={{
        position: 'absolute',
        top: '8px',
        right: '8px',
        zIndex: 20,
        width: '34px',
        height: '34px',
        borderRadius: '50%',
        background: active ? 'rgba(239, 68, 68, 0.16)' : 'rgba(12, 13, 15, 0.72)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        border: active ? '1px solid rgba(239, 68, 68, 0.65)' : '1px solid rgba(255, 255, 255, 0.18)',
        color: active ? '#EF4444' : '#F8F6F2',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.2s ease, border-color 0.2s ease',
        transform: active ? 'scale(1.06)' : 'scale(1)',
        ...style
      }}
    >
      <Heart
        size={size}
        fill={active ? '#EF4444' : 'none'}
        stroke={active ? '#EF4444' : 'currentColor'}
        strokeWidth={2}
      />
    </button>
  );
};

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useCart } from './CartContext';
import { useLanguage } from './LanguageContext';

const FAVORITES_STORAGE_KEY = 'ahk_favorites';

const FavoritesContext = createContext(null);

export const FavoritesProvider = ({ children }) => {
  const { showToast } = useCart();
  const { t, tProduct } = useLanguage();

  const [favoriteIds, setFavoriteIds] = useState(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favoriteIds));
    } catch (e) {
      console.error('Error saving favorites to localStorage:', e);
    }
  }, [favoriteIds]);

  const isFavorite = useCallback(
    (productId) => favoriteIds.some((id) => String(id) === String(productId)),
    [favoriteIds]
  );

  const toggleFavorite = useCallback(
    (product) => {
      if (!product || product.id === undefined || product.id === null) return;
      const targetId = product.id;
      const localized = tProduct ? tProduct(product) : product;
      const title = localized?.title || product.title || '';
      const currentlySaved = favoriteIds.some((id) => String(id) === String(targetId));

      setFavoriteIds((prev) => {
        if (prev.some((id) => String(id) === String(targetId))) {
          return prev.filter((id) => String(id) !== String(targetId));
        }
        return [targetId, ...prev];
      });

      if (showToast) {
        if (currentlySaved) {
          showToast(`«${title}» ${t('fav_removed_toast')}`, 'info');
        } else {
          showToast(`«${title}» ${t('fav_added_toast')}`, 'success');
        }
      }
    },
    [favoriteIds, showToast, t, tProduct]
  );

  const removeFavorite = useCallback((productId) => {
    setFavoriteIds((prev) => prev.filter((id) => String(id) !== String(productId)));
  }, []);

  const clearFavorites = useCallback(() => {
    setFavoriteIds([]);
  }, []);

  return (
    <FavoritesContext.Provider
      value={{
        favoriteIds,
        favoritesCount: favoriteIds.length,
        isFavorite,
        toggleFavorite,
        removeFavorite,
        clearFavorites
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
};

export const useFavorites = () => {
  const ctx = useContext(FavoritesContext);
  if (!ctx) {
    throw new Error('useFavorites must be used within a FavoritesProvider');
  }
  return ctx;
};

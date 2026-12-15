import React, { useState, useEffect } from 'react';
import { DeviceModeProvider, useDeviceMode } from './context/DeviceModeContext';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import { CurrencyProvider } from './context/CurrencyContext';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { FavoritesProvider } from './context/FavoritesContext';
import { OrderNotificationsProvider } from './context/OrderNotificationsContext';
import { Navbar } from './components/Navbar';
import { BottomNav } from './components/BottomNav';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { CatalogPage } from './components/CatalogPage';
import { FavoritesPage } from './components/FavoritesPage';
import { ProductDetailPage } from './components/ProductDetailPage';
import { CartCheckoutPage } from './components/CartCheckoutPage';
import { AdminPage } from './components/AdminPage';
import { AuthModal } from './components/AuthModal';
import { MyOrdersModal } from './components/MyOrdersModal';
import { CustomProjectModal } from './components/CustomProjectModal';
import { QuickViewModal } from './components/QuickViewModal';
import { DeviceSelectorModal } from './components/DeviceSelectorModal';
import { DeviceModeFloatingSwitch } from './components/DeviceModeFloatingSwitch';
import { Toast } from './components/Toast';
import { INITIAL_PRODUCTS } from './data/initialProducts';
import { getApiUrl, resolveAssetUrl } from './config/api';
import { getStoredProducts, fetchCloudOrders } from './services/storageService';

const mapProductImages = (items) => {
  if (!Array.isArray(items)) return [];
  return items.map((p) => ({
    ...p,
    in_stock: true,
    madeToOrder: p.madeToOrder !== false,
    productionTime: p.productionTime || '7–14 дней',
    image_url: resolveAssetUrl(p.image_url)
  }));
};

export function AppContent() {
  const { isMobile } = useDeviceMode();
  const [activePage, setActivePage] = useState('home');
  const [selectedCategory, setSelectedCategory] = useState('все');
  const [products, setProducts] = useState(() => mapProductImages(INITIAL_PRODUCTS));
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [myOrdersOpen, setMyOrdersOpen] = useState(false);
  const [customProjectModalOpen, setCustomProjectModalOpen] = useState(false);

  const openProductDetail = (product) => {
    setSelectedProduct(product);
    setActivePage('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeProduct = selectedProduct
    ? products.find((p) => String(p.id) === String(selectedProduct.id)) || selectedProduct
    : null;

  const fetchProducts = async () => {
    try {
      const res = await fetch(getApiUrl('/api/products'));
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setProducts(mapProductImages(data));
          return;
        }
      }
    } catch (e) {}

    const stored = getStoredProducts();
    setProducts(mapProductImages(stored.length > 0 ? stored : INITIAL_PRODUCTS));
  };

  useEffect(() => {
    fetchProducts();
    const onProductsUpdated = () => fetchProducts();
    window.addEventListener('ahk_products_updated', onProductsUpdated);

    fetchCloudOrders().catch(() => {});
    const onOnline = () => fetchCloudOrders().catch(() => {});
    window.addEventListener('online', onOnline);

    return () => {
      window.removeEventListener('ahk_products_updated', onProductsUpdated);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  useEffect(() => {
    const syncRouteFromLocation = () => {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      const search = new URLSearchParams(window.location.search);
      if (path.endsWith('/admin') || hash === '#admin' || search.get('page') === 'admin') {
        setActivePage('admin');
      }
    };
    syncRouteFromLocation();
    window.addEventListener('hashchange', syncRouteFromLocation);
    window.addEventListener('popstate', syncRouteFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncRouteFromLocation);
      window.removeEventListener('popstate', syncRouteFromLocation);
    };
  }, []);

  return (
    <>
      <div className={`app-shell ${isMobile ? 'device-wrapper-mobile' : ''}`}>
        <Navbar
          activePage={activePage}
          setActivePage={setActivePage}
          openMyOrders={() => setMyOrdersOpen(true)}
        />

        <main style={{ flex: 1, minWidth: 0 }}>
          {activePage === 'home' && (
            <HomePage
              setActivePage={setActivePage}
              setSelectedCategory={setSelectedCategory}
              onQuickView={(p) => setQuickViewProduct(p)}
              onOpenProduct={openProductDetail}
              onOpenCustomOrder={() => setCustomProjectModalOpen(true)}
              products={products}
            />
          )}

          {activePage === 'catalog' && (
            <CatalogPage
              products={products}
              selectedCategory={selectedCategory}
              setSelectedCategory={setSelectedCategory}
              onQuickView={(p) => setQuickViewProduct(p)}
              onOpenProduct={openProductDetail}
              onOpenCustomOrder={() => setCustomProjectModalOpen(true)}
            />
          )}

          {activePage === 'favorites' && (
            <FavoritesPage
              products={products}
              setActivePage={setActivePage}
              onQuickView={(p) => setQuickViewProduct(p)}
              onOpenProduct={openProductDetail}
            />
          )}

          {activePage === 'product' && activeProduct && (
            <ProductDetailPage
              product={activeProduct}
              allProducts={products}
              onBack={() => setActivePage('catalog')}
              onSelectProduct={openProductDetail}
              onQuickView={(p) => setQuickViewProduct(p)}
            />
          )}

          {activePage === 'product' && !activeProduct && (
            <CatalogPage
              products={products}
              selectedCategory={selectedCategory}
              setSelectedCategory={setSelectedCategory}
              onQuickView={(p) => setQuickViewProduct(p)}
              onOpenProduct={openProductDetail}
            />
          )}

          {activePage === 'cart' && (
            <CartCheckoutPage
              setActivePage={setActivePage}
              openMyOrders={() => setMyOrdersOpen(true)}
            />
          )}

          {activePage === 'admin' && (
            <AdminPage
              setActivePage={setActivePage}
              products={products}
              refreshProducts={fetchProducts}
            />
          )}
        </main>

        <Footer setActivePage={setActivePage} />

        <BottomNav
          activePage={activePage}
          setActivePage={setActivePage}
          openMyOrders={() => setMyOrdersOpen(true)}
        />
      </div>

      <DeviceSelectorModal />
      <DeviceModeFloatingSwitch />
      <AuthModal />
      <MyOrdersModal isOpen={myOrdersOpen} onClose={() => setMyOrdersOpen(false)} />
      <CustomProjectModal
        isOpen={customProjectModalOpen}
        onClose={() => setCustomProjectModalOpen(false)}
      />
      <QuickViewModal
        product={quickViewProduct}
        allProducts={products}
        onClose={() => setQuickViewProduct(null)}
        onOpenProduct={openProductDetail}
        onSelectProduct={openProductDetail}
      />
      <Toast />
    </>
  );
}

export default function App() {
  return (
    <DeviceModeProvider>
      <ThemeProvider>
        <LanguageProvider>
          <CurrencyProvider>
            <AuthProvider>
              <CartProvider>
                <OrderNotificationsProvider>
                  <FavoritesProvider>
                    <AppContent />
                  </FavoritesProvider>
                </OrderNotificationsProvider>
              </CartProvider>
            </AuthProvider>
          </CurrencyProvider>
        </LanguageProvider>
      </ThemeProvider>
    </DeviceModeProvider>
  );
}

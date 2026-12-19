import { collections, DEFAULT_SITE_ORIGIN, productMetadata } from '../server/services/catalogPages.mjs';
import { setPageSeo } from './lib/seo';
import { getStorefrontAttribution } from './lib/attribution';
import React, { useEffect, Suspense } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Footer } from './components/Footer';
import { BundlePicker } from './components/BundlePicker';
import { CartDrawer } from './components/CartDrawer';
import { WishlistDrawer } from './components/WishlistDrawer';
import { CompareDrawer } from './components/CompareDrawer';
import { QuickViewModal } from './components/QuickViewModal';
import { StyleProfileModal } from './components/StyleProfileModal';
import { AuthModal } from './components/AuthModal';
import { HybridAssistantDrawer } from './components/HybridAssistantDrawer';
import { FloatingSupportWidget } from './components/FloatingSupportWidget';
import { PageSkeleton } from './components/PageSkeleton';
import { BackToTopButton } from './components/BackToTopButton';
import { FirstOrderWelcomeModal } from './components/FirstOrderWelcomeModal';
import { HomePage } from './pages/HomePage';

// Route-level code splitting keeps initial JS payload light & snappy (< 250 kB)
const ShopPage = React.lazy(() => import('./pages/ShopPage').then((m) => ({ default: m.ShopPage })));
const ProductDetailPage = React.lazy(() =>
  import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const AboutPage = React.lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const StoresPage = React.lazy(() => import('./pages/StoresPage').then((m) => ({ default: m.StoresPage })));
const AiStylistPage = React.lazy(() => import('./pages/AiStylistPage').then((m) => ({ default: m.AiStylistPage })));
const ClosetPage = React.lazy(() => import('./pages/ClosetPage').then((m) => ({ default: m.ClosetPage })));
const OutfitValuePage = React.lazy(() =>
  import('./pages/OutfitValuePage').then((m) => ({ default: m.OutfitValuePage }))
);
const CapsuleWardrobePage = React.lazy(() =>
  import('./pages/CapsuleWardrobePage').then((m) => ({ default: m.CapsuleWardrobePage }))
);
const LookFinderPage = React.lazy(() => import('./pages/LookFinderPage').then((m) => ({ default: m.LookFinderPage })));
const VirtualFittingPage = React.lazy(() =>
  import('./pages/VirtualFittingPage').then((m) => ({ default: m.VirtualFittingPage }))
);
const CheckoutPage = React.lazy(() => import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const AccountPage = React.lazy(() => import('./pages/AccountPage').then((m) => ({ default: m.AccountPage })));
const AdminPage = React.lazy(() => import('./pages/AdminPage'));
const NotFoundPage = React.lazy(() => import('./pages/NotFoundPage'));

function ScrollToTop() {
  const { pathname, hash, search } = useLocation();
  useEffect(() => { getStorefrontAttribution(); }, [pathname, search]);
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname, hash]);
  return null;
}

function StorefrontMetadata() {
  const { pathname, search } = useLocation();
  const { products, meta } = useApp();
  useEffect(() => {
    const origin = meta?.siteOrigin || DEFAULT_SITE_ORIGIN;
    const productPath = pathname.match(/^\/product\/([^/]+)\/?$/);
    if (productPath) {
      const product = products.find((entry) => entry.id === productPath[1] || entry.sku === productPath[1]);
      if (product) setPageSeo(productMetadata(product, origin, new URLSearchParams(search).get('color')));
      return;
    }
    const collection = Object.hasOwn(collections, pathname) ? collections[pathname] : undefined;
    setPageSeo({
      title: collection ? collection.title + ' | FitMate' : 'FitMate — Thời trang nam và nữ',
      description: collection?.description || 'Thời trang FitMate với gợi ý phối đồ và bảng số đo theo sản phẩm.',
      canonical: new URL(pathname, origin).href,
    });
  }, [pathname, search, products, meta?.siteOrigin]);
  return null;
}

function HomeWelcome() {
  const { pathname } = useLocation();
  return pathname === '/' ? <FirstOrderWelcomeModal /> : null;
}

function ToastOverlay() {
  const { toasts } = useApp();
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-22 right-4 z-[70] flex flex-col gap-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`rounded-xl border px-4 py-3 text-[13.5px] font-medium shadow-xl ${
            t.type === 'warning'
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : t.type === 'info'
              ? 'border-[#E5E7EB] bg-white text-[#141722]'
              : 'border-[#141722] bg-[#141722] text-white'
          }`}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <div className="flex min-h-screen flex-col bg-white text-[#141722]">
          <ScrollToTop />
          <StorefrontMetadata />
          <Navbar />
          <main className="flex-1">
            <Suspense fallback={<PageSkeleton />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/shop" element={<ShopPage key="shop" />} />
                {Object.keys(collections).map((pathname) =>
                  <Route key={pathname} path={pathname} element={<ShopPage key={pathname} />} />)}
                <Route path="/product/:id" element={<ProductDetailPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/stores" element={<StoresPage />} />
                <Route path="/stylist" element={<AiStylistPage />} />
                <Route path="/closet" element={<ClosetPage />} />
                <Route path="/outfit-value" element={<OutfitValuePage />} />
                <Route path="/capsule" element={<CapsuleWardrobePage />} />
                <Route path="/look-finder" element={<LookFinderPage />} />
                <Route path="/fitting-room" element={<VirtualFittingPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </main>
          <Footer />
          <MobileBottomNav />
          <CartDrawer />
          <BundlePicker />
          <WishlistDrawer />
          <CompareDrawer />
          <QuickViewModal />
          <HomeWelcome />
          <StyleProfileModal />
          <AuthModal />
          <HybridAssistantDrawer />
          <BackToTopButton />
          <FloatingSupportWidget />
          <ToastOverlay />
        </div>
      </AppProvider>
    </BrowserRouter>
  );
}

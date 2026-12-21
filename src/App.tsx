import { collections, DEFAULT_SITE_ORIGIN, productMetadata } from '../server/services/catalogPages.mjs';
import { setPageSeo } from './lib/seo';
import { getStorefrontAttribution } from './lib/attribution';
import React, { useEffect, Suspense } from 'react';
import { BrowserRouter, Link, Navigate, Routes, Route, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { HolidaySnowfall } from './components/HolidaySnowfall';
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
import { FitMateLogo } from './components/FitMateLogo';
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
const OutfitPollPage = React.lazy(() =>
  import('./pages/OutfitPollPage').then((m) => ({ default: m.OutfitPollPage }))
);
const TripPackerPage = React.lazy(() =>
  import('./pages/TripPackerPage').then((m) => ({ default: m.TripPackerPage }))
);
const CheckoutPage = React.lazy(() => import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const OrdersPage = React.lazy(() => import('./pages/OrdersPage').then((m) => ({ default: m.OrdersPage })));
const AccountPage = React.lazy(() => import('./pages/AccountPage').then((m) => ({ default: m.AccountPage })));
const AdminPage = React.lazy(() => import('./pages/AdminPage'));
const NotFoundPage = React.lazy(() => import('./pages/NotFoundPage'));
const Wardrobe3DPage = React.lazy(() => import('./pages/Wardrobe3DPage'));
import { StudioHubShell } from './components/StudioHubShell';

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

function ToastOverlay() {
  const { toasts, cartOpen } = useApp();
  const { pathname } = useLocation();
  if (!toasts.length || pathname === '/checkout') return null;
  return (
    <div className={`pointer-events-none fixed right-4 z-[70] flex max-w-[calc(100vw-2rem)] flex-col gap-2 sm:max-w-sm ${cartOpen ? 'bottom-46 sm:bottom-40' : 'bottom-22'}`}>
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

function StorefrontLayout() {
  const { pathname } = useLocation();
  const { lang, setCartOpen } = useApp();
  const checkout = pathname === '/checkout';
  const vi = lang === 'vi';
  return (
        <div className="flex min-h-screen flex-col bg-white text-[#141722]">
          <ScrollToTop />
          <StorefrontMetadata />
          {checkout ? (
            <header className="border-b border-[#E5E7EB] bg-white">
              <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
                <Link to="/" aria-label="FitMate"><FitMateLogo /></Link>
                <button type="button" onClick={() => setCartOpen(true)} className="text-sm font-semibold underline underline-offset-4">
                  {vi ? 'Về giỏ hàng' : 'Back to cart'}
                </button>
              </div>
            </header>
          ) : <Navbar />}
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
                {/* Unified FitMate Studio Workspace (all 8 smart styling, try-on & wardrobe tools in 1 hub) */}
                <Route path="/studio" element={<StudioHubShell><AiStylistPage /></StudioHubShell>} />
                <Route path="/stylist" element={<StudioHubShell><AiStylistPage /></StudioHubShell>} />
                <Route path="/closet" element={<StudioHubShell><ClosetPage /></StudioHubShell>} />
                <Route path="/outfit-value" element={<StudioHubShell><OutfitValuePage /></StudioHubShell>} />
                <Route path="/capsule" element={<StudioHubShell><CapsuleWardrobePage /></StudioHubShell>} />
                <Route path="/look-finder" element={<StudioHubShell><LookFinderPage /></StudioHubShell>} />
                <Route path="/fitting-room" element={<StudioHubShell><VirtualFittingPage /></StudioHubShell>} />
                <Route path="/poll" element={<StudioHubShell><OutfitPollPage /></StudioHubShell>} />
                <Route path="/poll/:id" element={<StudioHubShell><OutfitPollPage /></StudioHubShell>} />
                <Route path="/trip-packer" element={<StudioHubShell><TripPackerPage /></StudioHubShell>} />
                <Route path="/wardrobe-3d" element={<StudioHubShell><Wardrobe3DPage /></StudioHubShell>} />
                {/* Unified Checkout, Order Lookup & Account Hubs */}
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/cart" element={<Navigate to="/checkout" replace />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </main>
          {!checkout && !pathname.startsWith('/product/') && !pathname.startsWith('/admin') && <HolidaySnowfall />}
          {!checkout && <><Footer /><MobileBottomNav /></>}
          <CartDrawer />
          <BundlePicker />
          <WishlistDrawer />
          <CompareDrawer />
          <QuickViewModal />
          <StyleProfileModal />
          <AuthModal />
          <HybridAssistantDrawer />
          {/* One floating stack (support + back-to-top) instead of separate buttons that overlapped */}
          {!checkout && !pathname.startsWith('/admin') && <FloatingSupportWidget />}
          <ToastOverlay />
        </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <StorefrontLayout />
      </AppProvider>
    </BrowserRouter>
  );
}

import { collections, DEFAULT_SITE_ORIGIN, productMetadata } from '../server/services/catalogPages.mjs';
import { setPageSeo } from './lib/seo';
import { getStorefrontAttribution } from './lib/attribution';
import { captureAffiliateClick } from './lib/affiliate';
import React, { useEffect, Suspense } from 'react';
import { BrowserRouter, Link, Navigate, Routes, Route, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { HolidaySnowfall } from './components/HolidaySnowfall';
import { SettledSnow } from './components/SettledSnow';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Footer } from './components/Footer';
import { BundlePicker } from './components/BundlePicker';
import { CartDrawer } from './components/CartDrawer';
import { WishlistDrawer } from './components/WishlistDrawer';
import { CompareDrawer } from './components/CompareDrawer';
import { QuickViewModal } from './components/QuickViewModal';
import { ProductModelHost } from './components/product3d/ProductModelHost';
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
const PolicyPage = React.lazy(() => import('./pages/PolicyPage').then((m) => ({ default: m.PolicyPage })));
const AiStylistPage = React.lazy(() => import('./pages/AiStylistPage').then((m) => ({ default: m.AiStylistPage })));
const VirtualFittingPage = React.lazy(() =>
  import('./pages/VirtualFittingPage').then((m) => ({ default: m.VirtualFittingPage }))
);
const Product3DPage = React.lazy(() => import('./pages/Product3DPage').then((m) => ({ default: m.Product3DPage })));
const OutfitPollPage = React.lazy(() =>
  import('./pages/OutfitPollPage').then((m) => ({ default: m.OutfitPollPage }))
);
const CheckoutPage = React.lazy(() => import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const OrdersPage = React.lazy(() => import('./pages/OrdersPage').then((m) => ({ default: m.OrdersPage })));
const AccountPage = React.lazy(() => import('./pages/AccountPage').then((m) => ({ default: m.AccountPage })));
const ResetPasswordPage = React.lazy(() => import('./pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })));
const AffiliatePage = React.lazy(() => import('./pages/AffiliatePage').then((m) => ({ default: m.AffiliatePage })));
const AdminPage = React.lazy(() => import('./pages/AdminPage'));
const NotFoundPage = React.lazy(() => import('./pages/NotFoundPage'));
import { StudioHubShell } from './components/StudioHubShell';

function ScrollToTop() {
  const { pathname, hash, search } = useLocation();
  useEffect(() => {
    getStorefrontAttribution();
    captureAffiliateClick(pathname, search);
  }, [pathname, search]);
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

const PAGE_TITLES: Record<string, string> = {
  '/about': 'Câu chuyện FitMate 101',
  '/stores': 'Giao nhận và đổi trả 15 ngày',
  '/returns': 'Chính sách đổi trả',
  '/privacy': 'Chính sách bảo mật',
  '/terms': 'Điều khoản sử dụng',
  '/studio': 'Phối đồ AI',
  '/stylist': 'Phối đồ AI',
  '/fitting-room': 'Phòng thử đồ trực tuyến',
  '/3d-view': 'Xem đồ 3D',
  '/checkout': 'Thanh toán',
  '/orders': 'Tra cứu đơn hàng và đổi size',
  '/account': 'Tài khoản FitClub',
  '/reset-password': 'Đặt lại mật khẩu',
  '/affiliate': 'Tiếp thị liên kết',
  '/admin': 'Trang làm việc',
};

function pageTitle(pathname: string, search: string) {
  if (pathname === '/') return 'FitMate — Thời trang nam và nữ';
  const params = new URLSearchParams(search);
  let title = PAGE_TITLES[pathname.startsWith('/admin/') ? '/admin' : pathname.replace(/\/$/, '')];
  if (pathname === '/shop') {
    const query = params.get('q');
    const audience = { nam: 'Thời trang nam', nu: 'Thời trang nữ', unisex: 'Thời trang unisex' }[params.get('gender') || ''];
    title = query ? `Tìm “${query}”` : params.get('sub') || audience || (params.get('promo') ? 'Ưu đãi đặc biệt' : 'Tất cả sản phẩm');
  } else if (pathname.startsWith('/poll')) {
    title = 'Góp ý chọn bộ đồ';
  }
  return (title || 'Không tìm thấy trang') + ' | FitMate';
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
      else if (products.length) setPageSeo({ title: 'Không tìm thấy sản phẩm | FitMate' });
      return;
    }
    const collection = Object.hasOwn(collections, pathname) ? collections[pathname] : undefined;
    setPageSeo({
      title: collection ? collection.title + ' | FitMate' : pageTitle(pathname, search),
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
  // In the back office the bottom of the screen holds the save and confirm buttons, so messages sit at the top
  const admin = pathname.startsWith('/admin');
  return (
    <div className={`pointer-events-none fixed right-4 z-[70] flex max-w-[calc(100vw-2rem)] flex-col gap-2 sm:max-w-sm ${admin ? 'top-16 lg:top-4' : cartOpen ? 'bottom-46 sm:bottom-40' : 'bottom-22'}`}>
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
  // The back office is a workplace of its own: no shop menu, footer or floating buttons around it
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return (
      <>
        <ScrollToTop />
        <StorefrontMetadata />
        <Suspense fallback={<PageSkeleton />}>
          <Routes><Route path="/admin/*" element={<AdminPage />} /></Routes>
        </Suspense>
        <ToastOverlay />
      </>
    );
  }
  return (
        <div className="relative flex min-h-screen flex-col bg-white text-[#141722]">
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
                {(['returns', 'privacy', 'terms'] as const).map((page) =>
                  <Route key={page} path={`/${page}`} element={<PolicyPage page={page} />} />)}
                {/* Unified FitMate Studio Workspace (AI stylist, virtual try-on, 3D product view & QR poll) */}
                <Route path="/studio" element={<StudioHubShell><AiStylistPage /></StudioHubShell>} />
                <Route path="/stylist" element={<StudioHubShell><AiStylistPage /></StudioHubShell>} />
                <Route path="/fitting-room" element={<StudioHubShell><VirtualFittingPage /></StudioHubShell>} />
                <Route path="/3d-view" element={<StudioHubShell><Product3DPage /></StudioHubShell>} />
                <Route path="/wardrobe-3d" element={<Navigate to="/3d-view" replace />} />
                <Route path="/poll" element={<OutfitPollPage />} />
                <Route path="/poll/:id" element={<OutfitPollPage />} />
                {/* Removed tools (closet & capsule, trip packer, shop by photo): old links open the Studio instead of a 404 */}
                {['/closet', '/outfit-value', '/capsule', '/trip-packer', '/look-finder'].map((path) => (
                  <Route key={path} path={path} element={<Navigate to="/studio" replace />} />
                ))}
                {/* Unified Checkout, Order Lookup & Account Hubs */}
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/cart" element={<Navigate to="/checkout" replace />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/account" element={<AccountPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/affiliate" element={<AffiliatePage />} />
                                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </main>
          {!checkout && !pathname.startsWith('/product/') && !pathname.startsWith('/3d-view') && <HolidaySnowfall />}
          {!checkout && <SettledSnow />}
          {!checkout && <><Footer /><MobileBottomNav /></>}
          <CartDrawer />
          <BundlePicker />
          <WishlistDrawer />
          <CompareDrawer />
          <QuickViewModal />
          <ProductModelHost />
          <StyleProfileModal />
          <AuthModal />
          <HybridAssistantDrawer />
          {/* One floating stack (support + back-to-top) instead of separate buttons that overlapped */}
          {!checkout && <FloatingSupportWidget />}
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

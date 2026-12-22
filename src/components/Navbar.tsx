import { formatVnd as money } from '../lib/api';
import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Heart,
  User,
  Search,
  Menu,
  X,
  ChevronDown,
  LogOut,
  Shirt,
  Package,
  Sliders,
  Ticket,
  ArrowRight,
  MapPin,
  Check,
  Sparkles,
  Snowflake,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FitMateLogo } from './FitMateLogo';
import { NotificationBell } from './NotificationBell';
import { getSnowEnabled, isSnowSeason, toggleSnowEnabled } from './HolidaySnowfall';
import { matchesSearch } from '../lib/searchText';
import { STUDIO_PRIMARY_TABS, isStudioRoute } from './StudioHubShell';
import { formatVnd } from '../lib/api';
import type { AppLang } from '../lib/i18n';

type MegaKey = 'nam' | 'nu' | 'phukien';

interface MegaColumn {
  title: string;
  to: string;
  links: Array<{ label: string; to: string; badge?: string }>;
}

/** Crisp circular Vietnam flag SVG (never falls back to "VN" text on Windows) */
function VietnamFlagIcon({ className = 'h-[18px] w-[18px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0 rounded-full shadow-2xs`} aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#DA251D" />
      <polygon
        points="12,5.4 13.7,10.2 18.8,10.2 14.7,13.2 16.2,18.1 12,15.1 7.8,18.1 9.3,13.2 5.2,10.2 10.3,10.2"
        fill="#FFCD00"
      />
    </svg>
  );
}

/** Crisp circular UK/English flag SVG */
function EnglishFlagIcon({ className = 'h-[18px] w-[18px]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0 rounded-full shadow-2xs`} aria-hidden="true">
      <clipPath id="uk-round">
        <circle cx="12" cy="12" r="12" />
      </clipPath>
      <g clipPath="url(#uk-round)">
        <rect width="24" height="24" fill="#012169" />
        <path d="M0,0 L24,24 M24,0 L0,24" stroke="#FFF" strokeWidth="4.2" />
        <path d="M0,0 L24,24 M24,0 L0,24" stroke="#C8102E" strokeWidth="2.1" />
        <path d="M12,0 V24 M0,12 H24" stroke="#FFF" strokeWidth="6.4" />
        <path d="M12,0 V24 M0,12 H24" stroke="#C8102E" strokeWidth="3.6" />
      </g>
    </svg>
  );
}

function getMegaMenus(vi: boolean): Record<
  MegaKey,
  {
    label: string;
    columns: MegaColumn[];
    occasions: Array<{ label: string; to: string }>;
    promoCard: { tag: string; title: string; subtitle: string; image: string; to: string };
  }
> {
  return {
    nam: {
      label: vi ? 'NAM' : 'MEN',
      columns: [
        {
          title: vi ? 'TẤT CẢ ĐỒ NAM' : 'ALL MENSWEAR',
          to: '/shop?gender=nam',
          links: [
            { label: vi ? 'Xem tất cả sản phẩm Nam' : 'Shop all Men', to: '/shop?gender=nam' },
            { label: vi ? 'Bán chạy nhất' : 'Best Sellers', to: '/shop?gender=nam&sort=bestseller', badge: 'Hot' },
            { label: vi ? 'Có Video Review thực tế' : 'With Video Reviews', to: '/shop?gender=nam&hasVideo=true', badge: 'Video' },
            { label: vi ? 'Đang ưu đãi giảm giá' : 'On Sale', to: '/shop?gender=nam&promo=true', badge: 'Sale' },
          ],
        },
        {
          title: vi ? 'ÁO NAM' : 'MEN TOPS',
          to: '/shop?gender=nam&category=top',
          links: [
            { label: vi ? 'Tất cả áo Nam' : 'All Men Tops', to: '/shop?gender=nam&category=top' },
            { label: vi ? 'Áo Thun' : 'T-Shirts', to: '/shop?gender=nam&category=top&sub=Áo thun' },
            { label: vi ? 'Áo Polo' : 'Polo Shirts', to: '/shop?gender=nam&category=top&sub=Áo polo' },
            { label: vi ? 'Áo Sơ Mi' : 'Shirts', to: '/shop?gender=nam&category=top&sub=Áo sơ mi' },
            { label: vi ? 'Áo Khoác, Bomber & Hoodie' : 'Jackets & Hoodies', to: '/shop?gender=nam&category=outerwear' },
          ],
        },
        {
          title: vi ? 'QUẦN NAM' : 'MEN BOTTOMS',
          to: '/shop?gender=nam&category=bottom',
          links: [
            { label: vi ? 'Tất cả quần Nam' : 'All Men Bottoms', to: '/shop?gender=nam&category=bottom' },
            { label: vi ? 'Quần Jeans' : 'Jeans', to: '/shop?gender=nam&category=bottom&sub=Quần jeans' },
            { label: vi ? 'Quần Tây / Âu' : 'Dress Trousers', to: '/shop?gender=nam&category=bottom&sub=Quần âu' },
            { label: vi ? 'Quần Kaki & Quần Dài' : 'Chinos & Jogger', to: '/shop?gender=nam&category=bottom&sub=Quần dài' },
            { label: vi ? 'Quần Short' : 'Shorts', to: '/shop?gender=nam&category=bottom&sub=Quần short' },
          ],
        },
        {
          title: vi ? 'GIÀY & PHỤ KIỆN NAM' : 'FOOTWEAR & GEAR',
          to: '/shop?gender=nam&category=footwear',
          links: [
            { label: vi ? 'Giày Sneaker FitMate Move' : 'FitMate Move Sneakers', to: '/shop?gender=nam&category=footwear' },
            { label: vi ? 'Balo FitMate Urban & Move' : 'FitMate Backpacks', to: '/shop?category=accessory&sub=Balo' },
            { label: vi ? 'Mũ lưỡi trai FitMate' : 'FitMate Caps', to: '/shop?gender=nam&category=accessory&sub=Mũ lưỡi trai' },
            { label: vi ? 'Tất cả phụ kiện' : 'All Accessories', to: '/shop?category=accessory' },
          ],
        },
      ],
      occasions: [
        { label: vi ? 'Mặc đi học hằng ngày' : 'Daily Campus', to: '/shop?gender=nam&occasion=di-hoc' },
        { label: vi ? 'Đi làm / Công sở' : 'Office & Smart', to: '/shop?gender=nam&occasion=di-lam' },
        { label: vi ? 'Dạo phố cuối tuần' : 'Weekend Street', to: '/shop?gender=nam&occasion=di-choi' },
        { label: vi ? 'Hẹn hò lịch sự' : 'Date Night', to: '/shop?gender=nam&occasion=hen-ho' },
      ],
      promoCard: {
        tag: vi ? 'BST NAM MỚI' : 'MEN COLLECTION',
        title: vi ? 'Bộ Phối Đi Học & Dạo Phố' : 'Everyday Campus Essentials',
        subtitle: vi
          ? 'Áo thun, sơ mi Oxford dễ mặc hằng ngày từ 199.000đ'
          : 'Crisp tees, polos & Oxford shirts from 199K',
        image: '/images/catalog/prod-23-3.jpg',
        to: '/shop?gender=nam',
      },
    },
    nu: {
      label: vi ? 'NỮ' : 'WOMEN',
      columns: [
        {
          title: vi ? 'TẤT CẢ ĐỒ NỮ' : 'ALL WOMENSWEAR',
          to: '/shop?gender=nu',
          links: [
            { label: vi ? 'Xem tất cả đồ Nữ & Unisex' : 'Shop all Women', to: '/shop?gender=nu' },
            { label: vi ? 'Được yêu thích nhất' : 'Best Sellers', to: '/shop?gender=nu&sort=bestseller', badge: 'Hot' },
            { label: vi ? 'Có Video Review TikTok' : 'TikTok Video Reviews', to: '/shop?gender=nu&hasVideo=true', badge: 'Video' },
            { label: vi ? 'Đang giảm giá hôm nay' : 'On Sale', to: '/shop?gender=nu&promo=true', badge: 'Sale' },
          ],
        },
        {
          title: vi ? 'ÁO NỮ & LAYER' : 'WOMEN TOPS',
          to: '/shop?gender=nu&category=top',
          links: [
            { label: vi ? 'Tất cả áo Nữ' : 'All Women Tops', to: '/shop?gender=nu&category=top' },
            { label: vi ? 'Áo Kiểu FitMate Atelier' : 'FitMate Atelier Tops', to: '/shop?gender=nu&category=top&sub=Áo kiểu' },
            { label: vi ? 'Áo Sơ Mi & Blouse' : 'Shirts & Blouses', to: '/shop?gender=nu&category=top&sub=Áo sơ mi' },
            { label: vi ? 'Áo Thun Unisex' : 'Unisex Tees', to: '/shop?gender=nu&category=top&sub=Áo thun' },
            { label: vi ? 'Áo Khoác & Cardigan' : 'Jackets & Cardigans', to: '/shop?gender=nu&category=outerwear' },
          ],
        },
        {
          title: vi ? 'QUẦN NỮ' : 'WOMEN BOTTOMS',
          to: '/shop?gender=nu&category=bottom',
          links: [
            { label: vi ? 'Tất cả quần Nữ' : 'All Women Bottoms', to: '/shop?gender=nu&category=bottom' },
            { label: vi ? 'Quần Jeans Ống Suông' : 'Straight Jeans', to: '/shop?gender=nu&category=bottom&sub=Quần jeans' },
            { label: vi ? 'Quần Âu Ống Suông Atelier' : 'Atelier Tailored Trousers', to: '/shop?gender=nu&category=bottom&sub=Quần âu' },
            { label: vi ? 'Quần Dài & Capri' : 'Long Pants', to: '/shop?gender=nu&category=bottom&sub=Quần dài' },
            { label: vi ? 'Quần Short Năng Động' : 'Shorts', to: '/shop?gender=nu&category=bottom&sub=Quần short' },
          ],
        },
        {
          title: vi ? 'GIÀY & TÚI XÁCH' : 'SHOES & BAGS',
          to: '/shop?gender=nu&category=accessory',
          links: [
            { label: vi ? 'Sneaker Nữ FitMate Move' : 'FitMate Women Sneakers', to: '/shop?gender=nu&category=footwear' },
            { label: vi ? 'Túi xách FitMate Atelier' : 'FitMate Atelier Handbags', to: '/shop?gender=nu&category=accessory&sub=Túi đeo chéo' },
            { label: vi ? 'Balo đi học & đi làm' : 'Backpacks', to: '/shop?category=accessory&sub=Balo' },
          ],
        },
      ],
      occasions: [
        { label: vi ? 'Mặc đi học' : 'Campus', to: '/shop?gender=nu&occasion=di-hoc' },
        { label: vi ? 'Công sở thanh lịch' : 'Office Chic', to: '/shop?gender=nu&occasion=di-lam' },
        { label: vi ? 'Đi chơi / Cà phê' : 'Coffee & Weekend', to: '/shop?gender=nu&occasion=di-choi' },
        { label: vi ? 'Hẹn hò cuối tuần' : 'Date Night', to: '/shop?gender=nu&occasion=hen-ho' },
      ],
      promoCard: {
        tag: 'FITMATE ATELIER',
        title: vi ? 'Thanh Lịch Công Sở & Cuối Tuần' : 'Effortless Everyday Chic',
        subtitle: vi
          ? 'Áo kiểu nữ tính, quần ống suông tôn dáng độc quyền FitMate'
          : 'Tailored trousers & airy blouses exclusive to FitMate Atelier',
        image: '/images/catalog/prod-100-1.jpg',
        to: '/shop?gender=nu',
      },
    },
    phukien: {
      label: vi ? 'PHỤ KIỆN' : 'ACCESSORIES',
      columns: [
        {
          title: vi ? 'GIÀY DÉP' : 'FOOTWEAR',
          to: '/shop?category=footwear',
          links: [
            { label: vi ? 'Tất cả Sneaker FitMate Move' : 'All FitMate Move Sneakers', to: '/shop?category=footwear' },
            { label: vi ? 'Sneaker Nam' : 'Men Sneakers', to: '/shop?gender=nam&category=footwear' },
            { label: vi ? 'Sneaker Nữ' : 'Women Sneakers', to: '/shop?gender=nu&category=footwear' },
          ],
        },
        {
          title: vi ? 'BALO · TÚI · MŨ' : 'BAGS & CAPS',
          to: '/shop?category=accessory',
          links: [
            { label: vi ? 'Tất cả phụ kiện' : 'All Accessories', to: '/shop?category=accessory' },
            { label: vi ? 'Balo FitMate Move & Urban' : 'FitMate Backpacks', to: '/shop?category=accessory&sub=Balo' },
            { label: vi ? 'Túi đeo chéo & Túi xách' : 'Crossbody & Handbags', to: '/shop?category=accessory&sub=Túi đeo chéo' },
            { label: vi ? 'Mũ lưỡi trai FitMate' : 'FitMate Baseball Caps', to: '/shop?category=accessory&sub=Mũ lưỡi trai' },
          ],
        },
        {
          title: vi ? '5 DÒNG THIẾT KẾ FITMATE' : '5 FITMATE LINES',
          to: '/shop',
          links: [
            { label: 'FITMATE ESSENTIALS · Hằng ngày', to: '/shop?brand=FITMATE%20ESSENTIALS' },
            { label: 'FITMATE SMART · Công sở', to: '/shop?brand=FITMATE%20SMART' },
            { label: 'FITMATE URBAN · Streetwear', to: '/shop?brand=FITMATE%20URBAN' },
            { label: 'FITMATE ATELIER · Đồ Nữ', to: '/shop?brand=FITMATE%20ATELIER' },
            { label: 'FITMATE MOVE · Sneaker & Phụ kiện', to: '/shop?brand=FITMATE%20MOVE' },
          ],
        },
      ],
      occasions: [
        { label: vi ? 'Xem toàn bộ phụ kiện' : 'All Accessories', to: '/shop?category=accessory' },
        { label: vi ? 'Sản phẩm có Video Review' : 'Video-Reviewed Picks', to: '/shop?hasVideo=true' },
        { label: vi ? 'Ưu đãi hôm nay' : 'Today Deals', to: '/shop?promo=true' },
      ],
      promoCard: {
        tag: vi ? 'FITMATE MOVE & GEAR' : 'FITMATE MOVE & GEAR',
        title: vi ? 'Hoàn Thiện Tổng Thể Outfit' : 'Complete Every Outfit',
        subtitle: 'Sneaker · Balo Chống Nước · Túi Atelier · Nón Lưỡi Trai FITMATE',
        image: '/images/store-hcm.jpg',
        to: '/shop?category=footwear',
      },
    },
  };
}

/**
 * FitMate 5.3 Header
 * - Coolmate-style sleek Top Utility Bar:
 *     Left:  GIỚI THIỆU FITMATE | FITCLUB | CHÍNH SÁCH 15 NGÀY | QUẢN TRỊ
 *     Right: Cửa hàng | Tra cứu đơn | [VN Flag] Việt Nam ∨ (live vi <-> en switcher)
 * - Clean Main Header with ZERO duplication with Top Bar:
 *     Logo · NAM · NỮ · PHỤ KIỆN · VIDEO REVIEW · PHỐI ĐỒ · THỬ ĐỒ AI · TỦ ĐỒ ∨ · Search · Account · Wishlist · Cart
 */
export function Navbar() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const {
    meta,
    products,
    recentlyViewedIds,
    cart,
    setCartOpen,
    wishlistIds,
    setWishlistOpen,
    credits,
    user,
    openAuthModal,
    logoutAccount,
    setProfileModalOpen,
    lang,
    setLang,
  } = useApp();

  const vi = lang === 'vi';
  const MEGA_MENUS = getMegaMenus(vi);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeMega, setActiveMega] = useState<MegaKey | null>(null);
  const [studioMenuOpen, setStudioMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [utilityVisible, setUtilityVisible] = useState(true);
  const [snowOn, setSnowOn] = useState(getSnowEnabled);
  const [searchText, setSearchText] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileAccordion, setMobileAccordion] = useState<MegaKey | null>('nam');

  const accountRef = useRef<HTMLDivElement | null>(null);
  const langRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLDivElement | null>(null);
  const closeMegaTimeout = useRef<number | null>(null);

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  const liveSearchMatches = React.useMemo(() => {
    if (!searchText.trim()) return [];
    return products
      .filter((p) => matchesSearch(`${p.name} ${p.brand || ''} ${p.subCategory} ${p.colorLabel} ${p.sku}`, searchText))
      .slice(0, 6);
  }, [products, searchText]);

  useEffect(() => {
    setActiveMega(null);
    setStudioMenuOpen(false);
    setAccountMenuOpen(false);
    setLangMenuOpen(false);
    setSearchOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  // The box always shows the search the catalog is running, and is empty when there is none
  useEffect(() => {
    setSearchText(new URLSearchParams(search).get('q') ?? '');
  }, [pathname, search]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (accountRef.current && !accountRef.current.contains(target)) setAccountMenuOpen(false);
      if (langRef.current && !langRef.current.contains(target)) setLangMenuOpen(false);
      if (searchRef.current && !searchRef.current.contains(target)) setSearchOpen(false);
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  const handleMegaEnter = (key: MegaKey) => {
    if (closeMegaTimeout.current) window.clearTimeout(closeMegaTimeout.current);
    setStudioMenuOpen(false);
    setActiveMega(key);
  };

  const handleStudioEnter = () => {
    if (closeMegaTimeout.current) window.clearTimeout(closeMegaTimeout.current);
    setActiveMega(null);
    setStudioMenuOpen(true);
  };

  const handleMegaLeave = () => {
    closeMegaTimeout.current = window.setTimeout(() => {
      setActiveMega(null);
      setStudioMenuOpen(false);
    }, 160);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const handleSelectLang = (next: AppLang) => {
    setLang(next);
    setLangMenuOpen(false);
  };

  useEffect(() => {
    let lastY = Math.max(0, window.scrollY);
    setUtilityVisible(true);
    const onScroll = () => {
      const y = Math.max(0, window.scrollY);
      if (y <= 32) {
        setUtilityVisible(true);
      } else if (Math.abs(y - lastY) < 8) {
        return;
      } else {
        setUtilityVisible(y < lastY);
      }
      lastY = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);

  const showUtility = utilityVisible || langMenuOpen;
  const currentMega = activeMega ? MEGA_MENUS[activeMega] : null;
  const isStaff = user?.role === 'admin' || user?.role === 'staff';
  const shippingPolicy = meta?.checkoutPolicy;
  const freeFrom = shippingPolicy && money(shippingPolicy.freeShippingThreshold);
  const freeShipping =
    shippingPolicy &&
    (shippingPolicy.freeInnerCityHcm
      ? vi ? `Freeship nội thành TP.HCM, nơi khác đơn từ ${freeFrom}` : `Free shipping in inner HCMC, or from ${freeFrom} elsewhere`
      : vi ? `Miễn phí giao tiêu chuẩn từ ${freeFrom}` : `Free standard shipping from ${freeFrom}`);

  return (
    <header
      className={`sticky top-0 z-50 bg-white/98 backdrop-blur-md shadow-[0_2px_14px_rgba(34,38,55,0.04)] motion-safe:transition-[top] motion-safe:duration-200 ${showUtility ? '' : 'lg:-top-8'}`}
      onMouseLeave={handleMegaLeave}
    >
      {/* 1. Utility bar: the ink and yellow of the shelf edges, with the free shipping line in the middle */}
      <div className="hidden lg:block relative z-30 bg-[#141722] text-[12.5px] text-white/85" inert={!showUtility}>
        <div className="mx-auto flex h-8 max-w-[1440px] items-center justify-between gap-5 whitespace-nowrap px-8">
          {/* Left: Brand Story, FitClub, Shipping & Policy, Seller Center */}
          <div className="flex flex-1 items-center gap-4 xl:gap-6">
            <Link
              to="/about"
              className={`transition hover:text-[#FFD95C] ${pathname === '/about' ? 'font-semibold text-white' : ''}`}
            >
              {vi ? 'Về FitMate' : 'About us'}
            </Link>
            <button
              type="button"
              onClick={() => (user ? navigate('/account?tab=fitclub') : openAuthModal('register'))}
              className="cursor-pointer transition hover:text-[#FFD95C]"
            >
              FitClub
            </button>
            <Link
              to="/stores"
              className={`transition hover:text-[#FFD95C] ${pathname === '/stores' ? 'font-semibold text-white' : ''}`}
            >
              {vi ? 'Giao nhận và đổi trả 15 ngày' : 'Shipping and 15-day exchange'}
            </Link>
            {isStaff && (
              <Link
                to="/admin"
                className="font-semibold text-white transition hover:text-[#FFD95C]"
              >
                {user.role === 'admin' ? 'Seller Center' : 'Vận hành kho'}
              </Link>
            )}
          </div>

          {/* Staff have one more link on the left, so on small laptops the line makes room for it */}
          {freeShipping && <p className={`font-semibold text-[#FFD95C] ${isStaff ? 'hidden xl:block' : ''}`}>{freeShipping}</p>}

          {/* Snowfall, order tracking and language */}
          <div className="flex flex-1 items-center justify-end gap-4 xl:gap-6">
            {isSnowSeason() && (
              <button
                type="button"
                onClick={() => setSnowOn(toggleSnowEnabled())}
                aria-pressed={snowOn}
                className={`inline-flex cursor-pointer items-center gap-1.5 transition hover:text-[#FFD95C] ${snowOn ? '' : 'text-white/60'}`}
              >
                <Snowflake aria-hidden="true" className={`h-3 w-3 ${snowOn ? 'text-[#FFD95C]' : ''}`} />
                {vi ? 'Tuyết Noel' : 'Holiday snow'}
              </button>
            )}
            <Link
              to="/orders"
              className={`transition hover:text-[#FFD95C] ${pathname === '/orders' ? 'font-semibold text-white' : ''}`}
            >
              {vi ? 'Tra cứu đơn' : 'Track order'}
            </Link>

            <div ref={langRef} className="relative">
              <button
                type="button"
                onClick={() => setLangMenuOpen((v) => !v)}
                aria-label={vi ? 'Chọn ngôn ngữ' : 'Select language'}
                aria-expanded={langMenuOpen}
                className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-white transition hover:text-[#FFD95C]"
              >
                {vi ? <VietnamFlagIcon className="h-3.5 w-3.5" /> : <EnglishFlagIcon className="h-3.5 w-3.5" />}
                <span>{vi ? 'VN' : 'EN'}</span>
                <ChevronDown className={`h-3 w-3 transition-transform ${langMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {langMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl border border-[#E5E7EB] bg-white p-1.5 text-[#141722] shadow-xl z-[60]">
                  <button
                    type="button"
                    onClick={() => handleSelectLang('vi')}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-[12.5px] font-semibold transition cursor-pointer ${
                      vi ? 'bg-[#F4F5F7] text-[#2F45C5]' : 'hover:bg-[#F8F9FB]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <VietnamFlagIcon className="h-4 w-4" />
                      <span>Việt Nam</span>
                    </span>
                    {vi && <Check className="h-3.5 w-3.5 text-[#2F45C5]" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectLang('en')}
                    className={`mt-1 flex w-full items-center justify-between rounded-lg px-3 py-2 text-[12.5px] font-semibold transition cursor-pointer ${
                      !vi ? 'bg-[#F4F5F7] text-[#2F45C5]' : 'hover:bg-[#F8F9FB]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <EnglishFlagIcon className="h-4 w-4" />
                      <span>English</span>
                    </span>
                    {!vi && <Check className="h-3.5 w-3.5 text-[#2F45C5]" />}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Main Header Bar (Crisp White Coolmate Minimalism) */}
      <div className="relative bg-white">
        <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:px-8">
          {/* Left: Mobile Hamburger + FitMate Logo */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#141722] hover:bg-[#F4F5F7] lg:hidden cursor-pointer"
              aria-label={vi ? 'Mở menu danh mục' : 'Toggle menu'}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link to="/" aria-label="Trang chủ FitMate" className="py-1">
              <FitMateLogo />
            </Link>
          </div>

          {/* Center: Clean 6-Item Retail Navigation (Coolmate spacing) */}
          <nav className="hidden lg:flex items-center gap-2 xl:gap-6 whitespace-nowrap" aria-label="Danh mục chính">
            <Link
              to="/shop?sort=newest"
              onMouseEnter={() => setActiveMega(null)}
              className="relative flex h-[68px] shrink-0 items-center whitespace-nowrap px-2 text-[13.5px] font-heading font-extrabold tracking-wide text-[#2F45C5] hover:opacity-80 transition"
            >
              <span>{vi ? 'HÀNG MỚI' : 'NEW IN'}</span>
            </Link>

            {(['nam', 'nu', 'phukien'] as MegaKey[]).map((key) => {
              const isOpen = activeMega === key;
              return (
                <button
                  key={key}
                  type="button"
                  onMouseEnter={() => handleMegaEnter(key)}
                  onClick={() => {
                    if (isOpen) {
                      setActiveMega(null);
                      navigate(key === 'phukien' ? '/shop?category=accessory' : `/shop?gender=${key}`);
                    } else {
                      setActiveMega(key);
                    }
                  }}
                  className={`relative flex h-[68px] shrink-0 items-center gap-1 whitespace-nowrap px-2 text-[13.5px] font-heading font-bold tracking-wide transition cursor-pointer ${
                    isOpen ? 'text-[#2F45C5]' : 'text-[#141722] hover:text-[#2F45C5]'
                  }`}
                >
                  <span>{MEGA_MENUS[key].label}</span>
                  {isOpen && <span className="absolute inset-x-2 bottom-0 h-[2px] bg-[#141722]" />}
                </button>
              );
            })}

            <div className="relative" onMouseEnter={handleStudioEnter}>
              <button
                type="button"
                onClick={() => {
                  setStudioMenuOpen(false);
                  navigate('/studio');
                }}
                aria-expanded={studioMenuOpen}
                className={`relative flex h-[68px] shrink-0 items-center gap-1.5 whitespace-nowrap px-2 text-[13.5px] font-heading font-bold tracking-wide transition cursor-pointer ${
                  studioMenuOpen || isStudioRoute(pathname)
                    ? 'text-[#2F45C5]'
                    : 'text-[#141722] hover:text-[#2F45C5]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#2F45C5]" />
                <span>{vi ? 'FITMATE STUDIO' : 'FITMATE STUDIO'}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${studioMenuOpen ? 'rotate-180' : ''}`}
                />
                {(studioMenuOpen || isStudioRoute(pathname)) && (
                  <span className="absolute inset-x-2 bottom-0 h-[2px] bg-[#141722]" />
                )}
              </button>

              {studioMenuOpen && (
                <div
                  onMouseEnter={handleStudioEnter}
                  className="absolute left-1/2 -translate-x-1/2 top-full z-50 w-[420px] overflow-hidden whitespace-normal rounded-b-2xl border border-t-0 border-[#DCE5FF] bg-white p-4 shadow-[0_24px_48px_-16px_rgba(20,23,34,0.18)]"
                >
                  <div className="flex items-center justify-between gap-3 px-1 pb-2.5 mb-2 border-b border-[#EEF0F6]">
                    <p className="min-w-0 truncate text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#596070]">
                      {vi
                        ? `FITMATE STUDIO · ${STUDIO_PRIMARY_TABS.length} CÔNG CỤ`
                        : `FITMATE STUDIO · ${STUDIO_PRIMARY_TABS.length} TOOLS`}
                    </p>
                    <Link
                      to="/studio"
                      onClick={() => setStudioMenuOpen(false)}
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[12px] font-bold text-[#2F45C5] hover:underline"
                    >
                      <span>{vi ? 'Mở Studio' : 'Open Studio'}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {STUDIO_PRIMARY_TABS.map((tool) => {
                      const Icon = tool.icon;
                      const active = tool.match(pathname);
                      return (
                        <Link
                          key={tool.key}
                          to={tool.to}
                          onClick={() => setStudioMenuOpen(false)}
                          className={`group flex items-start gap-3 rounded-xl border p-3 transition ${
                            active
                              ? 'border-[#141722] bg-[#F8F9FB]'
                              : 'border-transparent hover:border-[#DCE5FF] hover:bg-[#F7F9FF]'
                          }`}
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#141722] text-white group-hover:bg-[#2F45C5] transition">
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-heading text-[13.5px] font-extrabold text-[#141722]">
                              {vi ? tool.labelVi : tool.labelEn}
                            </p>
                            <p className="mt-0.5 text-[12px] leading-snug text-[#596070] line-clamp-2 whitespace-normal">
                              {vi ? tool.descVi : tool.descEn}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/shop?promo=true"
              onMouseEnter={() => {
                setActiveMega(null);
                setStudioMenuOpen(false);
              }}
              className="relative flex h-[68px] shrink-0 items-center whitespace-nowrap px-2 text-[13.5px] font-heading font-extrabold tracking-wide text-[#B91C1C] hover:opacity-80 transition"
            >
              <span className="relative inline-flex items-center gap-1">
                <span>{vi ? 'ƯU ĐÃI' : 'SALE'}</span>
              </span>
            </Link>
          </nav>

          {/* Right: Clean Pill Search + Minimal Utility Icons */}
          <div className="flex items-center sm:gap-2">
            {/* Desktop Minimalist Search Pill (Coolmate style) */}
            <div ref={searchRef} className="hidden xl:block relative">
              <form onSubmit={handleSearchSubmit} className="relative flex items-center">
                <input
                  value={searchText}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchText(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder={vi ? 'Tìm kiếm...' : 'Search...'}
                  className="h-11 w-56 2xl:w-68 rounded-full border border-[#D4D4D8] bg-white pl-4 pr-10 text-[13.5px] text-[#141722] placeholder:text-[#8E95A9] focus:border-[#141722] focus:outline-none transition"
                />
                {searchText ? (
                  <button
                    type="button"
                    onClick={() => setSearchText('')}
                    aria-label="Xóa từ khóa"
                    className="absolute right-3.5 text-[#8A90A6] hover:text-[#141722] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : (
                  <Search className="pointer-events-none absolute right-3.5 h-4 w-4 text-[#141722]" />
                )}
              </form>

              {searchOpen && (
                <div className="absolute right-0 mt-2 w-[360px] rounded-2xl border border-[#DCE5FF] bg-white p-3 shadow-2xl z-50 space-y-3">
                  {searchText.trim().length > 0 ? (
                    liveSearchMatches.length > 0 ? (
                      <>
                        <p className="px-1 text-[11px] font-extrabold uppercase tracking-wider text-[#4658CF]">
                          {vi ? `Gợi ý sản phẩm (${liveSearchMatches.length})` : `Instant Matches (${liveSearchMatches.length})`}
                        </p>
                        <div className="max-h-80 space-y-1.5 overflow-y-auto">
                          {liveSearchMatches.map((item) => (
                            <Link
                              key={item.id}
                              to={`/product/${item.id}`}
                              onClick={() => setSearchOpen(false)}
                              className="flex items-center gap-3 rounded-xl p-2 hover:bg-[#F4F7FF] transition"
                            >
                              <img
                                src={item.image}
                                alt={item.name}
                                className="h-12 w-10 rounded-lg object-cover bg-[#F4F6FB] shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10.5px] font-bold uppercase text-[#5A6075]">
                                    {item.brand || 'FitMate'}
                                  </span>
                                  {item.reviewVideo && (
                                    <span className="rounded bg-[#181A24] px-1.5 py-0.2 text-[9.5px] font-bold text-[#FFAA94]">
                                      ▶ Video
                                    </span>
                                  )}
                                </div>
                                <p className="truncate font-heading text-[13px] font-bold text-[#222637]">
                                  {item.name}
                                </p>
                                <p className="price-num text-[12.5px] font-extrabold text-[#4658CF]">
                                  {formatVnd(item.price)}
                                </p>
                              </div>
                            </Link>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate(`/shop?q=${encodeURIComponent(searchText.trim())}`);
                          }}
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#EEF3FF] py-2 text-[12.5px] font-bold text-[#4658CF] hover:bg-[#DCE7FF] cursor-pointer"
                        >
                          <span>
                            {vi ? `Xem toàn bộ kết quả cho "${searchText.trim()}"` : `See all results for "${searchText.trim()}"`}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : (
                      <div className="py-5 text-center text-[13px] text-[#5A6075]">
                        {vi
                          ? `Không tìm thấy mẫu khớp "${searchText}". Hãy thử "sơ mi", "jeans", "Smart" hoặc "Atelier".`
                          : `No items matched "${searchText}".`}
                      </div>
                    )
                  ) : (
                    <>
                      <div>
                        <p className="px-1 text-[11px] font-extrabold uppercase tracking-wider text-[#5A6075]">
                          {vi ? 'Từ khóa xu hướng' : 'Trending Searches'}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {['Áo khoác', 'Áo sơ mi', 'Áo Polo', 'Quần jeans', 'FITMATE SMART', 'FITMATE ATELIER', 'Sneaker'].map((kw) => (
                            <button
                              key={kw}
                              type="button"
                              onClick={() => {
                                setSearchText(kw);
                              }}
                              className="rounded-full border border-[#E5E7EB] bg-[#FAFAFB] px-3 py-1 text-[12px] font-semibold text-[#141722] hover:border-[#141722] hover:bg-[#141722] hover:text-white transition cursor-pointer"
                            >
                              {kw}
                            </button>
                          ))}
                        </div>
                      </div>

                      {recentlyViewedIds.length > 0 && (
                        <div className="border-t border-[#E4E7F1] pt-2.5">
                          <p className="px-1 text-[11px] font-extrabold uppercase tracking-wider text-[#5A6075]">
                            {vi ? 'Vừa xem gần đây' : 'Recently Viewed'}
                          </p>
                          <div className="mt-1.5 space-y-1">
                            {recentlyViewedIds
                              .map((id) => products.find((p) => p.id === id))
                              .filter(Boolean)
                              .slice(0, 3)
                              .map((rp: any) => (
                                <Link
                                  key={rp.id}
                                  to={`/product/${rp.id}`}
                                  onClick={() => setSearchOpen(false)}
                                  className="flex items-center gap-2.5 rounded-xl p-1.5 hover:bg-[#F4F7FF]"
                                >
                                  <img src={rp.image} alt={rp.name} className="h-9 w-8 rounded object-cover" />
                                  <span className="flex-1 truncate text-[12.5px] font-semibold text-[#222637]">
                                    {rp.name}
                                  </span>
                                  <span className="price-num text-[12px] font-bold text-[#4658CF]">
                                    {formatVnd(rp.price)}
                                  </span>
                                </Link>
                              ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Mobile/Tablet Quick Search */}
            <Link
              to="/shop"
              className="flex xl:hidden h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl text-[#222637] hover:bg-[#EEF3FF] hover:text-[#4658CF] transition"
              aria-label={vi ? 'Tìm kiếm sản phẩm' : 'Search products'}
            >
              <Search className="h-5 w-5" />
            </Link>

            {/* Account / FitClub Auth Trigger (Minimalist Coolmate Icon) */}
            <div ref={accountRef} className="relative">
              {user ? (
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((v) => !v)}
                  className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#141722] hover:bg-[#F4F5F7] transition cursor-pointer"
                  aria-label="Tài khoản FitClub"
                  title={`${user.name} (${user.tier})`}
                >
                  <User className="h-5 w-5" />
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[#141722] hover:bg-[#F4F5F7] transition cursor-pointer"
                  aria-label={vi ? 'Đăng nhập hoặc đăng ký FitClub' : 'Sign in or join FitClub'}
                  title={vi ? 'Đăng nhập / FitClub' : 'Sign In / FitClub'}
                >
                  <User className="h-5 w-5" />
                </button>
              )}

              {user && accountMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#DCE5FF] bg-white p-2 shadow-2xl z-50">
                  <div className="rounded-xl bg-[#141722] p-3 mb-1.5 text-white">
                    <p className="font-heading text-[14px] font-extrabold truncate">{user.name}</p>
                    <p className="text-[11.5px] font-semibold text-amber-300">
                      {user.tier} · {credits?.loyaltyPoints ?? 0} {vi ? 'điểm FitPoint' : 'FitPoints'}
                    </p>
                  </div>
                  <Link
                    to="/account?tab=fitclub"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-bold text-[#141722] hover:bg-[#F4F5F7]"
                  >
                    <User className="h-4 w-4 text-[#2F45C5]" />
                    {vi ? 'Tài khoản, FitClub & Đổi quà' : 'My Account & FitClub'}
                  </Link>
                  <Link
                    to="/orders"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[#222637] hover:bg-[#F4F7FF]"
                  >
                    <Package className="h-4 w-4 text-[#4658CF]" />
                    {vi ? 'Đơn hàng & Đổi size 15 ngày' : 'Orders & 15-Day Exchange'}
                  </Link>
                  <Link
                    to="/studio"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[#222637] hover:bg-[#F4F7FF]"
                  >
                    <Sparkles className="h-4 w-4 text-[#4658CF]" />
                    FitMate Studio
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setProfileModalOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-[#141722] hover:bg-[#F4F5F7] cursor-pointer"
                  >
                    <Sliders className="h-4 w-4 text-[#141722]" />
                    {vi ? 'Sửa nhanh số đo & Gu mặc' : 'Quick Fit & Style Profile'}
                  </button>
                  <div className="my-1 rounded-xl border border-dashed border-[#4658CF]/40 bg-[#FFF4F0] px-3 py-2 text-[12px]">
                    <span className="flex items-center gap-1.5 font-bold text-[#222637]">
                      <Ticket className="h-3.5 w-3.5 text-[#4658CF]" />
                      Voucher: FITCLUB50K (-50K)
                    </span>
                  </div>
                  {(user.role === 'admin' || user.role === 'staff') && (
                    <Link
                      to="/admin"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-bold text-[#2F45C5] hover:bg-[#EEF3FF]"
                    >
                      {user.role === 'admin'
                        ? 'Seller Center (Admin)'
                        : vi
                        ? 'Vận hành Kho Online (Staff)'
                        : 'Warehouse Ops (Staff)'}
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      logoutAccount();
                    }}
                    className="mt-1 flex w-full items-center gap-2.5 rounded-xl border-t border-[#E4E7F1] px-3 py-2 text-[13px] font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    {vi ? 'Đăng xuất' : 'Sign Out'}
                  </button>
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <NotificationBell />

            {/* Wishlist Slide-Over Drawer Trigger (hidden on <sm so Cart never clips on 390px mobile) */}
            <button
              type="button"
              onClick={() => setWishlistOpen(true)}
              className="relative hidden sm:flex h-10 w-10 items-center justify-center rounded-full text-[#141722] hover:bg-[#F4F5F7] transition cursor-pointer"
              aria-label={vi ? `Sản phẩm yêu thích (${wishlistIds.length})` : `Wishlist (${wishlistIds.length})`}
              title={vi ? 'Danh sách yêu thích' : 'Wishlist'}
            >
              <Heart className="h-5 w-5" />
              {wishlistIds.length > 0 && (
                <span className="price-num absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#141722] px-1 text-[9.5px] font-bold text-white">
                  {wishlistIds.length}
                </span>
              )}
            </button>

            {/* Cart */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#141722] hover:bg-[#F4F5F7] transition cursor-pointer"
              aria-label={vi ? `Giỏ hàng (${cartCount} sản phẩm)` : `Cart (${cartCount} items)`}
              title={vi ? 'Giỏ hàng' : 'Cart'}
            >
              <ShoppingCart className="h-5 w-5" />
              {cartCount > 0 && (
                <span className="price-num absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#2F45C5] px-1 text-[9.5px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* 3. Desktop Mega-Menu Dropdown Panel */}
        {currentMega && (
          <div
            onMouseEnter={() => activeMega && handleMegaEnter(activeMega)}
            className="hidden lg:block absolute inset-x-0 top-full z-50 border-b border-[#DCE5FF] bg-white shadow-[0_24px_48px_-16px_rgba(34,38,55,0.16)]"
          >
            <div className="mx-auto max-w-[1440px] px-8 py-7">
              <div className="grid grid-cols-12 gap-8">
                <div className="col-span-9 flex flex-col justify-between">
                  <div
                    className={`grid gap-6 ${
                      currentMega.columns.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
                    }`}
                  >
                    {currentMega.columns.map((col) => (
                      <div key={col.title}>
                        <Link
                          to={col.to}
                          onClick={() => setActiveMega(null)}
                          className="font-heading text-[12.5px] font-extrabold uppercase tracking-wider text-[#4658CF] hover:underline"
                        >
                          {col.title}
                        </Link>
                        <ul className="mt-3 space-y-2">
                          {col.links.map((lk) => (
                            <li key={lk.label}>
                              <Link
                                to={lk.to}
                                onClick={() => setActiveMega(null)}
                                className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#222637]/85 hover:text-[#4658CF] transition"
                              >
                                <span>{lk.label}</span>
                                {lk.badge && (
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold ${
                                      lk.badge === 'Sale'
                                        ? 'bg-[#FFAA94] text-[#222637]'
                                        : lk.badge === 'Video'
                                        ? 'bg-[#181A24] text-[#FFAA94]'
                                        : 'bg-[#EEF3FF] text-[#4658CF]'
                                    }`}
                                  >
                                    {lk.badge}
                                  </span>
                                )}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>

                  {/* Bottom Occasions Strip */}
                  <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#E4E7F1] pt-4">
                    <span className="text-[11.5px] font-extrabold uppercase tracking-wider text-[#5A6075] mr-1">
                      {vi ? 'THEO NHU CẦU:' : 'BY OCCASION:'}
                    </span>
                    {currentMega.occasions.map((occ) => (
                      <Link
                        key={occ.label}
                        to={occ.to}
                        onClick={() => setActiveMega(null)}
                        className="rounded-full border border-[#DCE5FF] bg-[#F7F9FF] px-3.5 py-1.5 text-[12.5px] font-semibold text-[#222637] hover:border-[#4658CF] hover:bg-[#EEF3FF] hover:text-[#4658CF] transition"
                      >
                        {occ.label}
                      </Link>
                    ))}
                  </div>
                </div>

                {/* Right Editorial Promo Card */}
                <div className="col-span-3">
                  <Link
                    to={currentMega.promoCard.to}
                    onClick={() => setActiveMega(null)}
                    className="group relative block h-full min-h-[220px] overflow-hidden rounded-2xl border border-[#DCE5FF] bg-[#EEF3FF]"
                  >
                    <img
                      src={currentMega.promoCard.image}
                      alt={currentMega.promoCard.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#222637]/85 via-[#222637]/25 to-transparent" />
                    <div className="absolute inset-x-4 bottom-4 text-white">
                      <span className="inline-block rounded-md bg-[#FFAA94] px-2 py-0.5 text-[10px] font-extrabold text-[#222637]">
                        {currentMega.promoCard.tag}
                      </span>
                      <p className="mt-1.5 font-heading text-[16px] font-extrabold leading-snug">
                        {currentMega.promoCard.title}
                      </p>
                      <p className="mt-0.5 text-[12px] text-white/85 line-clamp-2">
                        {currentMega.promoCard.subtitle}
                      </p>
                      <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-bold text-[#C5D5FF] group-hover:text-white">
                        {vi ? 'Khám phá ngay' : 'Explore now'} <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Phones and tablets have no utility bar, so the shipping line gets its own */}
      {freeShipping && <p className="bg-[#141722] px-3 py-1.5 text-center text-[clamp(12px,3.2vw,12.5px)] font-semibold text-[#FFD95C] lg:hidden">{freeShipping}</p>}

      {/* 5. Mobile / Tablet Slide-Down Drawer */}
      {mobileOpen && (
        <div className="max-h-[80vh] overflow-y-auto border-b border-[#E4E7F1] bg-white px-4 py-4 lg:hidden space-y-4 shadow-xl">
          {/* Mobile Language Switcher + Top Utility Links */}
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#141722] px-3 py-2 text-[12px] font-semibold text-white">
            <div className="flex items-center gap-3.5 whitespace-nowrap">
              <Link to="/orders" onClick={() => setMobileOpen(false)} className="hover:underline">
                {vi ? 'Tra cứu đơn' : 'Track order'}
              </Link>
              <Link to="/stores" onClick={() => setMobileOpen(false)} className="hover:underline">
                {vi ? 'Đổi trả 15 ngày' : '15-day swap'}
              </Link>
              <Link to="/about" onClick={() => setMobileOpen(false)} className="hover:underline">
                {vi ? 'Giới thiệu' : 'About'}
              </Link>
            </div>
            <button
              type="button"
              onClick={() => handleSelectLang(vi ? 'en' : 'vi')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 font-bold cursor-pointer"
            >
              {vi ? <VietnamFlagIcon className="h-4 w-4" /> : <EnglishFlagIcon className="h-4 w-4" />}
              <span>{vi ? 'VN' : 'EN'}</span>
            </button>
          </div>
          {isSnowSeason() && (
            <button
              type="button"
              onClick={() => setSnowOn(toggleSnowEnabled())}
              aria-pressed={snowOn}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E4E7F1] px-3 py-2 text-sm font-medium ${snowOn ? 'text-[#2F45C5]' : 'text-[#565E70]'}`}
            >
              <Snowflake aria-hidden="true" className="h-4 w-4" />
              {vi ? 'Tuyết Noel' : 'Holiday snow'}
            </button>
          )}

          {/* Mobile Search */}
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={vi ? 'Tìm áo thun, sơ mi, quần jeans...' : 'Search tees, shirts, jeans...'}
              className="h-11 flex-1 rounded-xl border border-[#C5D5FF] bg-[#FAFAFC] px-3.5 text-[14px] text-[#222637]"
            />
            <button type="submit" className="btn-primary px-4 text-[13.5px] cursor-pointer">
              {vi ? 'Tìm' : 'Go'}
            </button>
          </form>

          <Link to="/shop?sort=newest" onClick={() => setMobileOpen(false)} className="block rounded-lg border border-[#E4E7F1] p-3 font-bold">
            {vi ? 'Hàng mới' : 'New in'}
          </Link>

          {/* Accordion Categories */}
          <div className="divide-y divide-[#E4E7F1] rounded-2xl border border-[#E4E7F1] bg-[#FAFAFC]">
            {(['nam', 'nu', 'phukien'] as MegaKey[]).map((key) => {
              const open = mobileAccordion === key;
              return (
                <div key={key} className="p-3">
                  <button
                    type="button"
                    onClick={() => setMobileAccordion(open ? null : key)}
                    className="flex w-full items-center justify-between font-heading text-[14px] font-extrabold text-[#222637] cursor-pointer"
                  >
                    <span>{MEGA_MENUS[key].label}</span>
                    <ChevronDown className={`h-4 w-4 text-[#4658CF] transition-transform ${open ? 'rotate-180' : ''}`} />
                  </button>
                  {open && (
                    <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                      {MEGA_MENUS[key].columns.flatMap((col) => col.links).slice(0, 8).map((lk) => (
                        <Link
                          key={lk.label}
                          to={lk.to}
                          onClick={() => setMobileOpen(false)}
                          className="rounded-lg bg-white border border-[#E4E7F1] px-2.5 py-2 text-[12.5px] font-medium text-[#222637]"
                        >
                          {lk.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Unified FitMate Studio Block on Mobile */}
          <div className="rounded-2xl border border-[#E4E7F1] bg-[#FAFAFC] p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-heading text-[12.5px] font-extrabold uppercase tracking-wider text-[#141722]">
                <Sparkles className="h-3.5 w-3.5 text-[#2F45C5]" />
                FITMATE STUDIO
              </span>
              <Link
                to="/studio"
                onClick={() => setMobileOpen(false)}
                className="text-[12px] font-bold text-[#2F45C5]"
              >
                {vi ? 'Mở tất cả →' : 'Open all →'}
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {STUDIO_PRIMARY_TABS.map((tool) => {
                const Icon = tool.icon;
                return (
                  <Link
                    key={tool.key}
                    to={tool.to}
                    onClick={() => setMobileOpen(false)}
                    className="flex min-h-[42px] items-center gap-2 rounded-xl border border-[#E4E7F1] bg-white px-3 text-[12.5px] font-semibold text-[#141722]"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[#2F45C5]" />
                    <span className="truncate">{vi ? tool.labelVi : tool.labelEn}</span>
                  </Link>
                );
              })}
            </div>
            {(user?.role === 'admin' || user?.role === 'staff') && (
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[42px] items-center justify-center rounded-xl bg-[#141722] px-3 text-[13px] font-bold text-white"
              >
                {user.role === 'admin' ? 'Seller Center (Admin)' : 'Vận hành Kho Online (Staff)'}
              </Link>
            )}
          </div>

          {/* Auth CTA on Mobile */}
          {!user ? (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                openAuthModal('login');
              }}
              className="btn-primary w-full text-[14px] cursor-pointer"
            >
              {vi ? 'Đăng nhập / Đăng ký FitClub (Voucher 50K)' : 'Sign In / Join FitClub (50K Voucher)'}
            </button>
          ) : (
            <div className="flex items-center justify-between rounded-xl bg-[#EEF3FF] px-3.5 py-2.5 text-[13px]">
              <span className="font-bold text-[#222637]">{user.name} · {user.tier}</span>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  logoutAccount();
                }}
                className="font-bold text-red-600 cursor-pointer"
              >
                {vi ? 'Đăng xuất' : 'Sign Out'}
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}

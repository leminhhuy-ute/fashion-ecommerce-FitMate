import React, { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Play,
  Luggage,
  QrCode,
  Snowflake,
  Shirt,
  ScanSearch,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ProductCard } from '../components/ProductCard';
import { HeroBannerCarousel } from '../components/home/HeroBannerCarousel';
import { api, formatVnd } from '../lib/api';
import type { FlashSaleConfig } from '../types';

const QUICK_STORY_CIRCLES = [
  { labelVi: 'Quà Noel', labelEn: 'Xmas Sale', image: '/images/banners/xmas-atelier-split.jpg', to: '/shop?promo=true', holiday: true },
  { labelVi: 'Áo Khoác', labelEn: 'Outerwear', image: '/images/catalog/prod-66-1.jpg', to: '/shop?category=outerwear' },
  { labelVi: 'Sơ Mi', labelEn: 'Shirts', image: '/images/catalog/prod-05-1.jpg', to: '/shop?sub=Áo%20sơ%20mi' },
  { labelVi: 'Áo Thun', labelEn: 'Tees', image: '/images/catalog/prod-25-1.jpg', to: '/shop?sub=Áo%20thun' },
  { labelVi: 'Áo Polo', labelEn: 'Polos', image: '/images/catalog/prod-13-1.jpg', to: '/shop?sub=Áo%20polo' },
  { labelVi: 'Đồ Nữ', labelEn: 'Women', image: '/images/catalog/prod-36-1.jpg', to: '/shop?gender=nu' },
  { labelVi: 'Quần Âu', labelEn: 'Trousers', image: '/images/catalog/prod-79-1.jpg', to: '/shop?category=bottom' },
  { labelVi: 'Sneaker', labelEn: 'Sneakers', image: '/images/catalog/prod-106-1.jpg', to: '/shop?category=footwear' },
  { labelVi: 'Phụ Kiện', labelEn: 'Gear', image: '/images/catalog/prod-112-1.jpg', to: '/shop?category=accessory' },
];

const FITMATE_COLLECTION_CARDS = [
  {
    line: 'FITMATE ESSENTIALS',
    subtitleVi: 'Cotton Compact · Mặc đẹp mỗi ngày',
    subtitleEn: 'Cotton Compact · Everyday Staples',
    image: '/images/catalog/prod-23-3.jpg',
  },
  {
    line: 'FITMATE SMART',
    subtitleVi: 'Sơ mi chống nhăn & Smart Pants',
    subtitleEn: 'Anti-Wrinkle Office & Smart Casual',
    image: '/images/catalog/prod-05-1.jpg',
  },
  {
    line: 'FITMATE URBAN',
    subtitleVi: 'Áo khoác, Oversize & Streetwear',
    subtitleEn: 'Outerwear & Streetwear',
    image: '/images/catalog/prod-66-1.jpg',
  },
  {
    line: 'FITMATE ATELIER',
    subtitleVi: 'Thiết kế Nữ thanh lịch, tôn dáng',
    subtitleEn: 'Modern Tailored Womenswear',
    image: '/images/catalog/prod-37-1.jpg',
  },
  {
    line: 'FITMATE MOVE',
    subtitleVi: 'Sneaker, Balo & Phụ kiện hoàn thiện',
    subtitleEn: 'Footwear, Backpacks & Gear',
    image: '/images/catalog/prod-106-1.jpg',
  },
];

export function HomePage() {
  const { products, recentlyViewedIds, lang } = useApp();
  const vi = lang === 'vi';

  const [newTab, setNewTab] = useState<'all' | 'nam' | 'nu'>('all');
  const [bestTab, setBestTab] = useState<'bestseller' | 'flash' | 'nam' | 'nu'>('bestseller');
  const [flashSaleConfig, setFlashSaleConfig] = useState<FlashSaleConfig | null>(null);
  const [dealSecondsLeft, setDealSecondsLeft] = useState(4 * 3600 + 38 * 60 + 45);

  useEffect(() => {
    let active = true;
    api
      .getFlashSale()
      .then((res) => {
        const cfg = res?.flashSale;
        if (!active || !cfg) return;
        setFlashSaleConfig(cfg);
        if (cfg.endsAt) {
          const diff = Math.max(0, Math.floor((new Date(cfg.endsAt).getTime() - Date.now()) / 1000));
          if (diff > 0) setDealSecondsLeft(diff);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const tick = window.setInterval(() => {
      setDealSecondsLeft((s) => (s > 0 ? s - 1 : 4 * 3600));
    }, 1000);
    return () => window.clearInterval(tick);
  }, []);

  const newArrivals = useMemo(() => {
    const inStock = products.filter((p) => p.inStock);
    const filtered =
      newTab === 'nam'
        ? inStock.filter((p) => p.gender === 'nam')
        : newTab === 'nu'
        ? inStock.filter((p) => p.gender === 'nu')
        : inStock;
    return [...filtered].reverse().slice(0, 4);
  }, [products, newTab]);

  const flashDeals = useMemo(() => {
    const configuredIds = flashSaleConfig?.productIds || [];
    const picked = configuredIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p && p.inStock));
    if (picked.length >= 4) return picked.slice(0, 4);
    const pickedIds = new Set(picked.map((p) => p.id));
    const fallback = products
      .filter((p) => p.inStock && p.originalPrice > p.price && !pickedIds.has(p.id))
      .sort(
        (a, b) =>
          (b.originalPrice - b.price) / b.originalPrice - (a.originalPrice - a.price) / a.originalPrice
      );
    return [...picked, ...fallback].slice(0, 4);
  }, [products, flashSaleConfig]);

  const bestSellers = useMemo(() => {
    if (bestTab === 'flash') return flashDeals;
    const inStock = products.filter((p) => p.inStock);
    const filtered =
      bestTab === 'nam'
        ? inStock.filter((p) => p.gender === 'nam')
        : bestTab === 'nu'
        ? inStock.filter((p) => p.gender === 'nu')
        : inStock;
    return [...filtered].sort((a, b) => b.soldCount - a.soldCount).slice(0, 4);
  }, [products, bestTab, flashDeals]);

  const videoShowcase = useMemo(
    () => products.filter((p) => p.inStock && p.reviewVideo).slice(0, 4),
    [products]
  );

  const recentProducts = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((x): x is (typeof products)[number] => Boolean(x))
        .slice(0, 4),
    [recentlyViewedIds, products]
  );

  return (
    <div className="bg-white text-[#141722] pb-20">
      {/* =================================================================
          1. MULTI-LAYOUT CHRISTMAS 2026 EDITORIAL HERO CAROUSEL
      ================================================================= */}
      <HeroBannerCarousel vi={vi} />

      {/* =================================================================
          2. QUIET QUICK-CATEGORY STRIP (WITH FESTIVE XMAS LEAD CIRCLE)
      ================================================================= */}
      <section className="mx-auto max-w-[1440px] border-b border-[#EFEFF2] px-4 py-7 sm:px-6 lg:px-10">
        <div className="flex items-center justify-start sm:justify-center gap-5 sm:gap-8 overflow-x-auto pb-1 no-scrollbar">
          {QUICK_STORY_CIRCLES.map((item: any) => (
            <Link
              key={item.labelVi}
              to={item.to}
              className="group flex shrink-0 flex-col items-center gap-2"
            >
              <div
                className={`h-16 w-16 rounded-full p-[3px] transition ${
                  item.holiday
                    ? 'border-2 border-[#9E1D15] bg-[#FFF5F2]'
                    : 'border border-[#E2E4EC] group-hover:border-[#141722]'
                }`}
              >
                <img
                  src={item.image}
                  alt={vi ? item.labelVi : item.labelEn}
                  className="h-full w-full rounded-full object-cover bg-[#F4F4F2] transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <span
                className={`text-[12.5px] transition ${
                  item.holiday
                    ? 'font-extrabold text-[#9E1D15]'
                    : 'font-medium text-[#141722] group-hover:text-[#2F45C5]'
                }`}
              >
                {vi ? item.labelVi : item.labelEn}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* =================================================================
          3. MỚI VỀ — CLEAN 4-COLUMN BORDERLESS PRODUCT ROW
      ================================================================= */}
      <section className="mx-auto max-w-[1440px] px-4 pt-12 pb-16 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-baseline gap-6">
            <h2 className="font-heading text-[26px] sm:text-[32px] font-extrabold tracking-tight text-[#141722]">
              {vi ? 'Mới về' : 'New Arrivals'}
            </h2>
            <div className="flex items-center gap-5 text-[14.5px]">
              {[
                { key: 'all' as const, label: vi ? 'Tất cả' : 'All' },
                { key: 'nam' as const, label: vi ? 'Nam' : 'Men' },
                { key: 'nu' as const, label: vi ? 'Nữ' : 'Women' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setNewTab(t.key)}
                  className={`pb-1 transition cursor-pointer ${
                    newTab === t.key
                      ? 'border-b-2 border-[#141722] font-bold text-[#141722]'
                      : 'text-[#6B7280] hover:text-[#141722]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <Link
            to="/shop"
            className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#141722] hover:text-[#2F45C5] transition"
          >
            <span>{vi ? 'Xem tất cả' : 'View all'}</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-5">
          {newArrivals.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* =================================================================
          4. FULL-BLEED 50/50 GENDER SPLIT BANNERS (ĐỒ NAM / ĐỒ NỮ)
      ================================================================= */}
      <section className="w-full grid grid-cols-1 md:grid-cols-2 gap-0">
        <Link
          to="/shop?gender=nam"
          className="group relative block h-[380px] lg:h-[460px] overflow-hidden bg-[#141722]"
        >
          <img
            src="/images/lookbook-office.jpg"
            alt="Đồ Nam FITMATE"
            loading="lazy"
            className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
          <div className="absolute bottom-8 left-8 sm:bottom-10 sm:left-12 text-white">
            <h3 className="font-heading text-[28px] sm:text-[34px] font-extrabold tracking-tight">
              {vi ? 'Đồ Nam' : 'Menswear'}
            </h3>
            <span className="mt-2 inline-flex items-center gap-1.5 border-b border-white pb-0.5 text-[14px] font-semibold">
              <span>{vi ? 'Mua ngay' : 'Shop now'}</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </div>
        </Link>

        <Link
          to="/shop?gender=nu"
          className="group relative block h-[380px] lg:h-[460px] overflow-hidden bg-[#141722]"
        >
          <img
            src="/images/catalog/prod-100-1.jpg"
            alt="Đồ Nữ FITMATE ATELIER"
            loading="lazy"
            className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
          <div className="absolute bottom-8 left-8 sm:bottom-10 sm:left-12 text-white">
            <h3 className="font-heading text-[28px] sm:text-[34px] font-extrabold tracking-tight">
              {vi ? 'Đồ Nữ' : 'Womenswear'}
            </h3>
            <span className="mt-2 inline-flex items-center gap-1.5 border-b border-white pb-0.5 text-[14px] font-semibold">
              <span>{vi ? 'Mua ngay' : 'Shop now'}</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </div>
        </Link>
      </section>

      {/* =================================================================
          5. BỘ SƯU TẬP NỔI BẬT — EDITORIAL ASYMMETRIC RHYTHM OF SIZES
      ================================================================= */}
      <section className="mx-auto max-w-[1440px] px-4 pt-20 pb-16 sm:px-6 lg:px-10">
        <div className="flex items-baseline justify-between gap-4 mb-7">
          <h2 className="editorial-display text-[26px] sm:text-[34px] font-extrabold text-[#141722]">
            {vi ? 'Bộ sưu tập FITMATE' : 'FITMATE Collections'}
          </h2>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#141722] hover:text-[#2F45C5] transition"
          >
            <span>{vi ? 'Xem tất cả' : 'View all'}</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Lead Collection — Dominant Focal Frame */}
          {(() => {
            const lead = FITMATE_COLLECTION_CARDS[0];
            return (
              <Link
                to={`/shop?brand=${encodeURIComponent(lead.line)}`}
                className="group relative overflow-hidden rounded-xl bg-[#F4F4F2] aspect-[4/5] lg:aspect-auto lg:col-span-5 lg:h-[560px]"
              >
                <img
                  src={lead.image}
                  alt={lead.line}
                  loading="lazy"
                  className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
                <div className="absolute inset-x-6 bottom-6 text-white">
                  <h3 className="editorial-display text-[24px] sm:text-[28px] font-extrabold">
                    {lead.line}
                  </h3>
                  <p className="mt-1.5 text-[14px] text-white/85 max-w-[340px]">
                    {vi ? lead.subtitleVi : lead.subtitleEn}
                  </p>
                </div>
              </Link>
            );
          })()}

          {/* Supporting 4 Collections — Exact 272px + 16px + 272px = 560px Flush Frame */}
          <div className="grid grid-cols-2 gap-4 lg:col-span-7">
            {FITMATE_COLLECTION_CARDS.slice(1).map((col) => (
              <Link
                key={col.line}
                to={`/shop?brand=${encodeURIComponent(col.line)}`}
                className="group relative aspect-[4/5] lg:aspect-auto lg:h-[272px] overflow-hidden rounded-xl bg-[#F4F4F2]"
              >
                <img
                  src={col.image}
                  alt={col.line}
                  loading="lazy"
                  className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                <div className="absolute inset-x-4 bottom-4 text-white">
                  <h3 className="font-heading text-[15px] sm:text-[17px] font-extrabold tracking-tight">
                    {col.line}
                  </h3>
                  <p className="mt-0.5 text-[12px] text-white/80 line-clamp-1">
                    {vi ? col.subtitleVi : col.subtitleEn}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================
          6. BÁN CHẠY & ƯU ĐÃI GIỜ VÀNG — CLEAN 4-COL PRODUCT ROW
      ================================================================= */}
      <section className="mx-auto max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-baseline gap-6">
            <h2 className="font-heading text-[26px] sm:text-[32px] font-extrabold tracking-tight text-[#141722]">
              {bestTab === 'flash'
                ? flashSaleConfig?.title || (vi ? 'Ưu đãi giờ vàng' : 'Flash Deals')
                : vi
                ? 'Bán chạy'
                : 'Best Sellers'}
            </h2>
            <div className="flex items-center gap-5 text-[14.5px] overflow-x-auto no-scrollbar">
              {[
                { key: 'bestseller' as const, label: vi ? 'Tất cả' : 'All' },
                ...(flashSaleConfig?.enabled !== false
                  ? [{ key: 'flash' as const, label: vi ? 'Ưu đãi giờ vàng' : 'Flash Deals' }]
                  : []),
                { key: 'nam' as const, label: vi ? 'Nam' : 'Men' },
                { key: 'nu' as const, label: vi ? 'Nữ' : 'Women' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setBestTab(t.key)}
                  className={`shrink-0 pb-1 transition cursor-pointer ${
                    bestTab === t.key
                      ? 'border-b-2 border-[#141722] font-bold text-[#141722]'
                      : 'text-[#6B7280] hover:text-[#141722]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {bestTab === 'flash' && (
              <span className="price-num inline-flex items-center gap-1.5 rounded-full bg-[#9E1D15] px-3 py-1 text-[12px] font-bold text-[#FFF8EE]">
                <Snowflake className="h-3.5 w-3.5 text-[#FDE68A]" />
                <span>XMAS DEAL</span>
                <span>
                  {String(Math.floor(dealSecondsLeft / 3600)).padStart(2, '0')}:
                  {String(Math.floor((dealSecondsLeft % 3600) / 60)).padStart(2, '0')}:
                  {String(dealSecondsLeft % 60).padStart(2, '0')}
                </span>
              </span>
            )}
          </div>

          <Link
            to={bestTab === 'flash' ? '/shop?promo=true' : '/shop?sort=bestseller'}
            className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#141722] hover:text-[#2F45C5] transition"
          >
            <span>{vi ? 'Xem tất cả' : 'View all'}</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-5">
          {bestSellers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* =================================================================
          7. UNIFIED FITMATE STUDIO SHOWCASE (ALL 6 SMART TOOLS IN 1 PLACE)
      ================================================================= */}
      <section className="mx-auto max-w-[1440px] px-4 pt-4 pb-6 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-3 border-t border-[#EFEFF2] pt-12 md:flex-row md:items-end mb-6">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-[0.16em] text-[#2F45C5]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>FITMATE STUDIO · 6 CÔNG CỤ TRONG 1</span>
            </p>
            <h2 className="mt-1 editorial-display text-[26px] sm:text-[34px] font-extrabold text-[#141722]">
              {vi ? 'Phối Đồ, Thử Đồ & Xếp Tủ Đồ Tại 1 Chỗ' : 'Style, Try On & Pack in One Studio'}
            </h2>
          </div>

          <Link
            to="/studio"
            className="inline-flex shrink-0 items-center gap-1.5 text-[13.5px] font-bold text-[#141722] hover:text-[#2F45C5] transition"
          >
            <span>{vi ? 'Mở FitMate Studio' : 'Open FitMate Studio'}</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Top 2 Hero Studio Cards: Virtual Try-On + AI Stylist */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Link
            to="/fitting-room?mode=ai-photo"
            className="group relative block h-[320px] lg:h-[380px] overflow-hidden rounded-xl bg-[#141722]"
          >
            <img
              src="/images/lookbook-campus.jpg"
              alt="Phòng Thử Đồ Trực Tuyến FITMATE"
              loading="lazy"
              className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/72 via-black/15 to-transparent" />
            <div className="absolute bottom-7 left-7 sm:bottom-8 sm:left-9 text-white">
              <h3 className="font-heading text-[24px] sm:text-[30px] font-extrabold tracking-tight">
                {vi ? 'Phòng Thử Đồ Trực Tuyến' : 'Virtual Fitting Studio'}
              </h3>
              <p className="mt-1 text-[13.5px] text-white/85">
                {vi ? 'Ướm thử áo & quần trực tiếp trên ảnh cá nhân hoặc Camera' : 'Preview fits directly on your photo or camera'}
              </p>
              <span className="mt-3 inline-flex items-center gap-1.5 border-b border-white pb-0.5 text-[13.5px] font-semibold">
                <span>{vi ? 'Thử đồ ngay' : 'Try on now'}</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </Link>

          <Link
            to="/stylist"
            className="group relative block h-[320px] lg:h-[380px] overflow-hidden rounded-xl bg-[#141722]"
          >
            <img
              src="/images/hero-freshblue.jpg"
              alt="Gợi Ý Phối Đồ Cùng Tủ Đồ FITMATE"
              loading="lazy"
              className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/72 via-black/15 to-transparent" />
            <div className="absolute bottom-7 left-7 sm:bottom-8 sm:left-9 text-white">
              <h3 className="font-heading text-[24px] sm:text-[30px] font-extrabold tracking-tight">
                {vi ? 'Phối Đồ AI Cùng Tủ Đồ' : 'Smart Wardrobe Styling'}
              </h3>
              <p className="mt-1 text-[13.5px] text-white/85">
                {vi ? 'Chọn đúng món còn thiếu theo dịp, phong cách & ngân sách' : 'Match new arrivals with pieces you own'}
              </p>
              <span className="mt-3 inline-flex items-center gap-1.5 border-b border-white pb-0.5 text-[13.5px] font-semibold">
                <span>{vi ? 'Gợi ý phối đồ' : 'Style now'}</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </Link>
        </div>

        {/* Bottom 4 Compact Studio Utilities (No separate scattered section below!) */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              to: '/closet',
              icon: Shirt,
              title: vi ? 'Tủ Đồ & Capsule' : 'Closet & Capsule',
              desc: vi ? 'Lưu đồ sẵn có, lịch mặc 7 ngày & so sánh độ dễ phối.' : 'Saved closet, 7-day plan & versatility check.',
            },
            {
              to: '/trip-packer',
              icon: Luggage,
              title: vi ? 'Xếp Vali Du Lịch' : 'Smart Trip Packer',
              desc: vi ? 'Lên hành lý theo thời tiết Đà Lạt, Phú Quốc, Hà Nội.' : 'Weather-smart packing list by destination.',
            },
            {
              to: '/poll',
              icon: QrCode,
              title: vi ? 'Bình Chọn Qua QR' : 'Live QR Outfit Poll',
              desc: vi ? 'Phân vân 2 bộ? Tạo mã QR để bạn bè chọn trực tiếp.' : 'Put Look A vs B and vote live via QR.',
            },
            {
              to: '/look-finder',
              icon: ScanSearch,
              title: vi ? 'Tìm Đồ Qua Ảnh' : 'Shop by Photo',
              desc: vi ? 'Tải ảnh outfit yêu thích tìm ngay mẫu tương đồng.' : 'Upload inspiration photo to match items.',
            },
          ].map((tool) => (
            <Link
              key={tool.to}
              to={tool.to}
              className="group flex items-start gap-3.5 rounded-xl border border-[#E6E8EF] bg-[#FAFAFB] p-4 hover:border-[#141722] hover:bg-white transition"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#141722] text-white group-hover:bg-[#2F45C5] transition">
                <tool.icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="font-heading text-[14.5px] font-extrabold text-[#141722] group-hover:text-[#2F45C5] transition">
                  {tool.title}
                </p>
                <p className="mt-0.5 text-[12.5px] leading-snug text-[#5C6274]">
                  {tool.desc}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* =================================================================
          8. GÓC MẶC ĐẸP — VIDEO THỰC TẾ (MINIMAL 4-CARD ROW)
      ================================================================= */}
      {videoShowcase.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-4 pt-16 sm:px-6 lg:px-10">
          <div className="flex items-baseline justify-between gap-4 mb-6">
            <h2 className="font-heading text-[26px] sm:text-[32px] font-extrabold tracking-tight text-[#141722]">
              {vi ? 'Lên dáng thực tế' : 'Style in Motion'}
            </h2>
            <Link
              to="/shop?hasVideo=true"
              className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#141722] hover:text-[#2F45C5] transition"
            >
              <span>{vi ? 'Xem tất cả' : 'View all'}</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
            {videoShowcase.map((p) => {
              const rv = p.reviewVideo!;
              return (
                <Link
                  key={p.id}
                  to={`/product/${p.id}`}
                  className="group relative aspect-[9/14] overflow-hidden rounded-xl bg-[#141722] flex flex-col justify-between"
                >
                  <img
                    src={rv.poster || p.image}
                    alt={p.name}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover opacity-90 transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />
                  <div />
                  <div className="relative z-10 flex justify-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-[#141722] shadow-md transition-transform group-hover:scale-110">
                      <Play className="h-4 w-4 fill-[#141722] ml-0.5" />
                    </span>
                  </div>
                  <div className="relative z-10 p-4 text-white">
                    <p className="font-heading text-[13.5px] font-bold leading-snug line-clamp-1">
                      {p.name}
                    </p>
                    <p className="price-num mt-0.5 text-[13.5px] font-semibold text-white/90">
                      {formatVnd(p.price)}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* =================================================================
          9. RECENTLY VIEWED (IF AVAILABLE — CLEAN BORDERLESS)
      ================================================================= */}
      {recentProducts.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-4 pt-16 sm:px-6 lg:px-10">
          <div className="flex items-baseline justify-between gap-4 mb-6">
            <h2 className="font-heading text-[24px] sm:text-[28px] font-extrabold tracking-tight text-[#141722]">
              {vi ? 'Đã xem gần đây' : 'Recently Viewed'}
            </h2>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#141722] hover:text-[#2F45C5] transition"
            >
              <span>{vi ? 'Tiếp tục mua sắm' : 'Continue shopping'}</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-5">
            {recentProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {/* Compact Online-Only Trust Footnote Banner (Replaces scattered duplicate feature bento) */}
      <section className="mx-auto max-w-[1440px] px-4 pt-16 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E6E8EF] bg-[#FAFAFB] p-6 sm:p-8 md:flex-row md:items-center">
          <div className="space-y-1">
            <h2 className="font-heading text-[20px] sm:text-[24px] font-extrabold text-[#141722]">
              {vi ? '100% Bán Hàng Trực Tuyến · Đổi Size Tận Nhà 15 Ngày' : '100% Online-Only D2C · 15-Day Doorstep Exchange'}
            </h2>
            <p className="text-[14px] text-[#5C6274]">
              {vi
                ? 'Kiểm hàng trước khi thanh toán COD · Giao hỏa tốc 2H TP.HCM · Tra cứu đơn và đổi trả chỉ mất 60 giây.'
                : 'Inspect on COD arrival · 2H HCMC express · Track orders and request swaps in 60 seconds.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link to="/orders" className="btn-secondary inline-flex items-center gap-1.5 px-5 text-[13.5px]">
              <span>{vi ? 'Tra cứu đơn hàng' : 'Track Order'}</span>
            </Link>
            <Link to="/about" className="btn-primary inline-flex items-center gap-1.5 px-5 text-[13.5px]">
              <span>{vi ? 'Về FITMATE 101' : 'About FITMATE 101'}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

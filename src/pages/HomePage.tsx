import React, { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Play,
  Luggage,
  QrCode,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ProductCard } from '../components/ProductCard';
import { api, formatVnd } from '../lib/api';
import type { FlashSaleConfig } from '../types';

const HERO_SLIDES = [
  {
    id: 'outerwear-fitmate',
    eyebrow: 'FITMATE URBAN · THU ĐÔNG 2026',
    titleVi: 'Áo Khoác Cản Gió\n& Da Lộn Cao Cấp',
    titleEn: 'Windproof &\nSuede Outerwear',
    subtitleVi: 'Chất liệu FitFlex™ cản gió, đứng phom gọn gàng từ công sở đến phố cuối tuần.',
    subtitleEn: 'FitFlex™ windproof shells and brushed suede tailored for city layers.',
    ctaVi: 'Khám phá BST Áo Khoác',
    ctaEn: 'Shop Outerwear',
    bannerSrc: '/images/banners/banner-outerwear.jpg',
    to: '/shop?category=outerwear',
    theme: 'dark' as const,
  },
  {
    id: 'womenswear-atelier',
    eyebrow: 'FITMATE ATELIER · THIẾT KẾ NỮ',
    titleVi: 'Thanh Lịch Tối Giản\nChuẩn Phom Tôn Dáng',
    titleEn: 'Effortless Tailored\nWomenswear',
    subtitleVi: 'Áo kiểu mềm thoáng, quần âu ống suông và đầm dạo phố thiết kế riêng cho vóc dáng Việt.',
    subtitleEn: 'Airy blouses and wide-leg tailoring crafted exclusively for modern women.',
    ctaVi: 'Xem BST Đồ Nữ',
    ctaEn: 'Explore Atelier',
    bannerSrc: '/images/banners/banner-womenswear.jpg',
    to: '/shop?gender=nu',
    theme: 'light' as const,
  },
  {
    id: 'smart-tailoring',
    eyebrow: 'FITMATE SMART · CÔNG SỞ HIỆN ĐẠI',
    titleVi: 'Sơ Mi Chống Nhăn\n& Quần Smart Pants',
    titleEn: 'Anti-Wrinkle Shirts\n& Smart Pants',
    subtitleVi: 'Công nghệ vải FitForm™ giữ nếp suốt 12 giờ làm việc, thoáng khí và co giãn nhẹ.',
    subtitleEn: 'FitForm™ easy-care tailoring that stays crisp from morning to evening.',
    ctaVi: 'Mua Dòng FitMate Smart',
    ctaEn: 'Shop FitMate Smart',
    bannerSrc: '/images/banners/banner-autumn.jpg',
    to: '/shop?brand=FITMATE%20SMART',
    theme: 'dark' as const,
  },
  {
    id: 'essentials-daily',
    eyebrow: 'FITMATE ESSENTIALS · MẶC ĐẸP MỖI NGÀY',
    titleVi: 'Cotton Compact\nThoáng Mát Bền Phom',
    titleEn: 'Compact Cotton\nDaily Staples',
    subtitleVi: 'Áo thun cổ tròn, polo dệt kim mềm mịn — hạn chế xù lông và dễ phối cùng mọi tủ đồ.',
    subtitleEn: 'Heavyweight tees and knit polos engineered for effortless repeat wear.',
    ctaVi: 'Khám phá Essentials',
    ctaEn: 'Shop Essentials',
    bannerSrc: '/images/banners/banner-newin.jpg',
    to: '/shop?brand=FITMATE%20ESSENTIALS',
    theme: 'dark' as const,
  },
  {
    id: 'move-footwear',
    eyebrow: 'FITMATE MOVE · SNEAKER & NĂNG ĐỘNG',
    titleVi: 'Êm Ái Mọi Nhịp Bước\nPhố Thị Hằng Ngày',
    titleEn: 'Featherlight Comfort\nIn Every Step',
    subtitleVi: 'Sneaker đệm êm AirFlex™ thiết kế tối giản, kết hợp hoàn hảo từ Smart Casual đến Streetwear.',
    subtitleEn: 'Minimalist AirFlex™ sneakers built for all-day urban movement.',
    ctaVi: 'Xem Sneaker FitMate',
    ctaEn: 'Shop FitMate Move',
    bannerSrc: '/images/banners/banner-fw26.jpg',
    to: '/shop?brand=FITMATE%20MOVE',
    theme: 'dark' as const,
  },
];

const QUICK_STORY_CIRCLES = [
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

  const [slideIdx, setSlideIdx] = useState(0);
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
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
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

  const goPrevSlide = () => setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  const goNextSlide = () => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);

  return (
    <div className="bg-white text-[#141722] pb-20">
      {/* =================================================================
          1. FULL-BLEED BESPOKE FITMATE EDITORIAL HERO BANNER
      ================================================================= */}
      <section className="relative w-full overflow-hidden bg-[#12151E]">
        <div className="relative h-[420px] sm:h-[500px] lg:h-[580px] w-full">
          {HERO_SLIDES.map((slide, idx) => {
            const isLight = slide.theme === 'light';
            return (
              <div
                key={slide.id}
                className={`absolute inset-0 transition-opacity duration-700 ${
                  idx === slideIdx ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
                }`}
              >
                <img
                  src={slide.bannerSrc}
                  alt={vi ? slide.titleVi.replace('\n', ' ') : slide.titleEn.replace('\n', ' ')}
                  className="h-full w-full object-cover object-right lg:object-center"
                />
                {/* Localized directional legibility scrim — strong on mobile 390px, open on desktop 1440px */}
                <div
                  className={`absolute inset-0 ${
                    isLight
                      ? 'bg-gradient-to-r from-[#F3EFE9]/95 via-[#F3EFE9]/82 to-[#F3EFE9]/35 lg:from-[#F3EFE9]/92 lg:via-[#F3EFE9]/40 lg:to-transparent'
                      : 'bg-gradient-to-r from-[#11131A]/92 via-[#11131A]/76 to-[#11131A]/35 lg:from-[#11131A]/85 lg:via-[#11131A]/40 lg:to-transparent'
                  }`}
                />

                {/* Three-Second Editorial Campaign Opening */}
                <div className="absolute inset-0 mx-auto flex max-w-[1440px] items-center px-6 sm:px-10 lg:px-14">
                  <div className="max-w-[330px] sm:max-w-[460px] lg:max-w-[540px] space-y-4">
                    <p
                      className={`text-[11px] font-bold uppercase tracking-[0.2em] ${
                        isLight ? 'text-[#4B5563]' : 'text-white/75'
                      }`}
                    >
                      {slide.eyebrow}
                    </p>

                    <h1
                      className={`editorial-display whitespace-pre-line text-[30px] sm:text-[44px] lg:text-[54px] font-extrabold ${
                        isLight ? 'text-[#141722]' : 'text-white'
                      }`}
                    >
                      {vi ? slide.titleVi : slide.titleEn}
                    </h1>

                    <p
                      className={`text-[14px] sm:text-[15.5px] leading-relaxed max-w-[440px] ${
                        isLight ? 'text-[#374151]' : 'text-white/80'
                      }`}
                    >
                      {vi ? slide.subtitleVi : slide.subtitleEn}
                    </p>

                    <div className="pt-2">
                      <Link
                        to={slide.to}
                        className={`inline-flex min-h-[46px] items-center gap-2 rounded-full px-6 text-[13.5px] font-bold transition ${
                          isLight
                            ? 'bg-[#141722] text-white hover:bg-[#2F45C5]'
                            : 'bg-white text-[#141722] hover:bg-[#F3F4F6]'
                        }`}
                      >
                        <span>{vi ? slide.ctaVi : slide.ctaEn}</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Bottom-Right Quiet Progress Lines + Theme-Aware Arrows */}
          <div className="absolute bottom-5 right-5 sm:bottom-8 sm:right-10 z-20 flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2">
              {HERO_SLIDES.map((s, idx) => {
                const isLightSlide = HERO_SLIDES[slideIdx]?.theme === 'light';
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    aria-label={`Banner ${idx + 1}`}
                    className={`h-[2px] transition-all cursor-pointer ${
                      idx === slideIdx
                        ? isLightSlide
                          ? 'w-10 bg-[#141722]'
                          : 'w-10 bg-white'
                        : isLightSlide
                        ? 'w-6 bg-[#141722]/25 hover:bg-[#141722]/60'
                        : 'w-6 bg-white/35 hover:bg-white/75'
                    }`}
                  />
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goPrevSlide}
                aria-label="Banner trước"
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition cursor-pointer ${
                  HERO_SLIDES[slideIdx]?.theme === 'light'
                    ? 'border-[#141722]/25 bg-white/80 text-[#141722] hover:bg-[#141722] hover:text-white'
                    : 'border-white/35 bg-black/25 text-white hover:bg-white hover:text-[#141722]'
                }`}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goNextSlide}
                aria-label="Banner tiếp theo"
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition cursor-pointer ${
                  HERO_SLIDES[slideIdx]?.theme === 'light'
                    ? 'border-[#141722]/25 bg-white/80 text-[#141722] hover:bg-[#141722] hover:text-white'
                    : 'border-white/35 bg-black/25 text-white hover:bg-white hover:text-[#141722]'
                }`}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          2. QUIET QUICK-CATEGORY STRIP (HAIRLINE INK FRAMES — NO LOUD RINGS)
      ================================================================= */}
      <section className="mx-auto max-w-[1440px] border-b border-[#EFEFF2] px-4 py-7 sm:px-6 lg:px-10">
        <div className="flex items-center justify-start sm:justify-center gap-5 sm:gap-8 overflow-x-auto pb-1 no-scrollbar">
          {QUICK_STORY_CIRCLES.map((item) => (
            <Link
              key={item.labelVi}
              to={item.to}
              className="group flex shrink-0 flex-col items-center gap-2"
            >
              <div className="h-16 w-16 rounded-full border border-[#E2E4EC] p-[3px] transition group-hover:border-[#141722]">
                <img
                  src={item.image}
                  alt={vi ? item.labelVi : item.labelEn}
                  className="h-full w-full rounded-full object-cover bg-[#F4F4F2] transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <span className="text-[12.5px] font-medium text-[#141722] group-hover:text-[#2F45C5] transition">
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
              <span className="price-num inline-flex items-center gap-1 rounded bg-[#141722] px-2.5 py-1 text-[12px] font-bold text-white">
                {String(Math.floor(dealSecondsLeft / 3600)).padStart(2, '0')}:
                {String(Math.floor((dealSecondsLeft % 3600) / 60)).padStart(2, '0')}:
                {String(dealSecondsLeft % 60).padStart(2, '0')}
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
          7. FULL-BLEED 50/50 EXPERIENCE SPLIT (PHÒNG THỬ ĐỒ / PHỐI ĐỒ)
      ================================================================= */}
      <section className="w-full grid grid-cols-1 md:grid-cols-2 gap-0">
        <Link
          to="/fitting-room?mode=ai-photo"
          className="group relative block h-[360px] lg:h-[430px] overflow-hidden bg-[#141722]"
        >
          <img
            src="/images/lookbook-campus.jpg"
            alt="Phòng Thử Đồ Trực Tuyến FITMATE"
            loading="lazy"
            className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
          <div className="absolute bottom-8 left-8 sm:bottom-10 sm:left-12 text-white">
            <h3 className="font-heading text-[26px] sm:text-[32px] font-extrabold tracking-tight">
              {vi ? 'Phòng Thử Đồ Trực Tuyến' : 'Virtual Fitting Studio'}
            </h3>
            <p className="mt-1 text-[13.5px] text-white/85">
              {vi ? 'Ướm thử áo & quần trực tiếp trên ảnh cá nhân' : 'Preview fits directly on your photo'}
            </p>
            <span className="mt-3 inline-flex items-center gap-1.5 border-b border-white pb-0.5 text-[14px] font-semibold">
              <span>{vi ? 'Thử đồ ngay' : 'Try on now'}</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </div>
        </Link>

        <Link
          to="/stylist"
          className="group relative block h-[360px] lg:h-[430px] overflow-hidden bg-[#141722]"
        >
          <img
            src="/images/hero-freshblue.jpg"
            alt="Gợi Ý Phối Đồ Cùng Tủ Đồ FITMATE"
            loading="lazy"
            className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
          <div className="absolute bottom-8 left-8 sm:bottom-10 sm:left-12 text-white">
            <h3 className="font-heading text-[26px] sm:text-[32px] font-extrabold tracking-tight">
              {vi ? 'Phối Đồ Cùng Tủ Đồ' : 'Smart Wardrobe Styling'}
            </h3>
            <p className="mt-1 text-[13.5px] text-white/85">
              {vi ? 'Chọn đúng món còn thiếu theo dịp & ngân sách' : 'Match new arrivals with pieces you own'}
            </p>
            <span className="mt-3 inline-flex items-center gap-1.5 border-b border-white pb-0.5 text-[14px] font-semibold">
              <span>{vi ? 'Gợi ý ngay' : 'Style now'}</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </div>
        </Link>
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

      {/* =================================================================
          10. ONLINE-ONLY SMART FEATURES BENTO (TRIP PACKER & LIVE QR POLL)
      ================================================================= */}
      <section className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-4 border-t border-[#EFEFF2] pt-12 md:flex-row md:items-end mb-7">
          <div>
            <h2 className="editorial-display text-[28px] sm:text-[36px] font-extrabold text-[#141722]">
              {vi ? 'Trải Nghiệm Mua Sắm Trực Tuyến Thông Minh' : 'Online-Exclusive Smart Tools'}
            </h2>
            <p className="mt-2 text-[14.5px] text-[#5C6274]">
              {vi
                ? '100% bán hàng trực tuyến · Giao toàn quốc & đổi size tận nhà 15 ngày — chọn đồ chuẩn hơn trước khi đặt.'
                : '100% online D2C — pack smarter for trips and vote on outfits with friends before checkout.'}
            </p>
          </div>

          <Link
            to="/about"
            className="inline-flex shrink-0 items-center gap-1.5 text-[14px] font-bold text-[#141722] hover:text-[#2F45C5] transition"
          >
            <span>{vi ? 'Về mô hình Online D2C' : 'About Online D2C'}</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <Link
            to="/trip-packer"
            className="group relative overflow-hidden rounded-xl md:col-span-7 min-h-[300px] lg:min-h-[340px] bg-[#141722] flex flex-col justify-end p-6 sm:p-8"
          >
            <img
              src="/images/banners/banner-autumn.jpg"
              alt="Trợ lý xếp vali du lịch theo thời tiết FITMATE"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-80 transition-transform duration-700 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#11131A]/90 via-[#11131A]/35 to-transparent" />
            <div className="relative z-10 max-w-lg text-white space-y-2">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.16em] text-white/80">
                <Luggage className="h-3.5 w-3.5" />
                {vi ? 'TRỢ LÝ XẾP VALI DU LỊCH' : 'SMART TRIP PACKER'}
              </span>
              <h3 className="editorial-display text-[24px] sm:text-[30px] font-extrabold">
                {vi ? 'Xếp Vali Theo Thời Tiết & Tủ Đồ Sẵn Có' : 'Pack By Weather & Your Own Closet'}
              </h3>
              <p className="text-[14px] text-white/80">
                {vi
                  ? 'Chọn điểm đến (Đà Lạt, Phú Quốc, Hà Nội...) và số ngày đi — xếp lịch mặc xoay vòng từng ngày, chỉ mua bù đúng 1–2 món còn thiếu.'
                  : 'Pick destination and duration to rotate existing closet items and buy only the missing pieces.'}
              </p>
              <span className="pt-1 inline-flex items-center gap-1.5 border-b border-white pb-0.5 text-[13.5px] font-semibold">
                <span>{vi ? 'Lập danh sách hành lý' : 'Build packing list'}</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </Link>

          <Link
            to="/poll"
            className="group relative overflow-hidden rounded-xl md:col-span-5 min-h-[300px] lg:min-h-[340px] bg-[#141722] flex flex-col justify-end p-6 sm:p-8"
          >
            <img
              src="/images/lookbook-campus.jpg"
              alt="Bình chọn phối đồ trực tiếp qua mã QR FITMATE"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-80 transition-transform duration-700 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#11131A]/90 via-[#11131A]/40 to-transparent" />
            <div className="relative z-10 text-white space-y-2">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.16em] text-white/80">
                <QrCode className="h-3.5 w-3.5" />
                {vi ? 'HỎI BẠN BÈ TRỰC TIẾP' : 'LIVE QR OUTFIT POLL'}
              </span>
              <h3 className="editorial-display text-[24px] sm:text-[28px] font-extrabold">
                {vi ? 'Phân Vân 2 Bộ? Tạo Mã QR Bình Chọn' : 'Torn Between 2 Looks? Poll Live'}
              </h3>
              <p className="text-[14px] text-white/80">
                {vi
                  ? 'Đặt Bộ A cạnh Bộ B, quét mã QR để bạn bè bình chọn thời gian thực rồi chốt mua bộ thắng cuộc.'
                  : 'Put Look A vs Look B, share a scannable QR code, and watch live votes decide.'}
              </p>
              <span className="pt-1 inline-flex items-center gap-1.5 border-b border-white pb-0.5 text-[13.5px] font-semibold">
                <span>{vi ? 'Mở phòng bình chọn QR' : 'Open QR Poll'}</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}

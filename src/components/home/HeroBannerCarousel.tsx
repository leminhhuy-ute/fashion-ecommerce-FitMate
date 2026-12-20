import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Snowflake } from 'lucide-react';

interface HeroBannerCarouselProps {
  vi: boolean;
}

const SLIDE_THEMES: Array<{ id: string; lightControls: boolean }> = [
  { id: 'xmas-icons', lightControls: false },
  { id: 'atelier-womenswear', lightControls: true },
  { id: 'all-the-shoes', lightControls: true },
  { id: 'essentials-tee-promo', lightControls: true },
  { id: 'winter-street', lightControls: false },
];

const ALL_SHOES_LINEUP = [
  {
    id: 'prod-105',
    name: 'AirFlex Obsidian',
    price: '1.190.000đ',
    image: '/images/banners/shoe-cut-1.png',
    to: '/product/prod-105',
    offsetClass: 'translate-y-7 xl:translate-y-9 -rotate-[8deg]',
    sizeClass: 'w-[148px] sm:w-[178px] lg:w-[196px] xl:w-[222px]',
  },
  {
    id: 'prod-106',
    name: 'Heritage Cream',
    price: '990.000đ',
    image: '/images/banners/shoe-cut-2.png',
    to: '/product/prod-106',
    offsetClass: '-translate-y-4 xl:-translate-y-5 rotate-[5deg]',
    sizeClass: 'w-[145px] sm:w-[175px] lg:w-[192px] xl:w-[216px]',
  },
  {
    id: 'prod-107',
    name: 'Porcelain Sky',
    price: '1.050.000đ',
    image: '/images/banners/shoe-cut-3.png',
    to: '/product/prod-107',
    offsetClass: '-translate-y-7 xl:-translate-y-9 -rotate-[4deg]',
    sizeClass: 'w-[145px] sm:w-[175px] lg:w-[192px] xl:w-[216px]',
  },
  {
    id: 'prod-103',
    name: 'AirFlex Teal',
    price: '1.150.000đ',
    image: '/images/banners/shoe-cut-4.png',
    to: '/product/prod-103',
    offsetClass: 'translate-y-6 xl:translate-y-8 rotate-[6deg]',
    sizeClass: 'w-[148px] sm:w-[178px] lg:w-[196px] xl:w-[222px]',
  },
  {
    id: 'prod-104',
    name: 'AirFlex Sunset',
    price: '1.150.000đ',
    image: '/images/banners/shoe-cut-5.png',
    to: '/product/prod-104',
    offsetClass: '-translate-y-9 xl:-translate-y-12 -rotate-[6deg]',
    sizeClass: 'w-[150px] sm:w-[180px] lg:w-[198px] xl:w-[224px]',
  },
  {
    id: 'prod-109',
    name: 'Move Lilac Knit',
    price: '1.090.000đ',
    image: '/images/banners/shoe-cut-6.png',
    to: '/product/prod-109',
    offsetClass: 'translate-y-2 xl:translate-y-3 rotate-[4deg]',
    sizeClass: 'w-[145px] sm:w-[175px] lg:w-[192px] xl:w-[218px]',
  },
];

function PromoSparkle({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
    >
      {/* Large 4-point hand-drawn sparkle */}
      <path
        d="M27 6 C29 19, 32 23, 46 26 C32 29, 29 33, 27 46 C25 33, 22 29, 8 26 C22 23, 25 19, 27 6 Z"
        fill="#FDE047"
        stroke="#0F2A44"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {/* Companion mini sparkle */}
      <path
        d="M50 37 C51 43, 52.5 45, 58 46.5 C52.5 48, 51 50, 50 56 C49 50, 47.5 48, 42 46.5 C47.5 45, 49 43, 50 37 Z"
        fill="#FEF08A"
        stroke="#0F2A44"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HeroBannerCarousel({ vi }: HeroBannerCarouselProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % SLIDE_THEMES.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [paused]);

  const goPrev = () => setSlideIdx((prev) => (prev - 1 + SLIDE_THEMES.length) % SLIDE_THEMES.length);
  const goNext = () => setSlideIdx((prev) => (prev + 1) % SLIDE_THEMES.length);
  const isLightNav = SLIDE_THEMES[slideIdx]?.lightControls;

  return (
    <section
      className="relative w-full overflow-hidden bg-[#141722]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="Banner bộ sưu tập FITMATE"
    >
      <div className="relative h-[560px] sm:h-[560px] lg:h-[600px] w-full">
        {/* =================================================================
            SLIDE 1: FITMATE XMAS 2026 — FULL-OUTFIT K-STYLE ICONS (NO NAMES!)
        ================================================================= */}
        <div
          className={`absolute inset-0 transition-opacity duration-300 ${
            slideIdx === 0 ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
          }`}
          style={{
            background:
              'radial-gradient(circle at 24% 35%, #C93518 0%, #9E1F12 52%, #6E110B 100%)',
          }}
        >
          {/* Subtle holiday star silhouettes */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
            viewBox="0 0 1440 600"
            preserveAspectRatio="none"
          >
            <g fill="#420703">
              <path d="M470 430l12 36 38 1-30 22 11 36-31-22-31 22 11-36-30-22 38-1z" />
              <path d="M370 505l7 21 22 1-18 13 7 21-18-13-18 13 7-21-18-13 22-1z" />
              <path d="M565 88l9 26 28 1-22 16 8 26-23-16-23 16 8-26-22-16 28-1z" />
            </g>
          </svg>
          {/* Festive Evergreen Ribbons */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 h-48 w-84 opacity-90 hidden sm:block"
            viewBox="0 0 340 190"
            fill="none"
          >
            <path
              d="M15 -10 C 105 45, 235 45, 350 155"
              stroke="#4B6E1A"
              strokeWidth="22"
              strokeLinecap="round"
            />
            <path
              d="M15 -10 C 105 45, 235 45, 350 155"
              stroke="#FBF4E4"
              strokeWidth="2"
              strokeDasharray="6 8"
            />
          </svg>
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute right-0 bottom-0 h-44 w-[520px] opacity-95 hidden md:block"
            viewBox="0 0 520 170"
            fill="none"
          >
            <path
              d="M-10 178 C 125 108, 320 116, 530 98"
              stroke="#557A1F"
              strokeWidth="26"
              strokeLinecap="round"
            />
            <path
              d="M-10 178 C 125 108, 320 116, 530 98"
              stroke="#FBF4E4"
              strokeWidth="1.8"
              strokeDasharray="8 10"
            />
          </svg>

          <div className="relative mx-auto grid h-full max-w-[1440px] grid-cols-1 items-center gap-4 px-6 sm:px-10 lg:grid-cols-12 lg:px-14">
            {/* Left Copy */}
            <div className="lg:col-span-5 space-y-4 text-[#FFF8EE]">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#FFF5E4] px-4 py-1.5 text-[12px] font-extrabold tracking-wide text-[#8E1C13] shadow-xs">
                <Snowflake className="h-3.5 w-3.5" />
                {vi ? 'Mùa lễ hội · 13.12 – 25.12' : 'Holiday Season · Dec 13 – Dec 25'}
              </span>

              <h1 className="editorial-display text-[42px] sm:text-[54px] lg:text-[62px] font-black tracking-[-0.035em] leading-[1.01] text-[#FFF8EE]">
                FITMATE
                <br />
                XMAS 2026
              </h1>

              <p className="max-w-[440px] text-[14px] sm:text-[15.5px] leading-relaxed text-[#FFF8EE]/90">
                {vi
                  ? 'Cảm hứng phối đồ K-Style mùa lễ hội — ưu đãi lên đến 45% toàn hệ thống Online, Flash Deal 24/12 & 25/12 từ 199K.'
                  : 'K-Style holiday outfit inspiration — up to 45% off sitewide online, Christmas Eve drops from 199K.'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/shop?promo=true"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#FFF8EE] px-7 text-[14px] font-extrabold text-[#141722] shadow-lg hover:bg-white transition"
                >
                  <span>{vi ? 'MUA NGAY' : 'SHOP NOW'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <p className="pt-1 text-[12px] font-medium text-[#F9DFBA]/90">
                {vi
                  ? 'Freeship đơn từ 399K · Giao hỏa tốc 2H TP.HCM · Đổi size tận nhà 15 ngày'
                  : 'Free shipping ≥399K · 2H HCMC express · 15-day doorstep exchange'}
              </p>
            </div>

            {/* Right: 3 Large Full-Outfit Editorial Cards (Clean photography — ZERO artist names below!) */}
            <div className="relative hidden lg:flex lg:col-span-7 items-center justify-center h-[505px] xl:h-[525px] -mt-6">
              {/* Left Tilted Outfit Card */}
              <Link
                to="/shop?promo=true"
                aria-label="Khám phá outfit Smart Tailoring mùa lễ hội"
                className="group relative -mr-9 z-10 h-[400px] w-[250px] xl:h-[430px] xl:w-[272px] -rotate-[6deg] overflow-hidden rounded-2xl border-2 border-white/85 bg-[#1D232B] shadow-2xl transition-transform duration-500 hover:scale-[1.03] hover:z-30"
              >
                <img
                  src="/images/banners/artist-jungkook.jpg"
                  alt="Cảm hứng outfit vest lễ hội FITMATE"
                  className="h-full w-full object-cover object-top"
                />
              </Link>

              {/* Center Elevated Outfit Card */}
              <Link
                to="/shop?category=outerwear"
                aria-label="Khám phá outfit áo khoác da lộn mùa lễ hội"
                className="group relative z-20 h-[455px] w-[300px] xl:h-[480px] xl:w-[325px] overflow-hidden rounded-2xl border-2 border-white bg-[#1D232B] shadow-[0_30px_60px_-14px_rgba(0,0,0,0.52)] transition-transform duration-500 hover:scale-[1.02]"
              >
                <img
                  src="/images/banners/artist-keonho.jpg"
                  alt="Cảm hứng outfit áo khoác da lộn FITMATE"
                  className="h-full w-full object-cover object-top"
                />
              </Link>

              {/* Right Tilted Outfit Card */}
              <Link
                to="/shop?brand=FITMATE%20URBAN"
                aria-label="Khám phá outfit áo khoác da FITMATE URBAN"
                className="group relative -ml-9 z-10 h-[400px] w-[250px] xl:h-[430px] xl:w-[272px] rotate-[5deg] overflow-hidden rounded-2xl border-2 border-white/85 bg-[#1D232B] shadow-2xl transition-transform duration-500 hover:scale-[1.03] hover:z-30"
              >
                <img
                  src="/images/banners/artist-gdragon-2.jpg"
                  alt="Cảm hứng outfit áo khoác da thời thượng FITMATE"
                  className="h-full w-full object-cover object-top"
                />
              </Link>

              {/* Circular Evergreen Holiday Sale Seal */}
              <div className="pointer-events-none absolute right-2 xl:right-3 top-2 z-30 flex h-24 w-24 flex-col items-center justify-center rounded-full border-2 border-[#FFF8EE]/85 bg-[#4E7018] text-center text-[#FFF8EE] shadow-xl rotate-[8deg]">
                <span className="text-[10px] font-bold uppercase tracking-wider leading-tight">
                  {vi ? 'GIẢM ĐẾN' : 'UP TO'}
                </span>
                <span className="price-num font-heading text-[28px] font-black leading-none">45%</span>
              </div>
            </div>
          </div>
        </div>

        {/* =================================================================
            SLIDE 2: KEPT ORIGINAL FITMATE ATELIER WOMENSWEAR BANNER
        ================================================================= */}
        <div
          className={`absolute inset-0 transition-opacity duration-300 bg-[#F3EFE9] ${
            slideIdx === 1 ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
          }`}
        >
          <img
            src="/images/banners/banner-womenswear.jpg"
            alt={vi ? 'FITMATE ATELIER — Thanh Lịch Tối Giản Chuẩn Phom Tôn Dáng' : 'FITMATE Atelier Tailored Womenswear'}
            className="h-full w-full object-cover object-right lg:object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#F3EFE9]/95 via-[#F3EFE9]/82 to-[#F3EFE9]/25 lg:from-[#F3EFE9]/92 lg:via-[#F3EFE9]/35 lg:to-transparent" />

          <div className="absolute inset-0 mx-auto flex max-w-[1440px] items-center px-6 sm:px-10 lg:px-14">
            <div className="max-w-[340px] sm:max-w-[460px] lg:max-w-[520px] space-y-4">
              <span className="inline-block rounded-full bg-[#141722] px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-white">
                {vi ? 'FITMATE ATELIER · THIẾT KẾ NỮ' : 'FITMATE ATELIER · WOMENSWEAR'}
              </span>

              <h2 className="editorial-display text-[32px] sm:text-[46px] lg:text-[52px] font-black leading-[1.06] text-[#141722]">
                {vi ? 'Thanh Lịch Tối Giản\nChuẩn Phom Tôn Dáng' : 'Effortless Tailored\nWomenswear'}
              </h2>

              <p className="max-w-[420px] text-[14.5px] sm:text-[15.5px] leading-relaxed text-[#4B5563]">
                {vi
                  ? 'Áo kiểu mềm thoáng, quần âu ống suông và đầm dạo phố thiết kế riêng cho vóc dáng Việt.'
                  : 'Airy blouses and wide-leg tailoring crafted exclusively for modern Vietnamese silhouettes.'}
              </p>

              <div className="pt-2">
                <Link
                  to="/shop?gender=nu"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#141722] px-7 text-[13.5px] font-extrabold text-white hover:bg-[#2F45C5] transition"
                >
                  <span>{vi ? 'Xem BST Đồ Nữ' : 'Explore Atelier'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* =================================================================
            SLIDE 3: "ALL THE SHOES" DIAGONAL CORAL + MINT EDITORIAL BANNER
            (Inspired by Reference Image 1 — 6 Real Transparent FitMate Sneakers)
        ================================================================= */}
        <div
          className={`absolute inset-0 transition-opacity duration-300 bg-[#DCEEE9] ${
            slideIdx === 2 ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
          }`}
        >
          {/* Full-bleed Diagonal Split + Geometric Editorial Accents SVG */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 1440 600"
            preserveAspectRatio="none"
          >
            <defs>
              <pattern
                id="coralStripes"
                width="18"
                height="18"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(-42)"
              >
                <rect width="18" height="18" fill="transparent" />
                <rect width="7" height="18" fill="#F3957E" fillOpacity="0.65" />
              </pattern>
              <pattern id="whiteDotTri" width="12" height="12" patternUnits="userSpaceOnUse">
                <circle cx="4" cy="4" r="2.1" fill="#FFFFFF" fillOpacity="0.92" />
              </pattern>
            </defs>

            {/* Upper-Right Soft Mint Base */}
            <rect width="1440" height="600" fill="#DDF0EB" />

            {/* Lower-Left Warm Editorial Coral Diagonal Half */}
            <polygon points="0,0 1390,600 0,600" fill="#EA694E" />

            {/* Top-Right Large Hollow White Ring + Soft Sage Back Circle */}
            <circle cx="1192" cy="8" r="96" fill="#C6DFD9" fillOpacity="0.6" />
            <circle cx="1175" cy="-4" r="90" fill="none" stroke="#FFFFFF" strokeWidth="13" />

            {/* Left Diagonal Seam Peach Circle + Double White Pill Bars */}
            <circle cx="315" cy="158" r="54" fill="#F69F8A" />
            <line
              x1="242"
              y1="176"
              x2="286"
              y2="160"
              stroke="#FFFFFF"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            <line
              x1="248"
              y1="191"
              x2="292"
              y2="175"
              stroke="#FFFFFF"
              strokeWidth="7.5"
              strokeLinecap="round"
            />

            {/* Bottom-Left Striped Salmon Circle */}
            <circle cx="72" cy="542" r="108" fill="url(#coralStripes)" />

            {/* Right Edge Twin Angled Parallel White Bars */}
            <line x1="1290" y1="252" x2="1465" y2="188" stroke="#FFFFFF" strokeWidth="18" />
            <line x1="1302" y1="292" x2="1475" y2="228" stroke="#FFFFFF" strokeWidth="18" />

            {/* Bottom-Right Subtle Translucent Mint Triangle + Dotted White Triangle */}
            <polygon points="1220,562 1285,465 1352,542" fill="#B8D9D2" fillOpacity="0.55" />
            <polygon points="1188,565 1248,476 1312,554" fill="url(#whiteDotTri)" />
          </svg>

          {/* Foreground Content: Top-Center Tracked Title + 6 Floating Sneakers Row */}
          <div className="relative mx-auto flex h-full max-w-[1440px] flex-col justify-between px-4 pt-8 pb-16 sm:px-8 lg:px-10 lg:pt-11 lg:pb-12">
            {/* Top-Center Header Block (Matches Reference Image 1) */}
            <div className="mx-auto text-center z-10">
              <h2 className="font-heading text-[34px] sm:text-[50px] lg:text-[62px] font-light uppercase tracking-[0.22em] text-[#232A2C] leading-none">
                ALL THE SHOES
              </h2>

              <div className="mt-3 flex items-center justify-center gap-3 sm:gap-5">
                <span className="h-[1.5px] w-10 sm:w-24 lg:w-32 bg-[#232A2C]/55" />
                <p className="text-[11px] sm:text-[13px] lg:text-[14px] font-semibold uppercase tracking-[0.18em] text-[#232A2C]/85">
                  {vi ? 'FITMATE MOVE · TOP 6 GIÀY THỂ THAO NỔI BẬT' : 'FITMATE MOVE · TOP 6 FEATURED SNEAKERS'}
                </p>
                <span className="h-[1.5px] w-10 sm:w-24 lg:w-32 bg-[#232A2C]/55" />
              </div>
            </div>

            {/* Center Diagonal Wave Lineup of 6 Transparent FitMate Sneakers */}
            <div className="relative z-10 mx-auto my-auto grid w-full max-w-[1320px] grid-cols-3 lg:grid-cols-6 items-center justify-items-center gap-2 sm:gap-4 px-2 py-2">
              {ALL_SHOES_LINEUP.map((shoe) => (
                <Link
                  key={shoe.id}
                  to={shoe.to}
                  aria-label={`${shoe.name} — ${shoe.price}`}
                  className={`group relative flex flex-col items-center justify-center transition-all duration-300 hover:z-30 hover:-translate-y-3 hover:scale-[1.07] ${shoe.offsetClass}`}
                >
                  <img
                    src={shoe.image}
                    alt={shoe.name}
                    className={`${shoe.sizeClass} h-auto object-contain select-none`}
                    style={{
                      filter: 'drop-shadow(10px 22px 14px rgba(72, 22, 10, 0.30))',
                    }}
                  />
                  {/* Quiet floating hover tag so resting look remains 100% pure like Reference Image 1 */}
                  <span className="pointer-events-none mt-1 rounded-full bg-[#141722]/90 px-3 py-1 text-[11px] font-bold text-white opacity-0 shadow-md transition-opacity duration-200 group-hover:opacity-100 whitespace-nowrap">
                    {shoe.name} · {shoe.price}
                  </span>
                </Link>
              ))}
            </div>

            {/* Subtle Bottom-Left Shop Footwear Pill CTA */}
            <div className="z-10 flex items-center justify-start pl-1 lg:pl-6">
              <Link
                to="/shop?category=footwear"
                className="inline-flex min-h-[40px] sm:min-h-[42px] items-center gap-2 rounded-full bg-[#141722] px-5 sm:px-6 text-[11.5px] sm:text-[12.5px] font-extrabold uppercase tracking-[0.12em] text-white shadow-lg hover:bg-white hover:text-[#141722] transition"
              >
                <span>{vi ? 'Khám phá BST Giày' : 'Shop All Footwear'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* =================================================================
            SLIDE 4: BRIGHT STICKER-CUTOUT TEE PROMO BANNER
            (Redesigned Matching User Reference Image 3 — Airy Ice-Blue + Die-Cut Models)
        ================================================================= */}
        <div
          className={`absolute inset-0 transition-opacity duration-300 bg-white overflow-hidden ${
            slideIdx === 3 ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
          }`}
        >
          {/* Bright Airy Ice-Blue Geometric Polygons + Subtle Halftone Dot Grid Background */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 1440 600"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="promoSkyStage" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="48%" stopColor="#EFF8FD" />
                <stop offset="100%" stopColor="#FFFFFF" />
              </linearGradient>
              <linearGradient id="centerGlowPoly" x1="15%" y1="10%" x2="85%" y2="90%">
                <stop offset="0%" stopColor="#D7EFFA" stopOpacity="0.88" />
                <stop offset="55%" stopColor="#E6F5FC" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#F4FAFE" stopOpacity="0.4" />
              </linearGradient>
              <pattern id="iceDotGrid" width="16" height="16" patternUnits="userSpaceOnUse">
                <circle cx="3" cy="3" r="1.45" fill="#7CC5E3" fillOpacity="0.24" />
              </pattern>
            </defs>

            <rect width="1440" height="600" fill="url(#promoSkyStage)" />
            {/* Light Halftone Dot Field across center-right & bottom */}
            <rect x="420" y="0" width="680" height="600" fill="url(#iceDotGrid)" />
            {/* Soft Ice-Blue Architectural Diagonal Facets */}
            <polygon points="0,0 590,0 710,360 150,600 0,600" fill="#EBF6FC" fillOpacity="0.55" />
            <polygon points="365,115 995,95 1075,495 320,545" fill="url(#centerGlowPoly)" />
            {/* Crisp Subtle Dashed Accent Line below Ribbon */}
            <path
              d="M425 466 Q 710 450 935 466"
              stroke="#0284C7"
              strokeOpacity="0.28"
              strokeWidth="2"
              strokeDasharray="6 6"
              fill="none"
            />
          </svg>

          {/* Top-Left Clean Dual Brand Lockup (Matching Reference Image 3) */}
          <div className="pointer-events-none absolute left-6 top-5 sm:left-10 sm:top-6 z-20 flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-heading text-[16px] sm:text-[18px] font-black tracking-tight text-[#035C86]">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0277A8] text-[12px] font-black text-white">
                F
              </span>
              FITMATE
            </span>
            <span className="text-[13px] font-bold text-[#7AA6BE]">×</span>
            <span className="font-heading text-[14px] sm:text-[15px] font-black uppercase tracking-[0.14em] text-[#141722]">
              ESSENTIALS <span className="text-[#0277A8]">230GSM</span>
            </span>
          </div>

          {/* Left Framing Model — Back View Dark Navy Tee with Die-Cut White Sticker Outline */}
          <div className="pointer-events-none hidden lg:block absolute left-3 xl:left-10 bottom-0 z-20">
            <PromoSparkle className="absolute -left-2 top-8 h-12 w-12 -rotate-12" />
            <img
              src="/images/banners/promo-model-left.png"
              alt="Áo Thun FitMate Essentials mặt sau"
              className="h-[365px] xl:h-[420px] w-auto object-contain select-none"
              style={{
                filter: 'drop-shadow(0 14px 24px rgba(3, 105, 161, 0.18))',
              }}
            />
          </div>

          {/* Right Framing Model — Front Smiling White Tee with Die-Cut White Sticker Outline */}
          <div className="pointer-events-none hidden lg:block absolute right-3 xl:right-8 bottom-0 z-10">
            <PromoSparkle className="absolute -right-2 xl:-right-4 top-12 h-14 w-14 rotate-12" />
            <img
              src="/images/banners/promo-model-right.png"
              alt="Áo Thun FitMate Essentials mặt trước"
              className="h-[420px] xl:h-[475px] w-auto object-contain select-none"
              style={{
                filter: 'drop-shadow(0 16px 26px rgba(3, 105, 161, 0.20))',
              }}
            />
          </div>

          {/* Center Main Stage: Overlapping Black & White Tees + 3D Sticker Headline + Ribbon + CTA */}
          <div className="relative z-20 mx-auto flex h-full max-w-[820px] flex-col items-center justify-center px-5 pt-12 sm:pt-8 lg:pt-4 pb-20 sm:pb-12 text-center">
            {/* Top Overlapping Floating Black & White FitMate Tees */}
            <div className="relative flex items-center justify-center h-[165px] sm:h-[205px] lg:h-[235px] w-full max-w-[440px] -mb-12 sm:-mb-16">
              <PromoSparkle className="absolute left-7 sm:left-14 top-4 h-10 w-10 -rotate-12 z-30" />

              {/* Back-Left Jet Black Tee */}
              <img
                src="/images/banners/promo-tee-dark.png"
                alt="Áo Polo Zip Đen FitMate"
                className="relative z-10 -mr-10 sm:-mr-14 -mt-5 h-[160px] sm:h-[205px] lg:h-[230px] w-auto -rotate-[6deg] object-contain select-none transition-transform duration-500 hover:-rotate-[3deg]"
                style={{
                  filter: 'drop-shadow(0 16px 24px rgba(15, 23, 42, 0.24))',
                }}
              />

              {/* Front-Right Crisp Ice-White Tee */}
              <img
                src="/images/banners/promo-tee-light.png"
                alt="Áo Thun FitCool Trắng FitMate"
                className="relative z-20 mt-8 sm:mt-10 h-[155px] sm:h-[195px] lg:h-[222px] w-auto rotate-[8deg] object-contain select-none transition-transform duration-500 hover:rotate-[4deg]"
                style={{
                  filter: 'drop-shadow(0 18px 26px rgba(3, 105, 161, 0.22))',
                }}
              />
            </div>

            {/* Layered 3D Sticker Display Headline (Thick Crisp White Stroke + Ocean Teal Fill) */}
            <div className="relative z-30 select-none">
              <p
                className="font-heading italic font-black text-[22px] sm:text-[28px] lg:text-[32px] tracking-[-0.02em] text-[#054A6E] -rotate-[3deg] mb-0.5"
                style={{
                  WebkitTextStroke: '6px #FFFFFF',
                  paintOrder: 'stroke fill',
                  filter: 'drop-shadow(0 4px 8px rgba(3, 105, 161, 0.22))',
                }}
              >
                {vi ? 'Mặc Chuẩn Phom' : 'Everyday Fit'}
              </p>

              <h2
                className="font-heading italic font-black text-[42px] sm:text-[62px] lg:text-[74px] tracking-[-0.03em] leading-[1.03] text-[#026A99] -rotate-[2deg]"
                style={{
                  WebkitTextStroke: '11px #FFFFFF',
                  paintOrder: 'stroke fill',
                  filter: 'drop-shadow(0 8px 18px rgba(2, 106, 153, 0.30))',
                }}
              >
                {vi ? 'Nhận Quà Xinh' : 'Sweet Gift Drop'}
              </h2>
            </div>

            {/* Promo Ribbon + Bold Stacked Offer Callout + Cute Voucher Badge (Matching Reference Image 3) */}
            <div className="relative z-30 mt-5 flex flex-wrap items-center justify-center gap-3 sm:gap-5">
              {/* Tilted Ocean-Teal Ribbon Tag */}
              <div
                className="-skew-x-[12deg] rounded-sm border-[3px] border-white bg-gradient-to-r from-[#026C9A] to-[#0891C2] px-5 py-2 shadow-[0_10px_22px_-6px_rgba(2,106,153,0.45)]"
              >
                <span className="block skew-x-[12deg] font-heading italic text-[17px] sm:text-[22px] font-black tracking-wide text-white">
                  {vi ? 'Khuyến Mãi' : 'Promo Deal'}
                </span>
              </div>

              {/* Bold Two-Line Offer Callout */}
              <div className="text-left leading-[1.15]">
                <p className="font-heading text-[18px] sm:text-[23px] font-black uppercase tracking-tight text-[#035B85]">
                  {vi ? 'MUA 2 ÁO THUN' : 'BUY 2 TEES'}
                </p>
                <p className="font-heading text-[18px] sm:text-[23px] font-black uppercase tracking-tight text-[#0284C7]">
                  {vi ? 'GIẢM 15% · TẶNG QUÀ' : '15% OFF · FREE GIFT'}
                </p>
              </div>

              {/* Cute Illustrated Voucher Ticket Sticker (Replaces SD-card mascot for FitMate!) */}
              <div className="relative hidden sm:flex items-center">
                <div className="flex h-16 w-14 rotate-[9deg] flex-col items-center justify-center rounded-xl border-[2.5px] border-[#0F2A44] bg-gradient-to-b from-[#FEF08A] to-[#FACC15] text-[#0F2A44] shadow-md">
                  <span className="text-[9px] font-black uppercase tracking-wider leading-none">XMAS</span>
                  <span className="price-num font-heading text-[18px] font-black leading-tight">-15%</span>
                  <span className="mt-0.5 h-1.5 w-6 rounded-full bg-[#0F2A44]/20" />
                </div>
                <PromoSparkle className="-ml-2 -mb-8 h-9 w-9" />
              </div>
            </div>

            {/* Clean Action CTA + Validity Note */}
            <div className="relative z-30 mt-5 flex flex-col items-center gap-2">
              <Link
                to="/shop?brand=FITMATE%20ESSENTIALS"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#026A99] px-7 text-[13.5px] font-extrabold text-white shadow-[0_10px_24px_-6px_rgba(2,106,153,0.55)] hover:bg-[#034F73] transition"
              >
                <span>{vi ? 'Sắm Combo Áo Thun Ngay' : 'Shop Essentials Tees'}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <p className="text-[11px] font-semibold text-[#0369A1]/80">
                {vi
                  ? '*Áp dụng từ 13/12 – 25/12/2026 cho dòng Áo Thun & Polo FitMate (hoặc đến khi hết quà tặng)'
                  : '*Valid Dec 13 – Dec 25, 2026 on FitMate Essentials Tees & Polos while gifts last'}
              </p>
            </div>
          </div>
        </div>

        {/* =================================================================
            SLIDE 5: FULL-BLEED CHRISTMAS EVENING OUTERWEAR LIFESTYLE
        ================================================================= */}
        <div
          className={`absolute inset-0 transition-opacity duration-300 ${
            slideIdx === 4 ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
          }`}
        >
          <img
            src="/images/banners/xmas-lifestyle-hero.jpg"
            alt={vi ? 'Bộ sưu tập Áo khoác & Len Thu Đông FITMATE' : 'FITMATE Winter Outerwear Collection'}
            className="h-full w-full object-cover object-right lg:object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#120D0A]/92 via-[#120D0A]/62 to-transparent lg:from-[#120D0A]/85 lg:via-[#120D0A]/30 lg:to-transparent" />

          <div className="absolute inset-0 mx-auto flex max-w-[1440px] items-center px-6 sm:px-10 lg:px-14">
            <div className="max-w-[340px] sm:max-w-[470px] lg:max-w-[530px] space-y-4">
              <span className="inline-block rounded-lg bg-[#D8F382] px-3.5 py-1 text-[12px] font-black uppercase tracking-[0.14em] text-[#141722]">
                {vi ? 'FITMATE URBAN · HÀNG MỚI VỀ' : 'FITMATE URBAN · NEW ARRIVALS'}
              </span>

              <h2 className="editorial-display text-[36px] sm:text-[50px] lg:text-[58px] font-black uppercase tracking-[-0.03em] leading-[1.02] text-white">
                {vi ? 'ÁO KHOÁC &\nLEN THU ĐÔNG' : 'WINTER\nOUTERWEAR'}
              </h2>

              <p className="max-w-[430px] text-[14.5px] sm:text-[16px] leading-relaxed text-white/90">
                {vi
                  ? 'Áo khoác dạ mịn, gile chần bông và cardigan dệt kim ấm nhẹ — giữ phom gọn gàng cho thời tiết se lạnh cuối năm.'
                  : 'Brushed overshirts, quilted vests, and knit cardigans tailored for cool evening layers.'}
              </p>

              <div className="pt-2">
                <Link
                  to="/shop?category=outerwear"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-white px-7 text-[13.5px] font-extrabold uppercase tracking-wide text-[#141722] hover:bg-[#D8F382] transition"
                >
                  <span>{vi ? 'Khám phá BST Áo Khoác' : 'Shop Outerwear'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* =================================================================
            MINIMAL BOTTOM-RIGHT PROGRESS BARS + ARROWS (ZERO TEXT LABELS!)
            Positioned clear of bottom-right floating support widget on desktop
        ================================================================= */}
        <div
          className={`absolute bottom-3 right-3 sm:bottom-5 sm:right-6 lg:right-24 z-30 flex items-center gap-2 sm:gap-3.5 rounded-full transition ${
            isLightNav
              ? 'bg-white/85 backdrop-blur-sm px-2.5 py-1 sm:px-3.5 sm:py-1.5 shadow-[0_6px_18px_-4px_rgba(20,23,34,0.16)] border border-[#141722]/10'
              : 'px-1 py-1'
          }`}
        >
          <div className="flex items-center gap-1.5 sm:gap-2">
            {SLIDE_THEMES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSlideIdx(idx)}
                aria-label={`Banner ${idx + 1}`}
                className={`h-[3px] rounded-full transition-all cursor-pointer ${
                  idx === slideIdx
                    ? isLightNav
                      ? 'w-7 sm:w-9 bg-[#141722]'
                      : 'w-8 sm:w-10 bg-white'
                    : isLightNav
                    ? 'w-4 sm:w-5 bg-[#141722]/25 hover:bg-[#141722]/60'
                    : 'w-4 sm:w-6 bg-white/35 hover:bg-white/75'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Banner trước"
              className={`flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border transition cursor-pointer ${
                isLightNav
                  ? 'border-[#141722]/20 bg-white text-[#141722] hover:bg-[#141722] hover:text-white'
                  : 'border-white/35 bg-black/25 text-white hover:bg-white hover:text-[#141722]'
              }`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Banner tiếp theo"
              className={`flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border transition cursor-pointer ${
                isLightNav
                  ? 'border-[#141722]/20 bg-white text-[#141722] hover:bg-[#141722] hover:text-white'
                  : 'border-white/35 bg-black/25 text-white hover:bg-white hover:text-[#141722]'
              }`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

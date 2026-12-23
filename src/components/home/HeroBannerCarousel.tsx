import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Snowflake } from 'lucide-react';
import { formatVnd } from '../../lib/api';
import type { Product } from '../../types';
import { FitMateLogo } from '../FitMateLogo';

interface HeroBannerCarouselProps {
  vi: boolean;
  products: Product[];
}

const SLIDE_THEMES: Array<{ id: string; lightControls: boolean }> = [
  { id: 'xmas-icons', lightControls: false },
  { id: 'atelier-womenswear', lightControls: true },
  { id: 'all-the-shoes', lightControls: true },
  { id: 'essentials-tee-promo', lightControls: true },
  { id: 'winter-ice', lightControls: true },
];

const ALL_SHOES_LINEUP = [
  {
    id: 'prod-105',
    image: '/images/banners/shoe-cut-1.png',
    offsetClass: 'translate-y-7 xl:translate-y-9 -rotate-[8deg]',
    sizeClass: 'w-[148px] sm:w-[152px] lg:w-[196px] xl:w-[222px]',
  },
  {
    id: 'prod-106',
    image: '/images/banners/shoe-cut-2.png',
    offsetClass: '-translate-y-4 xl:-translate-y-5 rotate-[5deg]',
    sizeClass: 'w-[145px] sm:w-[150px] lg:w-[192px] xl:w-[216px]',
  },
  {
    id: 'prod-107',
    image: '/images/banners/shoe-cut-3.png',
    offsetClass: '-translate-y-7 xl:-translate-y-9 -rotate-[4deg]',
    sizeClass: 'w-[145px] sm:w-[150px] lg:w-[192px] xl:w-[216px]',
  },
  {
    id: 'prod-103',
    image: '/images/banners/shoe-cut-4.png',
    offsetClass: 'translate-y-6 xl:translate-y-8 rotate-[6deg]',
    sizeClass: 'w-[148px] sm:w-[152px] lg:w-[196px] xl:w-[222px]',
  },
  {
    id: 'prod-104',
    image: '/images/banners/shoe-cut-5.png',
    offsetClass: '-translate-y-9 xl:-translate-y-12 -rotate-[6deg]',
    sizeClass: 'w-[150px] sm:w-[154px] lg:w-[198px] xl:w-[224px]',
  },
  {
    id: 'prod-109',
    image: '/images/banners/shoe-cut-6.png',
    offsetClass: 'translate-y-2 xl:translate-y-3 rotate-[4deg]',
    sizeClass: 'w-[145px] sm:w-[150px] lg:w-[192px] xl:w-[218px]',
  },
];

// Slide 2: the three looks are real catalogue photos rendered as cards (crisp at any width, never cropped by the frame)
const ATELIER_LOOKS = [
  { id: 'prod-36', image: '/images/catalog/prod-36-1.jpg', offsetClass: '' },
  { id: 'prod-100', image: '/images/catalog/prod-100-1.jpg', offsetClass: 'translate-y-4 lg:translate-y-6' },
  { id: 'prod-42', image: '/images/catalog/prod-42-1.jpg', offsetClass: '' },
];

// Slide 5: winter outerwear. Each tile names a real product feature from the catalogue.
const WINTER_FEATURES = [
  { id: 'prod-55', image: '/images/catalog/prod-55-1.jpg', labelVi: 'Phao giữ nhiệt', labelEn: 'Insulated puffer', posClass: 'object-center' },
  { id: 'prod-58', image: '/images/catalog/prod-58-3.jpg', labelVi: 'Chống gió 2 lớp', labelEn: '2-layer windproof', posClass: 'object-center' },
  { id: 'prod-53', image: '/images/catalog/prod-53-2.jpg', labelVi: 'Len dệt kim', labelEn: 'Knit cardigan', posClass: 'object-[50%_30%]' },
];

const WINTER_LOOKS = {
  center: { id: 'prod-53', image: '/images/catalog/prod-53-1.jpg' },
  right: { id: 'prod-55', image: '/images/catalog/prod-55-3.jpg' },
};

// Playfair Display (SIL OFL) initials, drawn as paths so the banner needs no extra font download
const SERIF_W_PATH =
  'M907 708V688Q888 684 865.0 665.5Q842 647 828 601L639 -5Q637 -5 635.0 -5.0Q633 -5 631 -5Q629 -5 627.0 -5.0Q625 -5 623 -5L411 624Q398 663 382.0 675.0Q366 687 352 688V708Q370 707 397.0 706.0Q424 705 449 705Q488 705 522.0 706.0Q556 707 577 708V688Q547 687 529.5 682.0Q512 677 509.5 660.0Q507 643 519 604L668 143L654 131L786 546Q804 601 802.5 631.5Q801 662 780.0 674.5Q759 687 717 688V708Q746 707 776.0 706.0Q806 705 832 705Q858 705 875.0 706.0Q892 707 907 708ZM208 708V688Q182 686 170.5 678.0Q159 670 159.5 652.5Q160 635 170 604L325 131L300 106L440 553L455 529L290 -5Q288 -5 286.0 -5.0Q284 -5 282 -5Q280 -5 278.0 -5.0Q276 -5 274 -5L62 624Q49 663 29.0 675.0Q9 687 -7 688V708Q13 707 42.5 706.0Q72 705 100 705Q133 705 161.5 706.0Q190 707 208 708Z';

const SERIF_D_PATH =
  'M315 708Q494 708 581.0 618.5Q668 529 668 362Q668 253 625.5 171.5Q583 90 502.0 45.0Q421 0 306 0Q291 0 266.0 1.0Q241 2 214.5 2.5Q188 3 166 3Q131 3 97.0 2.5Q63 2 42 0V20Q76 22 93.5 28.0Q111 34 117.0 52.0Q123 70 123 106V602Q123 639 117.0 656.5Q111 674 93.5 680.5Q76 687 42 688V708Q63 707 97.0 705.5Q131 704 164 705Q199 706 243.0 707.0Q287 708 315 708ZM290 690Q244 690 230.0 673.0Q216 656 216 604V104Q216 52 230.5 35.0Q245 18 291 18Q400 18 460.0 57.5Q520 97 544.0 173.0Q568 249 568 358Q568 470 541.5 543.5Q515 617 454.5 653.5Q394 690 290 690ZM363 366V346H9V366Z';

function SerifInitial({ letter, className }: { letter: 'D' | 'W'; className?: string }) {
  return letter === 'W' ? (
    <svg aria-hidden="true" viewBox="-7 0 914 713" className={className}>
      <path transform="matrix(1 0 0 -1 0 708)" d={SERIF_W_PATH} fill="currentColor" />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 723 708" className={className}>
      <path transform="matrix(1 0 0 -1 0 708)" d={SERIF_D_PATH} fill="currentColor" />
    </svg>
  );
}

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

export function HeroBannerCarousel({ vi, products }: HeroBannerCarouselProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (hovered || focused) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const timer = window.setInterval(() => {
      if (!reducedMotion.matches) setSlideIdx((prev) => (prev + 1) % SLIDE_THEMES.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [hovered, focused]);

  const goPrev = () => setSlideIdx((prev) => (prev - 1 + SLIDE_THEMES.length) % SLIDE_THEMES.length);
  const goNext = () => setSlideIdx((prev) => (prev + 1) % SLIDE_THEMES.length);
  const isLightNav = SLIDE_THEMES[slideIdx]?.lightControls;
  const outerwearFrom = useMemo(
    () =>
      products
        .filter((p) => p.category === 'outerwear' && p.price > 0)
        .reduce((min, p) => (min === 0 || p.price < min ? p.price : min), 0),
    [products]
  );

  return (
    <section
      className="relative w-full overflow-hidden bg-[#141722]"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      aria-label={vi ? 'Banner bộ sưu tập FITMATE' : 'FITMATE collection banners'}
    >
      <div className="relative h-[580px] md:h-[560px] lg:h-[600px] w-full">
        {/* =================================================================
            SLIDE 1: FITMATE XMAS 2026 — FULL-OUTFIT K-STYLE ICONS (NO NAMES!)
        ================================================================= */}
        <div
          inert={slideIdx !== 0}
          className={`absolute inset-0 motion-safe:transition-opacity duration-300 ${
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
            className="pointer-events-none absolute inset-0 hidden h-full w-full opacity-20 md:block"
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

          {/* Phones: copy, then the three photos, then a clear row (pb) for the banner controls. From md up: two columns. */}
          <div className="relative mx-auto grid h-full max-w-[1440px] grid-cols-1 content-center items-center gap-6 px-6 pb-14 sm:px-10 md:grid-cols-[minmax(0,1fr)_auto] md:gap-8 md:pb-0 lg:grid-cols-12 lg:content-stretch lg:gap-4 lg:px-14">
            {/* Left Copy */}
            <div className="space-y-2.5 text-[#FFF8EE] md:space-y-4 lg:col-span-5">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#FFF5E4] px-4 py-1 text-[12px] font-extrabold tracking-wide text-[#8E1C13] shadow-xs md:py-1.5">
                <Snowflake className="h-3.5 w-3.5" />
                {vi ? 'Mùa lễ hội' : 'Holiday Season'}
              </span>

              <h1 className="editorial-display text-[40px] md:text-[5.8vw] lg:text-[62px] font-black tracking-[-0.035em] leading-[1.01] text-[#FFF8EE]">
                FITMATE
                <br />
                XMAS 2026
              </h1>

              <p className="max-w-[440px] text-[14px] leading-normal text-[#FFF8EE]/90 max-lg:text-balance md:text-[15.5px] md:leading-relaxed">
                {vi
                  ? 'Cảm hứng phối đồ K-Style mùa lễ hội cùng các thiết kế đang ưu đãi.'
                  : 'Explore K-style holiday looks and designs on offer.'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/shop?promo=true"
                  data-snow
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#FFF8EE] px-7 text-[14px] font-extrabold text-[#141722] shadow-lg hover:bg-white transition"
                >
                  <span>{vi ? 'XEM ƯU ĐÃI' : 'SHOP OFFERS'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

            </div>

            {/* Right: 3 Full-Outfit Editorial Cards (Clean photography — ZERO artist names below!)
                Below lg every card keeps its photo's own ratio, so the whole outfit shows; --h is the middle card's height. */}
            <div className="relative flex items-center justify-center [--h:min(59vw,230px)] md:[--h:33vw] lg:col-span-7 lg:-mt-6 lg:h-[505px] xl:h-[525px]">
              {/* Left Tilted Outfit Card */}
              <Link
                to="/shop?promo=true"
                aria-label="Khám phá outfit Smart Tailoring mùa lễ hội"
                className="group relative z-10 -mr-[calc(var(--h)*0.09)] aspect-[1051/1944] h-[calc(var(--h)*0.92)] shrink-0 lg:-mr-9 lg:aspect-auto lg:h-[400px] lg:w-[250px] lg:shrink xl:h-[430px] xl:w-[272px] -rotate-[6deg] overflow-hidden rounded-xl lg:rounded-2xl border-2 border-white/85 bg-[#1D232B] shadow-2xl transition-transform duration-500 hover:scale-[1.03] hover:z-30"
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
                className="group relative z-20 aspect-[734/1195] h-[var(--h)] shrink-0 lg:aspect-auto lg:h-[455px] lg:w-[300px] lg:shrink xl:h-[480px] xl:w-[325px] overflow-hidden rounded-xl lg:rounded-2xl border-2 border-white bg-[#1D232B] shadow-[0_30px_60px_-14px_rgba(0,0,0,0.52)] transition-transform duration-500 hover:scale-[1.02]"
              >
                <img
                  src="/images/banners/artist-keonho.jpg"
                  alt="Cảm hứng outfit áo khoác da lộn FITMATE"
                  fetchPriority="high"
                  className="h-full w-full object-cover object-top"
                />
              </Link>

              {/* Right Tilted Outfit Card */}
              <Link
                to="/shop?brand=FITMATE%20URBAN"
                aria-label="Khám phá outfit áo khoác da FITMATE URBAN"
                className="group relative z-10 -ml-[calc(var(--h)*0.09)] aspect-[691/1215] h-[calc(var(--h)*0.92)] shrink-0 lg:-ml-9 lg:aspect-auto lg:h-[400px] lg:w-[250px] lg:shrink xl:h-[430px] xl:w-[272px] rotate-[5deg] overflow-hidden rounded-xl lg:rounded-2xl border-2 border-white/85 bg-[#1D232B] shadow-2xl transition-transform duration-500 hover:scale-[1.03] hover:z-30"
              >
                <img
                  src="/images/banners/artist-gdragon-2.jpg"
                  alt="Cảm hứng outfit áo khoác da thời thượng FITMATE"
                  className="h-full w-full object-cover object-top"
                />
              </Link>

            </div>
          </div>
        </div>

        {/* =================================================================
            SLIDE 2: FITMATE ATELIER WOMENSWEAR — 3 REAL CATALOGUE LOOKS
            (cards instead of one baked image: true colours, nothing cut off)
        ================================================================= */}
        <div
          inert={slideIdx !== 1}
          className={`absolute inset-0 motion-safe:transition-opacity duration-300 bg-gradient-to-r from-[#F5F1EB] via-[#F1ECE5] to-[#E8E2D8] ${
            slideIdx === 1 ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
          }`}
        >
          <div className="relative mx-auto grid h-full max-w-[1440px] grid-cols-1 content-center gap-6 px-6 sm:grid-cols-12 sm:items-center sm:gap-6 sm:px-10 lg:px-14 xl:grid-cols-[minmax(0,1fr)_auto]">
            <div className="space-y-3 sm:col-span-6 sm:space-y-4 lg:col-span-5 xl:col-span-1">
              <span className="inline-block rounded-full bg-[#141722] px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-white">
                {vi ? 'FITMATE ATELIER · THIẾT KẾ NỮ' : 'FITMATE ATELIER · WOMENSWEAR'}
              </span>

              <h2 className="editorial-display text-[30px] sm:text-[27px] md:text-[34px] lg:text-[40px] xl:text-[50px] font-black leading-[1.08] text-[#141722]">
                <span className="block text-balance">{vi ? 'Thanh Lịch Tối Giản' : 'Effortless Tailored'}</span>
                <span className="block text-balance">{vi ? 'Chuẩn Phom Tôn Dáng' : 'Womenswear'}</span>
              </h2>

              <p className="hidden max-w-[420px] text-[14.5px] leading-relaxed text-[#4B5563] sm:block lg:text-[15.5px]">
                {vi
                  ? 'Áo kiểu mềm thoáng, quần âu ống suông và đầm dạo phố thiết kế riêng cho vóc dáng Việt.'
                  : 'Airy blouses and wide-leg tailoring crafted exclusively for modern Vietnamese silhouettes.'}
              </p>

              <div className="pt-1 sm:pt-2">
                <Link
                  to="/shop?gender=nu"
                  data-snow
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#141722] px-7 text-[13.5px] font-extrabold text-white hover:bg-[#2F45C5] transition"
                >
                  <span>{vi ? 'Xem BST Đồ Nữ' : 'Explore Atelier'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="flex items-start justify-center gap-2.5 sm:col-span-6 sm:gap-3 lg:col-span-7 lg:-mt-10 lg:justify-end lg:gap-4 xl:col-span-1 xl:gap-5">
              {ATELIER_LOOKS.map((look) => {
                const product = products.find(({ id }) => id === look.id);
                return (
                  <Link
                    key={look.id}
                    to={product ? `/product/${product.id}` : '/shop?gender=nu'}
                    aria-label={product ? `${product.name} · ${formatVnd(product.price)}` : vi ? 'Xem BST Đồ Nữ' : 'Explore Atelier'}
                    className={`group relative block aspect-[6/11] w-[30%] max-w-[118px] overflow-hidden rounded-xl bg-white ring-1 ring-[#141722]/15 shadow-[0_22px_44px_-22px_rgba(20,23,34,0.45)] transition-transform duration-500 hover:-translate-y-1 sm:w-[31%] sm:max-w-none lg:w-[206px] lg:rounded-2xl xl:w-[220px] ${look.offsetClass}`}
                  >
                    <img
                      src={look.image}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    {product && (
                      <span className="pointer-events-none absolute inset-x-2 bottom-2 hidden truncate rounded-full bg-white/95 px-3 py-1.5 text-center text-[11.5px] font-bold text-[#141722] opacity-0 shadow-md transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 lg:block">
                        {formatVnd(product.price)}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        {/* =================================================================
            SLIDE 3: "ALL THE SHOES" DIAGONAL CORAL + MINT EDITORIAL BANNER
            (Inspired by Reference Image 1 — 6 Real Transparent FitMate Sneakers)
        ================================================================= */}
        <div
          inert={slideIdx !== 2}
          className={`absolute inset-0 motion-safe:transition-opacity duration-300 bg-[#DCEEE9] ${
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
              {ALL_SHOES_LINEUP.map((shoe) => {
                const product = products.find(({ id }) => id === shoe.id);
                const label = product
                  ? `${product.name} · ${formatVnd(product.price)}`
                  : vi ? 'Khám phá giày FitMate' : 'Shop FitMate footwear';

                return (
                  <Link
                    key={shoe.id}
                    to={product ? `/product/${product.id}` : '/shop?category=footwear'}
                    aria-label={label}
                    className={`group relative flex min-w-0 w-full flex-col items-center justify-center transition-all duration-300 hover:z-30 hover:-translate-y-3 hover:scale-[1.07] ${shoe.offsetClass}`}
                  >
                    <img
                      src={shoe.image}
                      alt=""
                      loading="lazy"
                      className={`${shoe.sizeClass} h-auto max-w-full object-contain select-none`}
                      style={{
                        filter: 'drop-shadow(10px 22px 14px rgba(72, 22, 10, 0.30))',
                      }}
                    />
                    <span className="pointer-events-none mt-1 max-w-full truncate rounded-full bg-[#141722]/90 px-3 py-1 text-[11px] font-bold text-white opacity-0 shadow-md transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                      {label}
                    </span>
                  </Link>
                );
              })}
            </div>

            {/* Subtle Bottom-Left Shop Footwear Pill CTA */}
            <div className="z-10 flex items-center justify-start pl-1 lg:pl-6">
              <Link
                to="/shop?category=footwear"
                data-snow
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
          inert={slideIdx !== 3}
          className={`absolute inset-0 motion-safe:transition-opacity duration-300 bg-white overflow-hidden ${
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
              loading="lazy"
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
              loading="lazy"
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
                loading="lazy"
                alt="Áo Polo Zip Đen FitMate"
                className="relative z-10 -mr-10 sm:-mr-14 -mt-5 h-[160px] sm:h-[205px] lg:h-[230px] w-auto -rotate-[6deg] object-contain select-none transition-transform duration-500 hover:-rotate-[3deg]"
                style={{
                  filter: 'drop-shadow(0 16px 24px rgba(15, 23, 42, 0.24))',
                }}
              />

              {/* Front-Right Crisp Ice-White Tee */}
              <img
                src="/images/banners/promo-tee-light.png"
                loading="lazy"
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
                {vi ? 'Dễ Phối Mỗi Ngày' : 'Easy Everyday Looks'}
              </h2>
            </div>

            {/* Collection ribbon and garment types */}
            <div className="relative z-30 mt-5 flex flex-wrap items-center justify-center gap-3 sm:gap-5">
              {/* Tilted Ocean-Teal Ribbon Tag */}
              <div
                className="-skew-x-[12deg] rounded-sm border-[3px] border-white bg-gradient-to-r from-[#026C9A] to-[#0891C2] px-5 py-2 shadow-[0_10px_22px_-6px_rgba(2,106,153,0.45)]"
              >
                <span className="block skew-x-[12deg] font-heading italic text-[17px] sm:text-[22px] font-black tracking-wide text-white">
                  Essentials
                </span>
              </div>

              <div className="text-left leading-[1.15]">
                <p className="font-heading text-[18px] sm:text-[23px] font-black uppercase tracking-tight text-[#035B85]">
                  {vi ? 'ÁO THUN' : 'TEES'}
                </p>
                <p className="font-heading text-[18px] sm:text-[23px] font-black uppercase tracking-tight text-[#0284C7]">
                  {vi ? 'VÀ ÁO POLO' : 'AND POLOS'}
                </p>
              </div>

              <PromoSparkle className="hidden h-12 w-12 rotate-12 sm:block" />
            </div>

            <div className="relative z-30 mt-5 flex flex-col items-center gap-2">
              <Link
                to="/shop?brand=FITMATE%20ESSENTIALS"
                data-snow
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#026A99] px-7 text-[13.5px] font-extrabold text-white shadow-[0_10px_24px_-6px_rgba(2,106,153,0.55)] hover:bg-[#034F73] transition"
              >
                <span>{vi ? 'Xem BST Essentials' : 'Shop Essentials'}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>

        {/* =================================================================
            SLIDE 5: WINTER OUTERWEAR — ICE PANEL + TWO LOOK CARDS + LIGHT PANEL
            Split layout: frozen texture on the left (title + feature tiles), two portrait
            looks straddling the edge, a light panel on the right with the call to action.
        ================================================================= */}
        <div
          inert={slideIdx !== 4}
          className={`absolute inset-0 overflow-hidden bg-gradient-to-b from-[#F6F8FA] to-[#E7ECF0] motion-safe:transition-opacity duration-300 [--px:24px] [--pr:0px] [--gap:10px] [--cw:150px] [--ch:200px] [--top:96px] sm:[--px:40px] md:[--cw:182px] md:[--ch:252px] md:[--top:112px] lg:[--px:56px] lg:[--cw:232px] lg:[--ch:320px] lg:[--top:98px] xl:[--pr:16px] xl:[--cw:282px] xl:[--ch:378px] xl:[--top:80px] ${
            slideIdx === 4 ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
          }`}
        >
          {/* Frozen texture: full-bleed on phones, ends behind the first look card from tablets up */}
          <div className="pointer-events-none absolute inset-y-0 left-0 right-0 md:right-[calc(max(0px,(100%-1440px)/2)+var(--px)+var(--pr)+var(--cw)+var(--gap)+var(--cw)*0.27)]">
            <img
              src="/images/banners/winter-ice.jpg"
              alt=""
              loading="lazy"
              className="h-full w-full object-cover object-left"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#052231]/70 via-[#052231]/35 to-[#052231]/10 md:from-[#052231]/62 md:via-[#052231]/22 md:to-transparent" />
          </div>

          <div className="relative mx-auto flex h-full max-w-[1440px] flex-col justify-center px-[var(--px)]">
            {/* Left: title + feature tiles */}
            <div className="relative z-10 text-white">
              <span className="inline-block rounded-full border border-white/40 bg-white/15 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.16em] text-white backdrop-blur-[2px]">
                {vi ? 'FITMATE URBAN · HÀNG MỚI VỀ' : 'FITMATE URBAN · NEW ARRIVALS'}
              </span>

              <h2
                className="mt-3 lg:mt-4"
                aria-label={vi ? 'Áo khoác và len thu đông — Đông ấm nhẹ' : 'Winter jackets and knits — light and warm'}
              >
                <span aria-hidden="true" className="flex items-end drop-shadow-[0_8px_22px_rgba(2,22,33,0.45)]">
                  <SerifInitial letter={vi ? 'D' : 'W'} className="h-[96px] w-auto shrink-0 md:h-[118px] lg:h-[146px] xl:h-[190px]" />
                  <span className="-ml-[2px] flex flex-col pb-[0.04em] lg:-ml-1">
                    <span className="mb-[16px] font-heading text-[12px] font-extrabold uppercase leading-none tracking-[0.08em] md:mb-[20px] md:text-[14px] lg:mb-[25px] lg:text-[16px] xl:mb-[32px] xl:text-[20px]">
                      {vi ? 'Áo khoác & Len' : 'Jackets & Knits'}
                    </span>
                    <span className="font-heading text-[56px] font-extrabold uppercase leading-[0.8] tracking-[-0.03em] md:text-[68px] lg:text-[84px] xl:text-[110px]">
                      {vi ? 'ÔNG' : 'INTER'}
                    </span>
                  </span>
                </span>
                <span aria-hidden="true" className="mt-1 block pl-[0.1em] text-[26px] font-extralight leading-none tracking-[0.02em] text-white/95 md:text-[30px] lg:text-[36px] xl:text-[44px]">
                  {vi ? 'ấm nhẹ · gọn phom' : 'light · warm · sharp'}
                </span>
              </h2>

              <div className="mt-5 hidden w-fit gap-2 rounded-xl border border-white/25 bg-[#052231]/30 p-2 backdrop-blur-[2px] md:flex lg:mt-6 lg:gap-2.5">
                {WINTER_FEATURES.map((feature) => {
                  const product = products.find(({ id }) => id === feature.id);
                  return (
                    <Link
                      key={feature.id}
                      to={product ? `/product/${product.id}` : '/shop?category=outerwear'}
                      aria-label={product ? `${product.name} · ${formatVnd(product.price)}` : vi ? feature.labelVi : feature.labelEn}
                      className="group relative block h-[112px] w-[96px] overflow-hidden rounded-lg ring-1 ring-white/30 lg:h-[128px] lg:w-[110px] xl:h-[150px] xl:w-[128px]"
                    >
                      <img
                        src={feature.image}
                        alt=""
                        loading="lazy"
                        className={`h-full w-full object-cover ${feature.posClass} transition-transform duration-500 group-hover:scale-[1.06]`}
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#03141D]/90 via-[#03141D]/55 to-transparent px-1.5 pb-2 pt-7 text-center text-[10.5px] font-extrabold uppercase leading-tight tracking-wide text-white lg:text-[11.5px]">
                        {vi ? feature.labelVi : feature.labelEn}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Two portrait looks: below the title on phones, anchored right from tablets up */}
            <div className="relative z-10 mt-5 flex gap-2.5 md:absolute md:right-[calc(var(--px)+var(--pr))] md:top-[var(--top)] md:mt-0 md:gap-[var(--gap)]">
              {([WINTER_LOOKS.center, WINTER_LOOKS.right] as const).map((look, idx) => {
                const product = products.find(({ id }) => id === look.id);
                return (
                  <div key={look.id} className="relative w-1/2 max-w-[180px] md:w-[var(--cw)] md:max-w-none">
                    {idx === 1 && (
                      <p className="absolute bottom-full right-0 mb-3 hidden text-right text-[10.5px] font-extrabold uppercase leading-tight tracking-[0.14em] text-[#141722] md:block xl:text-[11.5px]">
                        FITMATE URBAN
                        <br />
                        {vi ? 'THU ĐÔNG 2026' : 'FALL–WINTER 2026'}
                      </p>
                    )}
                    <Link
                      to={product ? `/product/${product.id}` : '/shop?category=outerwear'}
                      aria-label={product ? `${product.name} · ${formatVnd(product.price)}` : vi ? 'Khám phá BST Áo Khoác' : 'Shop Outerwear'}
                className="group relative block h-[200px] overflow-hidden rounded-md bg-[#DDE3E8] shadow-[0_26px_50px_-22px_rgba(3,25,38,0.6)] md:h-[var(--ch)]"
                    >
                      <img
                        src={look.image}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                      {product && (
                        <span className="pointer-events-none absolute inset-x-2 bottom-2 hidden truncate rounded-full bg-white/95 px-3 py-1.5 text-center text-[11.5px] font-bold text-[#141722] opacity-0 shadow-md transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 lg:block">
                          {formatVnd(product.price)}
                        </span>
                      )}
                    </Link>
                    {idx === 1 && (
                      <div className="absolute right-0 top-[calc(100%+16px)] hidden items-center justify-between gap-3 md:left-[calc(-1*(var(--gap)+var(--cw)*0.27)+14px)] md:flex">
                        <Link
                          to="/shop?category=outerwear"
                          data-snow
                          className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[4px] bg-[#D3202F] px-3.5 text-[12px] font-black uppercase tracking-[0.06em] text-white shadow-[0_8px_18px_-8px_rgba(211,32,47,0.7)] transition hover:bg-[#141722] lg:px-4"
                        >
                          {vi ? 'Khám phá ngay' : 'Explore now'}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                        <span className="shrink-0 xl:hidden">
                          <FitMateLogo variant="icon" tone="dark" />
                        </span>
                        <span className="hidden shrink-0 xl:block">
                          <FitMateLogo tone="dark" />
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Phones: call to action under the looks */}
            <div className="relative z-10 mt-4 flex items-center gap-3 md:hidden">
              <Link
                to="/shop?category=outerwear"
                data-snow
                className="inline-flex h-11 items-center gap-1.5 rounded-[4px] bg-[#D3202F] px-5 text-[12.5px] font-black uppercase tracking-[0.08em] text-white shadow-lg transition hover:bg-[#141722]"
              >
                {vi ? 'Khám phá ngay' : 'Explore now'}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              {outerwearFrom > 0 && (
                <span className="text-[11px] font-extrabold uppercase leading-tight tracking-[0.12em] text-white/90">
                  {vi ? 'Áo khoác từ' : 'Jackets from'}
                  <br />
                  <span className="price-num text-[13px] normal-case tracking-normal">{formatVnd(outerwearFrom)}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* =================================================================
            MINIMAL BOTTOM-RIGHT PROGRESS BARS + ARROWS (ZERO TEXT LABELS!)
            Positioned clear of bottom-right floating support widget on desktop
        ================================================================= */}
        <div
          className={`absolute bottom-3 left-1/2 -translate-x-1/2 sm:bottom-5 sm:left-auto sm:right-6 sm:translate-x-0 lg:right-24 z-30 flex items-center gap-2 sm:gap-3.5 rounded-full transition ${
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
                aria-pressed={idx === slideIdx}
                className={`rounded-full py-2.5 transition-all cursor-pointer ${
                  idx === slideIdx ? 'w-7 sm:w-9' : 'w-4 sm:w-6'
                }`}
              >
                <span className={`block h-[3px] w-full rounded-full ${
                  idx === slideIdx
                    ? isLightNav
                      ? 'bg-[#141722]'
                      : 'bg-white'
                    : isLightNav
                      ? 'bg-[#141722]/25'
                      : 'bg-white/35'
                }`} />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goPrev}
              aria-label={vi ? 'Banner trước' : 'Previous banner'}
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
              aria-label={vi ? 'Banner tiếp theo' : 'Next banner'}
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

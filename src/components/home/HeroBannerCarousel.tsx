import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Snowflake } from 'lucide-react';

interface HeroBannerCarouselProps {
  vi: boolean;
}

const SLIDE_THEMES: Array<{ id: string; lightControls: boolean }> = [
  { id: 'xmas-collage', lightControls: false },
  { id: 'winter-street', lightControls: false },
  { id: 'atelier-split', lightControls: false },
  { id: 'essentials-move', lightControls: true },
];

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
      <div className="relative h-[520px] sm:h-[550px] lg:h-[600px] w-full">
        {/* =================================================================
            SLIDE 1: FITMATE XMAS 2026 — LARGE MODEL COLLAGE & FESTIVE CRIMSON
        ================================================================= */}
        <div
          className={`absolute inset-0 transition-opacity duration-700 ${
            slideIdx === 0 ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
          }`}
          style={{
            background:
              'radial-gradient(circle at 24% 35%, #C93518 0%, #9E1F12 52%, #6E110B 100%)',
          }}
        >
          {/* Subtle translucent holiday star shadows */}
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
          {/* Festive Evergreen Ribbon Top-Right & Bottom-Right */}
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
            {/* Left Copy (5 cols to give maximum width to large model photos) */}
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
                  ? 'Ưu đãi lên đến 45% toàn hệ thống Online. Flash Deal trưa & tối mỗi ngày — đặc biệt 24/12 & 25/12 đồng giá từ 199K.'
                  : 'Up to 45% off sitewide online. Daily noon & evening Flash Deals — Christmas Eve drops from 199K.'}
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

            {/* Right: EXTRA-LARGE Commanding Tilted 3-Model Studio Collage (7 cols) */}
            <div className="relative hidden lg:flex lg:col-span-7 items-center justify-center h-[520px] xl:h-[545px]">
              {/* Left Tilted Model Card */}
              <Link
                to="/shop?category=outerwear"
                className="group relative -mr-10 z-10 h-[395px] w-[250px] xl:h-[425px] xl:w-[275px] -rotate-[6deg] overflow-hidden rounded-2xl border-2 border-white/85 bg-[#DCDCE0] shadow-2xl transition-transform duration-500 hover:scale-[1.03] hover:z-30"
              >
                <img
                  src="/images/catalog/prod-66-1.jpg"
                  alt="Áo khoác da lộn FITMATE"
                  className="h-full w-full object-cover object-top scale-[1.12] origin-top"
                />
              </Link>

              {/* Center Elevated Hero Model Card */}
              <Link
                to="/shop?brand=FITMATE%20SMART"
                className="group relative z-20 h-[465px] w-[305px] xl:h-[495px] xl:w-[335px] overflow-hidden rounded-2xl border-2 border-white bg-[#D8D8DC] shadow-[0_30px_60px_-14px_rgba(0,0,0,0.52)] transition-transform duration-500 hover:scale-[1.02]"
              >
                <img
                  src="/images/lookbook-office.jpg"
                  alt="Áo khoác cản gió FITMATE Smart"
                  className="h-full w-full object-cover object-top scale-[1.18] origin-top"
                />
              </Link>

              {/* Right Tilted Model Card */}
              <Link
                to="/shop?gender=nu"
                className="group relative -ml-10 z-10 h-[395px] w-[250px] xl:h-[425px] xl:w-[275px] rotate-[5deg] overflow-hidden rounded-2xl border-2 border-white/85 bg-[#E4E4E6] shadow-2xl transition-transform duration-500 hover:scale-[1.03] hover:z-30"
              >
                <img
                  src="/images/catalog/prod-100-1.jpg"
                  alt="Thiết kế Nữ FITMATE Atelier"
                  className="h-full w-full object-cover object-top scale-[1.16] origin-top"
                />
              </Link>

              {/* Circular Evergreen Holiday Sale Seal */}
              <div className="pointer-events-none absolute right-6 xl:right-10 top-5 z-30 flex h-26 w-26 flex-col items-center justify-center rounded-full border-2 border-[#FFF8EE]/85 bg-[#4E7018] text-center text-[#FFF8EE] shadow-xl rotate-[8deg]">
                <span className="text-[10.5px] font-bold uppercase tracking-wider leading-tight">
                  {vi ? 'GIẢM ĐẾN' : 'UP TO'}
                </span>
                <span className="price-num font-heading text-[30px] font-black leading-none">45%</span>
              </div>
            </div>
          </div>
        </div>

        {/* =================================================================
            SLIDE 2: FULL-BLEED PRODUCT COLLECTION — WINTER STREET OUTERWEAR
            (Pure Product Collection Banner: Edge-to-Edge Lifestyle Photo)
        ================================================================= */}
        <div
          className={`absolute inset-0 transition-opacity duration-700 ${
            slideIdx === 1 ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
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
            SLIDE 3: 50/50 SPLIT-SCREEN PRODUCT COLLECTION — ATELIER & SMART
            (Pure Product Collection Banner: Uncropped Studio Portrait Left + Editorial Right)
        ================================================================= */}
        <div
          className={`absolute inset-0 grid grid-cols-1 lg:grid-cols-12 transition-opacity duration-700 bg-[#162C24] ${
            slideIdx === 2 ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
          }`}
        >
          {/* Left 7 Cols: Pure Uncropped Studio Fashion Portrait */}
          <div className="relative h-full lg:col-span-7 overflow-hidden bg-[#EAE2D6]">
            <img
              src="/images/banners/xmas-atelier-split.jpg"
              alt={vi ? 'Bộ sưu tập FITMATE Atelier & Smart' : 'FITMATE Atelier & Smart Tailoring'}
              className="h-full w-full object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#162C24] via-[#162C24]/55 to-transparent lg:hidden" />
          </div>

          {/* Right 5 Cols: Clean Product Collection Details */}
          <div className="absolute inset-x-0 bottom-14 px-6 sm:px-10 lg:static lg:col-span-5 lg:flex lg:flex-col lg:justify-center lg:px-12 xl:px-14 text-[#F8F3EA]">
            <div className="max-w-[440px] space-y-4">
              <p className="text-[11.5px] font-extrabold uppercase tracking-[0.22em] text-[#E6C78B]">
                {vi ? 'FITMATE ATELIER · THIẾT KẾ CHUẨN PHOM' : 'FITMATE ATELIER · TAILORED EDIT'}
              </p>

              <h2 className="editorial-display text-[32px] sm:text-[42px] lg:text-[48px] font-extrabold leading-[1.06] text-[#FBF7F0]">
                {vi ? 'Áo Khoác Dạ,\nBlazer & Quần Âu' : 'Wool Coats,\nBlazers & Trousers'}
              </h2>

              <p className="text-[14px] sm:text-[15px] leading-relaxed text-[#F8F3EA]/80">
                {vi
                  ? 'Chất liệu giữ phom mượt mà, bảng màu trung tính be – nâu – xám dễ phối từ công sở đến tiệc tối cuối năm.'
                  : 'Refined drape in timeless camel, ivory, and charcoal palettes designed for work to evening.'}
              </p>

              <div className="pt-2 flex flex-wrap gap-2.5">
                <Link
                  to="/shop?gender=nu"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#E6C78B] px-6 text-[13.5px] font-extrabold text-[#162C24] hover:bg-[#F5E0B5] transition"
                >
                  <span>{vi ? 'Xem BST Đồ Nữ' : 'Shop Womenswear'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/shop?brand=FITMATE%20SMART"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#E6C78B]/45 px-5 text-[13px] font-bold text-[#FBF7F0] hover:bg-white/10 transition"
                >
                  <span>{vi ? 'Đồ Nam Smart' : 'Smart Men'}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* =================================================================
            SLIDE 4: LIGHT EDITORIAL PRODUCT SHOWCASE — ESSENTIALS & MOVE SNEAKER
            (Distinct Light Studio Theme #4: Asymmetric Feature + Stacked Product Tiles)
        ================================================================= */}
        <div
          className={`absolute inset-0 transition-opacity duration-700 bg-[#F4F0E8] ${
            slideIdx === 3 ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
          }`}
        >
          <div className="mx-auto grid h-full max-w-[1440px] grid-cols-1 items-center gap-8 px-6 sm:px-10 lg:grid-cols-12 lg:px-14">
            {/* Left 5 Cols: Crisp Ink Copy on Warm Stone */}
            <div className="lg:col-span-5 space-y-4 text-[#141722]">
              <p className="text-[11.5px] font-extrabold uppercase tracking-[0.2em] text-[#2F45C5]">
                {vi ? 'FITMATE ESSENTIALS & MOVE' : 'FITMATE ESSENTIALS & MOVE'}
              </p>

              <h2 className="editorial-display text-[34px] sm:text-[46px] lg:text-[52px] font-black leading-[1.04] text-[#141722]">
                {vi ? 'Cotton Compact\n& Sneaker AirFlex' : 'Compact Cotton\n& AirFlex Sneakers'}
              </h2>

              <p className="max-w-[430px] text-[14.5px] sm:text-[15.5px] leading-relaxed text-[#4B5563]">
                {vi
                  ? 'Áo thun cổ tròn, sơ mi chống nhăn FitForm™ kết hợp sneaker đế êm nhẹ — trang phục mặc đẹp hằng ngày không cần suy nghĩ.'
                  : 'Heavyweight cotton tees, anti-wrinkle shirts, and featherlight sneakers made for effortless daily wear.'}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/shop?brand=FITMATE%20ESSENTIALS"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#141722] px-7 text-[13.5px] font-extrabold text-white hover:bg-[#2F45C5] transition"
                >
                  <span>{vi ? 'Mua BST Essentials' : 'Shop Essentials'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/shop?category=footwear"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[#141722]/25 bg-white px-5 text-[13.5px] font-bold text-[#141722] hover:border-[#141722] transition"
                >
                  <span>{vi ? 'Xem Giày Sneaker' : 'Shop Sneakers'}</span>
                </Link>
              </div>
            </div>

            {/* Right 7 Cols: Asymmetric 2-Column Editorial Product Grid (Locked 440px height, zero clip) */}
            <div className="hidden lg:grid lg:col-span-7 grid-cols-12 gap-4 h-[440px] mb-6">
              <Link
                to="/shop?brand=FITMATE%20ESSENTIALS"
                className="group relative col-span-7 h-[440px] min-h-0 overflow-hidden rounded-2xl bg-[#E8E5DE]"
              >
                <img
                  src="/images/catalog/prod-23-3.jpg"
                  alt="Áo Thun Cotton Compact FITMATE"
                  className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent p-5 text-white">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">FITMATE ESSENTIALS</p>
                  <p className="font-heading text-[18px] font-extrabold">
                    {vi ? 'Áo Thun & Polo Dệt Kim' : 'Compact Tees & Knit Polos'}
                  </p>
                </div>
              </Link>

              <div className="col-span-5 flex flex-col gap-4 h-[440px] min-h-0">
                <Link
                  to="/shop?category=footwear"
                  className="group relative h-[212px] min-h-0 overflow-hidden rounded-2xl bg-white"
                >
                  <img
                    src="/images/catalog/prod-106-1.jpg"
                    alt="Sneaker FITMATE Move"
                    className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-4 py-3 text-white">
                    <p className="font-heading text-[14.5px] font-extrabold">
                      {vi ? 'Sneaker AirFlex™' : 'AirFlex™ Sneakers'}
                    </p>
                  </div>
                </Link>
                <Link
                  to="/shop?category=bottom"
                  className="group relative h-[212px] min-h-0 overflow-hidden rounded-2xl bg-[#E8E5DE]"
                >
                  <img
                    src="/images/catalog/prod-79-1.jpg"
                    alt="Quần Smart Pants FITMATE"
                    className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-4 py-3 text-white">
                    <p className="font-heading text-[14.5px] font-extrabold">
                      {vi ? 'Quần Smart Pants' : 'Smart Pants'}
                    </p>
                  </div>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* =================================================================
            MINIMAL BOTTOM-RIGHT PROGRESS BARS + ARROWS (ZERO TEXT LABELS!)
        ================================================================= */}
        <div className="absolute bottom-5 right-5 sm:bottom-7 sm:right-10 z-20 flex items-center gap-4">
          <div className="flex items-center gap-2">
            {SLIDE_THEMES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSlideIdx(idx)}
                aria-label={`Banner ${idx + 1}`}
                className={`h-[3px] rounded-full transition-all cursor-pointer ${
                  idx === slideIdx
                    ? isLightNav
                      ? 'w-10 bg-[#141722]'
                      : 'w-10 bg-white'
                    : isLightNav
                    ? 'w-6 bg-[#141722]/25 hover:bg-[#141722]/60'
                    : 'w-6 bg-white/35 hover:bg-white/75'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Banner trước"
              className={`flex h-10 w-10 items-center justify-center rounded-full border transition cursor-pointer ${
                isLightNav
                  ? 'border-[#141722]/25 bg-white/85 text-[#141722] hover:bg-[#141722] hover:text-white'
                  : 'border-white/35 bg-black/25 text-white hover:bg-white hover:text-[#141722]'
              }`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Banner tiếp theo"
              className={`flex h-10 w-10 items-center justify-center rounded-full border transition cursor-pointer ${
                isLightNav
                  ? 'border-[#141722]/25 bg-white/85 text-[#141722] hover:bg-[#141722] hover:text-white'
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

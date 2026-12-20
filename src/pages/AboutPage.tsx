import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Ruler,
  Layers,
  ShieldCheck,
  RefreshCw,
  Truck,
  PackageCheck,
  Wand2,
  BookOpen,
  Award,
  HeartHandshake,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FitMateLogo } from '../components/FitMateLogo';

const VALUE_PILLARS = [
  {
    icon: Ruler,
    titleVi: 'PHOM DÁNG VIỆT',
    titleEn: 'VIETNAMESE FIT',
    descVi: 'Mỗi mẫu áo quần đều được tinh chỉnh thông số vai, ngực, chiều dài theo vóc dáng người Việt trẻ.',
    descEn: 'Tailored shoulder, chest, and length proportions calibrated specifically for Vietnamese builds.',
  },
  {
    icon: Layers,
    titleVi: 'VẢI CHỌN LỌC',
    titleEn: 'HONEST FABRICS',
    descVi: 'Cotton Compact, Oxford chống nhăn, vải cản gió FitFlex™ — thoáng mát và bền phom sau nhiều lần giặt.',
    descEn: 'Compact cotton, easy-care Oxford, and FitFlex™ shells tested for repeat everyday wear.',
  },
  {
    icon: Wand2,
    titleVi: 'CÔNG NGHỆ AI THẬT',
    titleEn: 'PRACTICAL AI',
    descVi: 'Thử đồ lên ảnh cá nhân, đo số bộ phối Outfit Value, xếp vali du lịch và bình chọn QR cùng bạn bè.',
    descEn: 'Virtual try-on, deterministic Outfit Value scoring, trip packing, and live QR polls.',
  },
  {
    icon: ShieldCheck,
    titleVi: 'MINH BẠCH 100%',
    titleEn: '100% TRANSPARENT',
    descVi: 'Hiển thị rõ tồn kho từng size, đánh giá kèm chiều cao/cân nặng thực tế và cảnh báo form trực tiếp.',
    descEn: 'Live per-size stock, verified Fit-Twin buyer reviews, and direct form advisories.',
  },
  {
    icon: RefreshCw,
    titleVi: 'ĐỔI TRẢ TẬN NƠI',
    titleEn: 'DOORSTEP SWAPS',
    descVi: '100% bán trực tuyến kèm shipper đến tận nhà đổi size miễn phí trong 15 ngày trên toàn quốc.',
    descEn: '100% online D2C backed by 15-day nationwide doorstep size exchanges.',
  },
];

const JOURNEY_NODES = [
  {
    period: 'Q3 / 2023',
    tone: 'lime' as const,
    titleVi: 'Khởi nguồn từ khảo sát 420+ người trẻ',
    titleEn: 'Born from 420+ Young Shopper Interviews',
    descVi: '68% từng cất tủ đồ mua online vì lệch size hoặc khó phối. Ý tưởng FITMATE ra đời.',
    descEn: '68% bought online clothes that sat unworn. FITMATE began to fix that.',
    image: '/images/about-real-tailor.jpg',
    position: 'top' as const,
  },
  {
    period: 'Q1 / 2024',
    tone: 'pink' as const,
    titleVi: 'Ra mắt Outfit Value & Tủ Đồ Số',
    titleEn: 'Outfit Value Engine & Digital Closet',
    descVi: 'Đo số bộ đồ mới ghép được với tủ sẵn có, tăng 2,4 lần tần suất mặc lại.',
    descEn: 'Measuring real wardrobe compatibility before you buy.',
    image: null,
    position: 'bottom' as const,
  },
  {
    period: 'Q4 / 2024',
    tone: 'lime' as const,
    titleVi: '5 Dòng Thiết Kế Độc Quyền FITMATE',
    titleEn: '5 Proprietary FITMATE Lines',
    descVi: 'Quy hoạch 122+ thiết kế vào Essentials, Smart, Urban, Atelier và Move.',
    descEn: '122+ exclusive designs structured across 5 signature lines.',
    image: '/images/catalog/prod-12-1.jpg',
    position: 'top' as const,
  },
  {
    period: 'Q2 / 2025',
    tone: 'pink' as const,
    titleVi: 'Vận hành Kho Online 100% D2C TP.HCM',
    titleEn: '100% Online-Only Fulfillment Hub',
    descVi: 'Không mở tiệm vật lý — dồn 100% chi phí vào chất vải, giao hỏa tốc 2H và đổi size tận nhà.',
    descEn: 'Zero retail rent — reinvested into fabric quality & 2H HCMC express.',
    image: '/images/store-hcm-q10.jpg',
    position: 'bottom' as const,
  },
  {
    period: 'Q4 / 2025',
    tone: 'lime' as const,
    titleVi: 'Cộng đồng FitClub & Fit-Twin Reviews',
    titleEn: 'FitClub & Fit-Twin Body Reviews',
    descVi: '25.000+ thành viên đối chiếu chiều cao, cân nặng và video mặc thật trước khi chốt đơn.',
    descEn: '25,000+ FitClub members sharing real height/weight fit reviews.',
    image: null,
    position: 'top' as const,
  },
  {
    period: '2026',
    tone: 'pink' as const,
    titleVi: 'Phòng Thử Đồ AI, QR Poll & Xếp Vali',
    titleEn: 'AI Fitting Studio, QR Poll & Trip Packer',
    descVi: 'Hệ sinh thái mua sắm online khép kín từ ướm thử lên ảnh, hỏi bạn bè qua QR đến Pick-Pack chống nhầm size.',
    descEn: 'Full closed-loop online fashion platform from AI try-on to zero-mistake fulfillment.',
    image: '/images/catalog/prod-39-1.jpg',
    position: 'bottom' as const,
  },
  {
    period: 'TẦM NHÌN 2028',
    tone: 'indigo' as const,
    titleVi: 'Nền tảng thời trang D2C cá nhân hóa dẫn đầu',
    titleEn: 'Vietnam’s Leading Personalized D2C Brand',
    descVi: 'Mỗi tủ đồ người Việt thông minh hơn, ít lãng phí hơn và bền vững hơn từng ngày.',
    descEn: 'Smarter, zero-waste everyday wardrobes across Vietnam.',
    image: null,
    position: 'top' as const,
    future: true,
  },
];

const EXCLUSIVE_LINES = [
  {
    brand: 'FITMATE ESSENTIALS',
    tag: 'Cơ bản hằng ngày',
    tagEn: 'Everyday Core',
    descVi: 'Áo thun Cotton Compact 230gsm & Polo dệt kim thoáng mát, giữ phom bền đẹp.',
    descEn: '230gsm Compact Cotton tees & breathable knit polos built for daily rotation.',
    image: '/images/catalog/prod-23-3.jpg',
  },
  {
    brand: 'FITMATE SMART',
    tag: 'Công sở hiện đại',
    tagEn: 'Modern Office',
    descVi: 'Sơ mi chống nhăn FitForm™ & quần Smart Pants co giãn nhẹ suốt 12 giờ làm việc.',
    descEn: 'Anti-wrinkle FitForm™ shirts and stretch Smart Pants from desk to dinner.',
    image: '/images/lookbook-office.jpg',
  },
  {
    brand: 'FITMATE URBAN',
    tag: 'Áo khoác & Đường phố',
    tagEn: 'Outerwear & Street',
    descVi: 'Áo khoác da lộn, áo gió FitFlex™ và phom dáng layering linh hoạt cho phố thị.',
    descEn: 'Suede jackets, windproof FitFlex™ shells, and versatile city layers.',
    image: '/images/catalog/prod-66-1.jpg',
  },
  {
    brand: 'FITMATE ATELIER',
    tag: 'Thiết kế Nữ tinh tế',
    tagEn: 'Tailored Women',
    descVi: 'Áo kiểu thoáng nhẹ, blazer và quần âu ống suông tôn dáng tự nhiên.',
    descEn: 'Airy blouses, clean tailoring, and wide-leg silhouettes crafted for grace.',
    image: '/images/catalog/prod-100-1.jpg',
  },
  {
    brand: 'FITMATE MOVE',
    tag: 'Giày & Phụ kiện',
    tagEn: 'Footwear & Gear',
    descVi: 'Sneaker đế êm AirFlex™, balo chống thấm và phụ kiện hoàn thiện mọi set đồ.',
    descEn: 'Featherlight AirFlex™ sneakers, weatherproof packs, and everyday gear.',
    image: '/images/catalog/prod-106-1.jpg',
  },
];

export function AboutPage() {
  const { lang, products } = useApp();
  const vi = lang === 'vi';
  const [activeHub, setActiveHub] = useState<'story' | 'culture' | 'service'>('story');
  const timelineRef = useRef<HTMLDivElement | null>(null);

  const skuCount = products.length || 122;

  const scrollToSection = (id: string, key: 'story' | 'culture' | 'service') => {
    setActiveHub(key);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollTimeline = (dir: -1 | 1) => {
    const el = timelineRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 360, behavior: 'smooth' });
  };

  return (
    <div className="bg-white text-[#141722]">
      {/* =================================================================
          ACT 1: FULL-BLEED EDITORIAL BRAND HERO (ZERO CLUTTERED VIDEO PLAYER!)
      ================================================================= */}
      <section className="relative h-[470px] sm:h-[530px] lg:h-[580px] w-full overflow-hidden bg-[#141722]">
        <img
          src="/images/about-real-closing.jpg"
          alt={vi ? 'Không gian nghiên cứu trang phục & giá treo FITMATE' : 'FITMATE minimalist apparel studio'}
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/52 to-black/35 sm:via-black/42 sm:to-black/20" />

        <div className="absolute inset-0 mx-auto flex max-w-[1280px] flex-col items-center justify-center px-6 pb-10 text-center text-white">
          <p className="text-[11.5px] font-extrabold uppercase tracking-[0.28em] text-[#C5D5FF]">
            {vi ? 'CÂU CHUYỆN THƯƠNG HIỆU TRỰC TUYẾN D2C' : 'ONLINE-ONLY D2C FASHION STORY'}
          </p>
          <h1 className="editorial-display mt-3 text-[42px] sm:text-[58px] lg:text-[72px] font-black uppercase tracking-[-0.03em] text-white">
            FITMATE 101
          </h1>
          <p className="mt-3 max-w-[640px] text-[15px] sm:text-[17px] leading-relaxed text-white/90">
            {vi
              ? 'Nền tảng thời trang 100% trực tuyến dành cho người Việt trẻ — nơi mỗi món đồ đều được thiết kế chuẩn phom và tối ưu để phối cùng tủ đồ sẵn có của bạn.'
              : 'A 100% online D2C Vietnamese fashion brand uniting tailored everyday essentials with honest, practical fitting technology.'}
          </p>
          <button
            type="button"
            onClick={() => scrollToSection('fitmate-story', 'story')}
            className="mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-white px-7 text-[13.5px] font-extrabold uppercase tracking-wider text-[#141722] shadow-lg hover:bg-[#2F45C5] hover:text-white transition cursor-pointer"
          >
            <span>{vi ? 'Khám phá hành trình' : 'Explore Our Story'}</span>
            <ArrowDown className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* =================================================================
          ACT 2: OVERLAPPING 3-PILLAR HUB BAR + ORIGIN & MILESTONES (COOLMATE 101)
      ================================================================= */}
      <section className="bg-[#F4F5F7] pb-20 lg:pb-24">
        {/* Overlapping 3-Card Story Hub Switcher */}
        <div className="relative z-20 mx-auto -mt-12 sm:-mt-14 max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            {[
              {
                key: 'story' as const,
                target: 'fitmate-story',
                icon: BookOpen,
                titleVi: 'Câu chuyện khởi nguồn\n& Mô hình Online D2C',
                titleEn: 'Our Origin Story\n& Online D2C Model',
              },
              {
                key: 'culture' as const,
                target: 'fitmate-culture',
                icon: Award,
                titleVi: '5 Chuẩn mực vận hành\n& Hành trình phát triển',
                titleEn: '5 Operating Standards\n& Brand Journey',
              },
              {
                key: 'service' as const,
                target: 'fitmate-service',
                icon: HeartHandshake,
                titleVi: 'Cam kết dịch vụ tận nơi\n& Đổi size 15 ngày',
                titleEn: 'Doorstep Service Promise\n& 15-Day Size Swaps',
              },
            ].map((hub) => {
              const active = activeHub === hub.key;
              return (
                <button
                  key={hub.key}
                  type="button"
                  onClick={() => scrollToSection(hub.target, hub.key)}
                  className={`group flex items-center justify-between gap-4 rounded-3xl bg-white p-5 sm:p-6 text-left shadow-[0_14px_34px_-18px_rgba(20,23,34,0.22)] transition cursor-pointer ${
                    active
                      ? 'border-2 border-[#2F45C5]'
                      : 'border border-[#E5E7EB] hover:border-[#141722]'
                  }`}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition ${
                        active
                          ? 'bg-[#2F45C5] text-white'
                          : 'bg-[#F4F5F7] text-[#141722] group-hover:bg-[#141722] group-hover:text-white'
                      }`}
                    >
                      <hub.icon className="h-5 w-5" />
                    </span>
                    <span className="whitespace-pre-line font-heading text-[15px] font-extrabold leading-snug text-[#141722]">
                      {vi ? hub.titleVi : hub.titleEn}
                    </span>
                  </div>
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
                      active
                        ? 'bg-[#2F45C5] text-white'
                        : 'border border-[#D4D4D8] text-[#141722] group-hover:bg-[#141722] group-hover:text-white'
                    }`}
                  >
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Origin & Online-Only D2C Split */}
        <div id="fitmate-story" className="scroll-mt-24 mx-auto max-w-[1280px] px-4 pt-16 sm:px-6 lg:px-8 lg:pt-20 space-y-20">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            {/* Left 6 cols: 3-Photo Editorial Mosaic (100% real DSLR photography, zero duplicates) */}
            <div className="lg:col-span-6 space-y-3.5">
              <div className="overflow-hidden rounded-3xl bg-[#E8E6E1] aspect-[16/10]">
                <img
                  src="/images/about-real-packing.jpg"
                  alt={vi ? 'Đóng gói đơn hàng Online D2C chuẩn chỉnh tại kho FITMATE' : 'Online D2C parcel packing at FITMATE'}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="grid grid-cols-2 gap-3.5">
                <div className="overflow-hidden rounded-2xl bg-[#E8E6E1] aspect-[4/3]">
                  <img
                    src="/images/about-real-rack.jpg"
                    alt="Hệ giá treo chọn lọc mẫu FITMATE"
                    loading="lazy"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <div className="overflow-hidden rounded-2xl bg-[#E8E6E1] aspect-[4/3]">
                  <img
                    src="/images/about-real-folded.jpg"
                    alt="Chất liệu vải cotton & dệt kim chọn lọc"
                    loading="lazy"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
              </div>
            </div>

            {/* Right 6 cols: Narrative + Contrasting Black Callout Box */}
            <div className="lg:col-span-6 space-y-5">
              <h2 className="editorial-display text-[28px] sm:text-[36px] font-black uppercase text-[#141722]">
                {vi ? 'Khởi nguồn từ một câu hỏi rất thật' : 'Born From One Honest Question'}
              </h2>

              <p className="text-[15.5px] leading-relaxed text-[#4B5563]">
                {vi
                  ? 'Năm 2023, từ khảo sát trên hơn 420 sinh viên và nhân sự trẻ tại TP.HCM, chúng tôi nhận ra 68% từng mua quần áo online rồi cất tủ chỉ vì lệch phom dáng, khó phối với đồ đang có hoặc chất vải không giống mô tả.'
                  : 'In 2023, interviewing 420+ young shoppers in Ho Chi Minh City revealed that 68% had bought clothes online that sat unworn because of unpredictable sizing or mismatched wardrobes.'}
              </p>

              <p className="text-[15.5px] leading-relaxed text-[#4B5563]">
                {vi
                  ? 'FITMATE không chạy theo số lượng mẫu thời trang nhanh. Chúng tôi tập trung hoàn thiện 5 dòng sản phẩm cơ bản & thanh lịch dễ mặc nhất, kết hợp dữ liệu số đo và công nghệ ướm thử minh bạch để mỗi quyết định mua hàng đều chắc chắn.'
                  : 'FITMATE skips fast-fashion clutter. We focus on perfecting 5 versatile everyday lines paired with transparent sizing intelligence so every purchase earns its place in your closet.'}
              </p>

              {/* Contrasting Obsidian Callout Box (Signature Coolmate 101 Highlight) */}
              <div className="rounded-3xl bg-[#141722] p-6 sm:p-7 text-white space-y-2.5">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#93B4FF]">
                  {vi ? 'VÌ SAO FITMATE CHỌN 100% BÁN HÀNG TRỰC TUYẾN?' : 'WHY 100% ONLINE-ONLY D2C?'}
                </p>
                <p className="text-[15px] leading-relaxed text-white/90">
                  {vi
                    ? 'Không mở chuỗi cửa hàng mặt phố đồng nghĩa với việc cắt bỏ toàn bộ chi phí thuê mặt bằng và trung gian phân phối. Chúng tôi dồn 100% nguồn lực đó vào chất lượng vải tốt hơn ở mức giá hợp lý, công nghệ Thử đồ AI miễn phí và dịch vụ shipper đổi size tận nhà trong 15 ngày.'
                    : 'Operating 100% online with zero walk-in retail overhead lets us reinvest directly into better fabrics, free virtual fitting tools, and 15-day nationwide doorstep size swaps.'}
                </p>
              </div>
            </div>
          </div>

          {/* Milestone Highlights Split */}
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-5">
              <h3 className="editorial-display text-[24px] sm:text-[30px] font-black italic uppercase text-[#141722]">
                {vi ? 'Những con số biết nói' : 'Milestones That Matter'}
              </h3>

              <div className="space-y-3">
                {[
                  {
                    icon: Layers,
                    num: `${skuCount}+`,
                    textVi: 'Thiết kế độc quyền thuộc 5 dòng FITMATE chuẩn phom dáng người Việt, sẵn kho Online TP.HCM.',
                    textEn: 'Proprietary designs across 5 exclusive FITMATE lines ready to ship from our HCMC hub.',
                  },
                  {
                    icon: Sparkles,
                    num: '4 AI',
                    textVi: 'Công cụ mua sắm online thiết thực: Phòng Thử Đồ lên ảnh, Trợ lý Xếp Vali, Bình chọn QR & Fit-Twin Reviews.',
                    textEn: 'Practical online shopping tools: AI Try-On, Smart Trip Packer, Live QR Polls & Fit-Twin Reviews.',
                  },
                  {
                    icon: PackageCheck,
                    num: '100%',
                    textVi: 'Đơn hàng đi qua quy trình Pick-Pack kiểm đối chiếu đủ SKU + Size trước khi bàn giao vận chuyển.',
                    textEn: 'Orders verified SKU-by-SKU and size-by-size through our anti-mistake Pick-Pack fulfillment flow.',
                  },
                ].map((m) => (
                  <div
                    key={m.num}
                    className="flex items-center gap-4 rounded-2xl bg-white p-4 sm:p-5 shadow-2xs border border-[#E5E7EB]"
                  >
                    <span className="price-num flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-[#2F45C5] font-heading text-[15px] font-black text-white">
                      {m.num}
                    </span>
                    <p className="text-[14.5px] leading-relaxed text-[#374151]">
                      {vi ? m.textVi : m.textEn}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right 6 cols: Clean 3-Portrait Studio Mosaic (Unique real catalog models) */}
            <div className="lg:col-span-6 grid grid-cols-3 gap-3.5 items-end">
              <div className="overflow-hidden rounded-2xl bg-[#E4E4E7] aspect-[3/4]">
                <img
                  src="/images/catalog/prod-25-1.jpg"
                  alt="FITMATE Essentials Basic"
                  loading="lazy"
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <div className="overflow-hidden rounded-2xl bg-[#E4E4E7] aspect-[3/4.5] shadow-md">
                <img
                  src="/images/catalog/prod-79-1.jpg"
                  alt="FITMATE Smart Pants Tailoring"
                  loading="lazy"
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <div className="overflow-hidden rounded-2xl bg-[#E4E4E7] aspect-[3/4]">
                <img
                  src="/images/catalog/prod-36-1.jpg"
                  alt="FITMATE Atelier Blouse"
                  loading="lazy"
                  className="h-full w-full object-cover object-top"
                />
              </div>
            </div>
          </div>

          {/* Centered Brand Manifesto Statement */}
          <div className="border-t border-[#E2E4EC] pt-14 text-center space-y-4">
            <div className="inline-flex rounded-xl bg-white px-4 py-2 shadow-2xs border border-[#E5E7EB]">
              <FitMateLogo />
            </div>
            <h2 className="editorial-display mx-auto max-w-[920px] text-[24px] sm:text-[34px] lg:text-[40px] font-black italic uppercase tracking-[-0.02em] text-[#141722]">
              {vi
                ? '“MUA ĐÚNG MÓN CÒN THIẾU · PHỐI TỐI ĐA TỦ ĐỒ · ĐẸP THEO CÁCH CỦA BẠN.”'
                : '“BUY ONLY WHAT COMPLETES YOUR CLOSET · DRESS EFFORTLESSLY EVERY DAY.”'}
            </h2>
          </div>
        </div>
      </section>

      {/* =================================================================
          ACT 3: DARK OBSIDIAN CULTURE & 5 ARCH-TOPPED PILLAR CARDS
      ================================================================= */}
      <section id="fitmate-culture" className="scroll-mt-20 bg-[#141722] py-20 lg:py-24 text-white">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 space-y-14">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-[11.5px] font-extrabold uppercase tracking-[0.22em] text-[#93B4FF]">
                {vi ? 'VĂN HÓA SẢN PHẨM & VẬN HÀNH' : 'PRODUCT & OPS CULTURE'}
              </p>
              <h2 className="editorial-display text-[30px] sm:text-[40px] font-black uppercase text-white">
                {vi ? '5 Chuẩn mực giữ trọn niềm tin khi mua đồ Online' : '5 Standards Behind Every Online Order'}
              </h2>
              <p className="text-[15px] leading-relaxed text-white/75">
                {vi
                  ? 'Khi khách hàng không thể chạm trực tiếp vào chiếc áo trước khi đặt, sự chỉn chu trong từng mũi chỉ, sự trung thực của bảng thông số và tốc độ hỗ trợ đổi trả chính là lời hứa lớn nhất của FITMATE.'
                  : 'When shoppers cannot touch the fabric before checkout, stitch precision, honest sizing data, and frictionless exchanges become our highest commitment.'}
              </p>
              <div className="pt-1">
                <Link
                  to="/shop"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-white px-7 text-[13.5px] font-extrabold uppercase tracking-wide text-[#141722] hover:bg-[#2F45C5] hover:text-white transition"
                >
                  <span>{vi ? 'Trải nghiệm sản phẩm FITMATE' : 'Shop FITMATE'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 overflow-hidden rounded-3xl bg-[#1F2433] aspect-[16/10]">
              <img
                src="/images/about-real-culture.jpg"
                alt={vi ? 'Đội ngũ vận hành & phát triển FITMATE làm việc cùng nhau' : 'FITMATE team working together'}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          {/* 5 Arch-Topped ("Tombstone") Pillar Cards (Coolmate 101 signature geometry) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {VALUE_PILLARS.map((p) => (
              <div
                key={p.titleVi}
                className="flex flex-col items-center rounded-t-[110px] rounded-b-2xl bg-white px-5 pb-7 pt-7 text-center text-[#141722] transition hover:-translate-y-1"
              >
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#2F45C5] text-white shadow-md">
                  <p.icon className="h-7 w-7" />
                </span>
                <h3 className="mt-5 font-heading text-[14.5px] font-black uppercase tracking-wide text-[#2F45C5]">
                  {vi ? p.titleVi : p.titleEn}
                </h3>
                <p className="mt-2.5 text-[13px] leading-relaxed text-[#4B5563]">
                  {vi ? p.descVi : p.descEn}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================
          ACT 4: INTERACTIVE HORIZONTAL BRAND JOURNEY TIMELINE
      ================================================================= */}
      <section className="bg-white py-20 lg:py-24 overflow-hidden">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div className="space-y-1.5">
              <h2 className="editorial-display text-[28px] sm:text-[38px] font-black uppercase text-[#141722]">
                {vi ? 'Hành trình phát triển FITMATE' : 'The FITMATE Journey'}
              </h2>
              <p className="text-[14.5px] text-[#596070]">
                {vi
                  ? 'Trượt ngang hoặc bấm mũi tên để xem từng cột mốc từ 2023 đến tầm nhìn 2028.'
                  : 'Scroll horizontally to explore every milestone from 2023 to our 2028 vision.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollTimeline(-1)}
                aria-label="Cuộn hành trình sang trái"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#141722] text-[#141722] hover:bg-[#141722] hover:text-white transition cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollTimeline(1)}
                aria-label="Cuộn hành trình sang phải"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[#141722] text-[#141722] hover:bg-[#141722] hover:text-white transition cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Full-Width Horizontal Scroll Track */}
        <div ref={timelineRef} className="overflow-x-auto pb-6 px-4 sm:px-8 lg:px-14 no-scrollbar">
          <div className="relative flex min-w-max items-center gap-6 py-4">
            {/* Continuous Horizontal Axis Line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-44 top-1/2 h-[2px] -translate-y-1/2 bg-[#141722]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 top-1/2 h-[2px] w-44 -translate-y-1/2 border-t-2 border-dashed border-[#2F45C5]"
            />

            {JOURNEY_NODES.map((node) => {
              const pillBg =
                node.tone === 'lime'
                  ? 'bg-[#E3F988]'
                  : node.tone === 'pink'
                  ? 'bg-[#FFE0E6]'
                  : 'bg-[#E0E7FF]';
              return (
                <div key={node.period} className="relative flex w-[290px] sm:w-[310px] shrink-0 flex-col items-center">
                  {/* Top half */}
                  <div className="flex h-[205px] w-full flex-col justify-end pb-6">
                    {node.position === 'top' && (
                      <div
                        className={`rounded-2xl border-2 border-[#141722] ${pillBg} p-4 shadow-[4px_4px_0px_#141722] space-y-1.5`}
                      >
                        <span className="font-heading text-[11px] font-black uppercase tracking-wider text-[#141722]">
                          {node.period}
                        </span>
                        <h3 className="font-heading text-[15px] font-extrabold leading-snug text-[#141722]">
                          {vi ? node.titleVi : node.titleEn}
                        </h3>
                        <p className="text-[12.5px] leading-relaxed text-[#2D3342]">
                          {vi ? node.descVi : node.descEn}
                        </p>
                      </div>
                    )}
                    {node.position === 'bottom' && node.image && (
                      <div className="mx-auto h-[138px] w-[220px] overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F4F5F7]">
                        <img
                          src={node.image}
                          alt={node.titleVi}
                          loading="lazy"
                          className="h-full w-full object-cover object-top"
                        />
                      </div>
                    )}
                  </div>

                  {/* Center Axis Dot */}
                  <div
                    className={`relative z-10 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#141722] ${
                      node.future ? 'bg-[#2F45C5]' : 'bg-white'
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${node.future ? 'bg-white' : 'bg-[#141722]'}`} />
                  </div>

                  {/* Bottom half */}
                  <div className="flex h-[205px] w-full flex-col justify-start pt-6">
                    {node.position === 'bottom' && (
                      <div
                        className={`rounded-2xl border-2 border-[#141722] ${pillBg} p-4 shadow-[4px_4px_0px_#141722] space-y-1.5`}
                      >
                        <span className="font-heading text-[11px] font-black uppercase tracking-wider text-[#141722]">
                          {node.period}
                        </span>
                        <h3 className="font-heading text-[15px] font-extrabold leading-snug text-[#141722]">
                          {vi ? node.titleVi : node.titleEn}
                        </h3>
                        <p className="text-[12.5px] leading-relaxed text-[#2D3342]">
                          {vi ? node.descVi : node.descEn}
                        </p>
                      </div>
                    )}
                    {node.position === 'top' && node.image && (
                      <div className="mx-auto h-[138px] w-[220px] overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F4F5F7]">
                        <img
                          src={node.image}
                          alt={node.titleVi}
                          loading="lazy"
                          className="h-full w-full object-cover object-top"
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =================================================================
          ACT 5: SIGNATURE COBALT BLUE — 5 FITMATE LINES & D2C FLOW
      ================================================================= */}
      <section className="bg-[#2F45C5] py-20 lg:py-24 text-white">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="mx-auto max-w-2xl text-center space-y-2.5">
            <h2 className="editorial-display text-[28px] sm:text-[40px] font-black uppercase text-white">
              {vi ? '5 Dòng Thiết Kế Độc Quyền FITMATE' : '5 Proprietary FITMATE Lines'}
            </h2>
            <p className="text-[15px] text-white/85">
              {vi
                ? 'Tất cả sản phẩm được tự phát triển theo một chuẩn phom thống nhất, dễ dàng kết hợp chéo giữa mọi bộ sưu tập.'
                : 'Every line follows one unified sizing standard so pieces mix and match effortlessly.'}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {EXCLUSIVE_LINES.map((line) => (
              <Link
                key={line.brand}
                to={`/shop?brand=${encodeURIComponent(line.brand)}`}
                className="group flex flex-col justify-between overflow-hidden rounded-3xl bg-white p-3.5 text-[#141722] shadow-lg transition hover:-translate-y-1"
              >
                <div className="space-y-3">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-[#F4F4F2]">
                    <img
                      src={line.image}
                      alt={line.brand}
                      loading="lazy"
                      className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="px-1 space-y-1">
                    <span className="inline-block rounded-full bg-[#E3F988] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#141722]">
                      {vi ? line.tag : line.tagEn}
                    </span>
                    <h3 className="font-heading text-[15px] font-black text-[#141722]">{line.brand}</h3>
                    <p className="text-[12.5px] leading-relaxed text-[#596070]">
                      {vi ? line.descVi : line.descEn}
                    </p>
                  </div>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 px-1 text-[12.5px] font-extrabold text-[#2F45C5] group-hover:underline">
                  <span>{vi ? 'Xem bộ sưu tập' : 'Explore line'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>

          {/* 4-Step Transparent Online D2C Flow */}
          <div className="rounded-3xl bg-white/12 p-6 sm:p-8 backdrop-blur-xs border border-white/15">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { step: '01', title: vi ? 'Nghiên cứu phom & vải' : 'Fit & Fabric R&D', sub: vi ? 'Chọn chất liệu phù hợp khí hậu Việt Nam' : 'Climate-tuned fabrics & patterns' },
                { step: '02', title: vi ? 'Sản xuất trực tiếp' : 'Direct Production', sub: vi ? 'Không qua đại lý hay mặt bằng bán lẻ' : 'Zero middlemen or retail markup' },
                { step: '03', title: vi ? 'Kiểm hàng Pick-Pack' : 'Anti-Mistake Pick-Pack', sub: vi ? 'Đối chiếu đủ 100% SKU & Size tại Kho TP.HCM' : '100% SKU & size verified before sealing' },
                { step: '04', title: vi ? 'Giao & Đổi tận nhà' : 'Doorstep Delivery & Swaps', sub: vi ? 'Hỏa tốc 2H TP.HCM · Đổi size miễn phí 15 ngày' : '2H HCMC express · 15-day doorstep swaps' },
              ].map((st) => (
                <div key={st.step} className="space-y-1">
                  <span className="price-num font-heading text-[26px] font-black text-[#E3F988]">{st.step}</span>
                  <h4 className="font-heading text-[15.5px] font-extrabold text-white">{st.title}</h4>
                  <p className="text-[13px] text-white/80">{st.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          ACT 6: ONLINE SERVICE PROMISES + CLOSING SPLIT BANNER
      ================================================================= */}
      <section id="fitmate-service" className="scroll-mt-20 bg-[#F4F5F7] py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 space-y-14">
          <div className="mx-auto max-w-2xl text-center space-y-2">
            <h2 className="editorial-display text-[28px] sm:text-[38px] font-black uppercase text-[#141722]">
              {vi ? 'Cam kết dịch vụ 100% Online' : 'Our 100% Online Service Promise'}
            </h2>
            <p className="text-[15px] text-[#596070]">
              {vi
                ? 'Trải nghiệm mua sắm trực tuyến an tâm từ lúc chọn size đến tận 15 ngày sau khi nhận hàng.'
                : 'Worry-free online shopping from sizing to 15 days after delivery.'}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Truck,
                titleVi: 'Giao Hỏa tốc 2H TP.HCM',
                titleEn: '2H HCMC Express',
                descVi: 'Đặt trực tuyến, nhận ngay trong 2 giờ nội thành TP.HCM và 2–4 ngày toàn quốc. Freeship đơn từ 399K.',
                descEn: '2-hour delivery across HCMC and 2–4 days nationwide. Free shipping over 399K.',
              },
              {
                icon: RefreshCw,
                titleVi: 'Shipper đổi size tận nhà',
                titleEn: '15-Day Doorstep Exchange',
                descVi: 'Mặc chưa vừa ý? Đăng ký đổi trong 60 giây — shipper đến tận nhà nhận đồ cũ và giao size mới miễn phí.',
                descEn: 'Request a swap in 60 seconds — our courier handles pickup and replacement at your door.',
              },
              {
                icon: PackageCheck,
                titleVi: 'Kiểm hàng trước khi trả COD',
                titleEn: 'Inspect Before Paying',
                descVi: 'Thoải mái mở hộp kiểm tra đúng màu, đúng size và chất vải trước khi thanh toán cho shipper.',
                descEn: 'Open your parcel to verify color, size, and quality before paying on delivery.',
              },
              {
                icon: ShieldCheck,
                titleVi: 'Bảo mật & Tư vấn minh bạch',
                titleEn: 'Honest Guidance',
                descVi: 'Tư vấn size theo số đo thực tế, cảnh báo mẫu form gọn và bộ lọc đánh giá Fit-Twin từ khách đã mua.',
                descEn: 'Data-backed size advice, form advisories, and Fit-Twin verified buyer reviews.',
              },
            ].map((s) => (
              <div key={s.titleVi} className="rounded-3xl border border-[#E5E7EB] bg-white p-6 space-y-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEF3FF] text-[#2F45C5]">
                  <s.icon className="h-5 w-5" />
                </span>
                <h3 className="font-heading text-[16px] font-extrabold text-[#141722]">
                  {vi ? s.titleVi : s.titleEn}
                </h3>
                <p className="text-[13.5px] leading-relaxed text-[#596070]">
                  {vi ? s.descVi : s.descEn}
                </p>
              </div>
            ))}
          </div>

          {/* Closing Flagship Split Banner (Black Left + Edge-to-Edge Studio Photo Right) */}
          <div className="overflow-hidden rounded-3xl bg-[#141722] grid grid-cols-1 lg:grid-cols-2">
            <div className="flex flex-col justify-center p-8 sm:p-12 lg:p-14 text-white space-y-5">
              <h2 className="editorial-display text-[30px] sm:text-[40px] font-black uppercase leading-[1.06] text-white">
                {vi
                  ? 'SẴN SÀNG MẶC ĐẸP\nTHÔNG MINH HƠN\nCÙNG FITMATE?'
                  : 'READY TO DRESS\nSMARTER EVERY DAY\nWITH FITMATE?'}
              </h2>
              <p className="max-w-[440px] text-[15px] leading-relaxed text-white/75">
                {vi
                  ? 'Khám phá trọn bộ 5 dòng thiết kế FITMATE hoặc mở Phòng Thử Đồ trực tuyến để xem trước độ hợp dáng ngay hôm nay.'
                  : 'Explore all 5 FITMATE lines or launch our Virtual Fitting Studio right from your browser.'}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  to="/shop"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-white px-7 text-[13.5px] font-extrabold uppercase tracking-wide text-[#141722] hover:bg-[#E3F988] transition"
                >
                  <span>{vi ? 'Khám phá Bộ sưu tập' : 'Shop Collection'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/fitting-room?mode=ai-photo"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/30 px-6 text-[13.5px] font-bold text-white hover:bg-white/10 transition"
                >
                  <Wand2 className="h-4 w-4 text-[#E3F988]" />
                  <span>{vi ? 'Thử đồ trực tuyến' : 'Virtual Try-On'}</span>
                </Link>
              </div>
            </div>

            <div className="relative min-h-[280px] lg:min-h-[400px] bg-[#1E2430]">
              <img
                src="/images/about-real-hero.jpg"
                alt={vi ? 'Đội ngũ tư vấn và phát triển trải nghiệm FITMATE' : 'FITMATE customer & product team'}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          {/* Clean Back-to-Top Trigger */}
          <div className="text-center pt-2">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D4D4D8] bg-white px-5 py-2.5 text-[13px] font-bold text-[#141722] hover:border-[#141722] transition cursor-pointer"
            >
              <ArrowUp className="h-4 w-4" />
              <span>{vi ? 'Về đầu trang' : 'Back to top'}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

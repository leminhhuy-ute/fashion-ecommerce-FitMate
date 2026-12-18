import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  ShieldCheck,
  RefreshCw,
  Wand2,
  MapPin,
  CheckCircle2,
  ArrowRight,
  Users,
  ShoppingBag,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  Award,
  Layers,
  HeartHandshake,
  Leaf,
  Clock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

interface ChapterItem {
  timeSec: number;
  timeLabel: string;
  titleVi: string;
  titleEn: string;
}

const VIDEO_CHAPTERS: ChapterItem[] = [
  { timeSec: 0, timeLabel: '00:00', titleVi: 'Khởi nguồn FitMate', titleEn: 'Our Origin' },
  { timeSec: 5, timeLabel: '00:05', titleVi: 'Chuẩn Outfit Value', titleEn: 'Outfit Value' },
  { timeSec: 10.5, timeLabel: '00:11', titleVi: '5 Dòng Thiết Kế FITMATE', titleEn: '5 FITMATE Lines' },
  { timeSec: 16, timeLabel: '00:16', titleVi: 'Kho vận Online D2C', titleEn: 'Online Fulfillment Hub' },
  { timeSec: 21.5, timeLabel: '00:22', titleVi: 'Phòng thử đồ AI', titleEn: 'AI Fitting Room' },
  { timeSec: 27, timeLabel: '00:27', titleVi: 'Cam kết 15 ngày', titleEn: '15-Day Promise' },
];

const HISTORY_TIMELINE = [
  {
    period: 'Quý 3 / 2023',
    periodEn: 'Q3 / 2023',
    titleVi: 'Khởi nguồn từ giảng đường & nỗi trăn trở mua đồ Online',
    titleEn: 'Born on Campus from Real Online Shopping Frustrations',
    descVi:
      'Khảo sát nội bộ trên hơn 420 sinh viên và nhân sự trẻ tại TP.HCM cho thấy 68% từng mua quần áo online nhưng cất tủ vì lệch phom dáng, khó phối với đồ đang có hoặc chất vải khác xa ảnh quảng cáo. Ý tưởng về FitMate — một cửa hàng thời trang chỉ bán đồ thật dễ phối kèm công cụ ướm thử minh bạch — chính thức bắt đầu.',
    descEn:
      'Surveying 420+ university students and young professionals in HCMC revealed 68% had bought clothes online that sat unworn due to poor fit or mismatching colors. FitMate was conceived to unite curated everyday fashion with transparent outfit planning.',
    highlightVi: 'Khảo sát 420+ người trẻ · Định hình triết lý “Mua đúng món còn thiếu”',
    highlightEn: '420+ user interviews · “Buy only what completes your closet”',
    image: '/images/lookbook-campus.jpg',
  },
  {
    period: 'Quý 1 / 2024',
    periodEn: 'Q1 / 2024',
    titleVi: 'Ra mắt thuật toán Đo Giá Trị Phối Đồ (Outfit Value) & Tủ Đồ Số',
    titleEn: 'Launching the Outfit Value Engine & Digital Closet',
    descVi:
      'Thay vì chạy theo thời trang nhanh khiến khách mua cả bộ đắt đỏ, FitMate xây dựng công thức tính số bộ trang phục hợp lệ mới khi ghép 1 sản phẩm ở shop với những món khách đã sở hữu sẵn trong Tủ đồ cá nhân, đồng thời chuẩn hóa bảng thông số kích cỡ riêng cho từng mã SKU.',
    descEn:
      'Instead of pushing fast-fashion bundles, FitMate engineered deterministic Outfit Value scoring—counting valid new outfits unlocked with items already in your closet—paired with per-SKU Vietnamese size charts.',
    highlightVi: 'Tăng gấp 2,4 lần tần suất mặc lại trang phục cơ bản',
    highlightEn: '2.4x higher repeat wear rate across core wardrobe pieces',
    image: '/images/lookbook-office.jpg',
  },
  {
    period: 'Quý 4 / 2024',
    periodEn: 'Q4 / 2024',
    titleVi: 'Hoàn thiện 5 dòng thiết kế độc quyền mang dấu ấn FITMATE',
    titleEn: 'Launching 5 Exclusive Proprietary FITMATE Lines',
    descVi:
      'FitMate trực tiếp nghiên cứu phom dáng người Việt và sản xuất theo mô hình D2C không qua trung gian, quy hoạch trọn vẹn 120+ thiết kế vào 5 dòng sản phẩm riêng biệt: FITMATE ESSENTIALS, FITMATE SMART, FITMATE URBAN, FITMATE ATELIER và FITMATE MOVE.',
    descEn:
      'Designed specifically for Vietnamese proportions under a direct-to-consumer model, FitMate organized 120+ proprietary pieces into 5 signature lines: FITMATE ESSENTIALS, SMART, URBAN, ATELIER, and MOVE.',
    highlightVi: '122+ thiết kế độc quyền · 1 chuẩn phom dáng FITMATE thống nhất',
    highlightEn: '122+ exclusive designs · 1 unified FITMATE fit standard',
    image: '/images/catalog/prod-01-1.jpg',
  },
  {
    period: 'Quý 2 / 2025',
    periodEn: 'Q2 / 2025',
    titleVi: 'Vận hành Trung tâm Kho vận Online 100% D2C tại TP.HCM',
    titleEn: 'Launching 100% Online D2C Fulfillment Hub in HCMC',
    descVi:
      'FitMate lựa chọn mô hình thương mại điện tử thuần trực tuyến (không mở tiệm bán lẻ) để cắt bỏ hoàn toàn chi phí mặt bằng trung gian, đầu tư 100% vào chất liệu vải, đóng gói hộp cứng cao cấp, giao hỏa tốc 2 giờ nội thành TP.HCM và thu hồi đổi size tận nhà trên toàn quốc.',
    descEn:
      'FitMate chose a 100% online-only direct-to-consumer model—eliminating physical retail overhead to invest directly in fabric quality, 2-hour HCMC express shipping, and nationwide doorstep size swaps.',
    highlightVi: '100% Bán hàng Online · Giao nhanh toàn quốc & Đổi trả tận nhà 15 ngày',
    highlightEn: '100% Online-Only D2C · Nationwide express & 15-day doorstep swaps',
    image: '/images/store-hcm.jpg',
  },
  {
    period: 'Quý 4 / 2025',
    periodEn: 'Q4 / 2025',
    titleVi: 'Cộng đồng FitClub & Hệ thống Video Review người mặc thật',
    titleEn: 'FitClub Membership & Real Creator Video Reviews',
    descVi:
      'Tích hợp trình phát video review tự chiếu ngay trên trang sản phẩm từ các reviewer thật để khách thấy rõ độ rủ vải khi di chuyển, đồng thời ra mắt chương trình thành viên FitClub tặng ngay ưu đãi 50.000đ và tích điểm thưởng minh bạch trên mỗi đơn giao thành công.',
    descEn:
      'Added Shopee-style autoplaying creator review videos directly onto product galleries alongside FitClub rewards with instant 50K welcome vouchers.',
    highlightVi: '18+ video người mặc thật · Hơn 25.000 thành viên FitClub đăng ký',
    highlightEn: 'Autoplaying real fabric-in-motion videos · FitClub loyalty perks',
    image: '/images/store-hcm-q10.jpg',
  },
  {
    period: '2026 — Hiện tại',
    periodEn: '2026 — Present',
    titleVi: 'Ra mắt Phòng Thử Đồ Trực Tuyến & Trợ Lý Cá Nhân Hóa',
    titleEn: 'Virtual Fitting Studio & Personalized Shopping Concierge',
    descVi:
      'Mở rộng trải nghiệm mua sắm trực tuyến với Phòng thử đồ trực quan cho phép ướm cùng lúc Áo, Áo khoác và Quần ngay trên ảnh cá nhân hoặc qua Camera trực tiếp — giúp khách hàng tự tin chọn đúng phom dáng và màu sắc ngay từ lần đặt đầu tiên.',
    descEn:
      'Expanding digital retail with our Virtual Fitting Studio and live Camera Mirror—helping shoppers preview colorways and silhouettes before ordering.',
    highlightVi: 'Ướm thử trực quan cả Áo + Quần · Đổi trả tận nơi 15 ngày',
    highlightEn: 'Full Upper + Lower preview · 15-day doorstep exchange',
    image: '/images/hero-freshblue.jpg',
  },
];

const FITMATE_EXCLUSIVE_LINES = [
  'FITMATE ESSENTIALS',
  'FITMATE SMART',
  'FITMATE URBAN',
  'FITMATE ATELIER',
  'FITMATE MOVE',
];

export function AboutPage() {
  const { lang, products } = useApp();
  const vi = lang === 'vi';
  const lineCount = new Set(products.map((p) => p.brand).filter(Boolean)).size || 5;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    const next = !isMuted;
    v.muted = next;
    setIsMuted(next);
  };

  const jumpToChapter = (idx: number, sec: number) => {
    const v = videoRef.current;
    setActiveChapterIdx(idx);
    if (!v) return;
    v.currentTime = sec;
    v.play().then(() => setIsPlaying(true)).catch(() => {});
  };

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    const t = v.currentTime;
    for (let i = VIDEO_CHAPTERS.length - 1; i >= 0; i--) {
      if (t >= VIDEO_CHAPTERS[i].timeSec) {
        if (activeChapterIdx !== i) setActiveChapterIdx(i);
        break;
      }
    }
  };

  const openFullscreen = () => {
    const v = videoRef.current;
    if (v?.requestFullscreen) v.requestFullscreen().catch(() => {});
  };

  return (
    <div className="bg-[#FAFAFC] pb-10">
      {/* =================================================================
          1. HERO + BRAND FILM SHOWCASE (VIDEO MÔ PHỎNG GIỚI THIỆU FITMATE)
      ================================================================= */}
      <section className="mx-auto max-w-[1440px] px-4 pt-6 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-[#DCE5FF] bg-gradient-to-br from-[#EEF3FF] via-white to-[#FFF4F0] shadow-xs">
          <div className="grid grid-cols-1 items-center gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:p-12">
            {/* Left Story Intro */}
            <div className="lg:col-span-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-full bg-[#4658CF] px-3.5 py-1 text-[11.5px] font-extrabold uppercase tracking-wider text-white">
                  {vi ? 'CÂU CHUYỆN THƯƠNG HIỆU' : 'OUR BRAND STORY'}
                </span>
                <span className="rounded-full border border-[#C5D5FF] bg-white px-3 py-1 text-[11.5px] font-bold text-[#4658CF]">
                  {vi ? 'Khởi nguồn 2023 · Việt Nam' : 'Est. 2023 · Vietnam'}
                </span>
              </div>

              <h1 className="font-heading text-[28px] leading-[36px] font-extrabold text-[#222637] sm:text-[36px] sm:leading-[44px]">
                {vi
                  ? 'Hành trình xây dựng trải nghiệm mặc đẹp thông minh cho người Việt trẻ'
                  : 'Building a Smarter, More Honest Everyday Wardrobe for Young Vietnam'}
              </h1>

              <p className="text-[15px] leading-relaxed text-[#5A6075]">
                {vi
                  ? 'FitMate ra đời từ một niềm tin giản dị: mua quần áo online không nên là trò may rủi. Chúng tôi tự thiết kế trọn bộ 5 dòng sản phẩm độc quyền FITMATE chuẩn phom dáng người Việt, kết hợp công nghệ đo giá trị phối đồ và Phòng thử đồ trực tuyến để bạn luôn chọn đúng món mình thực sự mặc đẹp.'
                  : 'FitMate was founded on a simple belief: buying clothes online should never be a gamble. We craft 5 exclusive FITMATE clothing lines tailored for Vietnamese proportions, paired with Outfit Value guidance and Virtual Try-On.'}
              </p>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link to="/shop" className="btn-primary inline-flex items-center gap-2 rounded-full px-6 text-[14px]">
                  <ShoppingBag className="h-4 w-4" />
                  <span>{vi ? 'Khám phá Bộ sưu tập' : 'Explore Collection'}</span>
                </Link>
                <Link to="/fitting-room?mode=ai-photo" className="btn-secondary inline-flex items-center gap-2 rounded-full px-5 text-[14px]">
                  <Wand2 className="h-4 w-4" />
                  <span>{vi ? 'Mở Phòng thử đồ' : 'Open Fitting Studio'}</span>
                </Link>
              </div>
            </div>

            {/* Right: HD Brand Introduction Video Player + Interactive Chapters */}
            <div className="lg:col-span-7 space-y-3">
              <div className="relative overflow-hidden rounded-2xl border-2 border-[#C5D5FF] bg-[#141724] shadow-xl">
                <video
                  ref={videoRef}
                  src="/videos/fitmate-intro.mp4"
                  poster="/videos/fitmate-intro-poster.jpg"
                  autoPlay
                  muted={isMuted}
                  loop
                  playsInline
                  onClick={togglePlay}
                  onTimeUpdate={handleTimeUpdate}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  className="aspect-video w-full object-cover cursor-pointer"
                />

                {/* Top Badge */}
                <div className="pointer-events-none absolute left-3.5 top-3.5 flex items-center gap-2 rounded-full bg-black/65 px-3 py-1 text-[11.5px] font-bold text-white backdrop-blur-xs">
                  <span className="h-2 w-2 rounded-full bg-[#FF6B57] animate-pulse" />
                  <span>{vi ? 'Phim giới thiệu FitMate (HD · 0:32)' : 'FitMate Brand Film (HD · 0:32)'}</span>
                </div>

                {/* Bottom Controls Overlay */}
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-4 pb-3 pt-8 text-white">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label={isPlaying ? 'Tạm dừng video giới thiệu' : 'Phát video giới thiệu'}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 hover:bg-white/30 transition cursor-pointer"
                    >
                      {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-white ml-0.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={toggleMute}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/20 px-3 text-[12px] font-semibold hover:bg-white/30 transition cursor-pointer"
                    >
                      {isMuted ? (
                        <>
                          <VolumeX className="h-4 w-4 text-[#FFAA94]" />
                          <span>{vi ? 'Bật nhạc nền' : 'Unmute'}</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-4 w-4 text-[#C5D5FF]" />
                          <span>{vi ? 'Đang bật tiếng' : 'Sound On'}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={openFullscreen}
                    aria-label="Xem toàn màn hình"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/20 px-3 text-[12px] font-semibold hover:bg-white/30 transition cursor-pointer"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{vi ? 'Toàn màn hình' : 'Fullscreen'}</span>
                  </button>
                </div>
              </div>

              {/* Interactive Chapter Jump Strip */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                {VIDEO_CHAPTERS.map((ch, idx) => {
                  const active = activeChapterIdx === idx;
                  return (
                    <button
                      key={ch.timeLabel}
                      type="button"
                      onClick={() => jumpToChapter(idx, ch.timeSec)}
                      className={`shrink-0 rounded-xl border px-3 py-1.5 text-left text-[12px] transition cursor-pointer ${
                        active
                          ? 'border-[#4658CF] bg-[#4658CF] font-bold text-white shadow-2xs'
                          : 'border-[#DCE5FF] bg-white font-medium text-[#222637] hover:border-[#4658CF]'
                      }`}
                    >
                      <span className={`price-num mr-1.5 text-[11px] ${active ? 'text-[#DCE5FF]' : 'text-[#4658CF] font-bold'}`}>
                        {ch.timeLabel}
                      </span>
                      <span>{vi ? ch.titleVi : ch.titleEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          2. 6 KEY BRAND METRICS
      ================================================================= */}
      <section className="mx-auto max-w-[1440px] px-4 pt-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { num: '2023', label: vi ? 'Năm thành lập thương hiệu' : 'Year Founded' },
            { num: `${products.length || 122}+`, label: vi ? 'Thiết kế độc quyền' : 'Exclusive Styles' },
            { num: `${lineCount} Dòng`, label: vi ? 'Hệ sinh thái FITMATE' : 'FITMATE Product Lines' },
            { num: '100% Online', label: vi ? 'Mô hình TMĐT D2C thuần trực tuyến' : 'Pure Online D2C Model' },
            { num: '98,4%', label: vi ? 'Khách hài lòng kích cỡ' : 'Size Satisfaction' },
            { num: '15 ngày', label: vi ? 'Đổi size tận nơi miễn phí' : 'Free Doorstep Exchange' },
          ].map((m) => (
            <div key={m.label} className="rounded-2xl border border-[#E4E7F1] bg-white p-4 sm:p-5 text-center">
              <p className="price-num font-heading text-[24px] sm:text-[26px] font-extrabold text-[#4658CF]">{m.num}</p>
              <p className="mt-1 text-[12.5px] font-medium text-[#5A6075]">{m.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* =================================================================
          3. VÌ SAO CHÚNG TÔI XÂY DỰNG FITMATE? (FOUNDING PHILOSOPHY)
      ================================================================= */}
      <section className="mx-auto max-w-[1440px] px-4 pt-14 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#E4E7F1] bg-white p-6 sm:p-10">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#4658CF]">
                {vi ? 'TRIẾT LÝ THƯƠNG HIỆU & SỨ MỆNH' : 'PHILOSOPHY & MISSION'}
              </span>
              <h2 className="font-heading text-[24px] sm:text-[30px] font-extrabold text-[#222637] leading-snug">
                {vi
                  ? 'Từ lời giải cho “tủ đồ chật nhưng không có gì để mặc” đến chuẩn mực thương mại điện tử tử tế'
                  : 'Solving the “full closet, nothing to wear” paradox with honest fashion technology'}
              </h2>
              <p className="text-[15px] leading-relaxed text-[#5A6075]">
                {vi
                  ? 'Trong nhiều năm, các sàn thương mại điện tử thời trang thường khuyến khích người mua sắm theo cảm tính bằng ảnh chỉnh sửa quá đà hoặc buộc mua nguyên set. Hệ quả là hàng triệu món đồ mới chỉ mặc một lần rồi bỏ góc tủ, vừa lãng phí ngân sách cá nhân vừa tạo gánh nặng môi trường.'
                  : 'Traditional fashion e-commerce pushes impulse purchases through over-edited photos and forced bundles—leaving millions of garments worn once and forgotten.'}
              </p>
              <p className="text-[15px] leading-relaxed text-[#5A6075]">
                {vi
                  ? 'Tại FitMate, mỗi tính năng công nghệ đều phục vụ giá trị thật của người mặc: kiểm tra món đồ mới ghép được bao nhiêu bộ với quần áo bạn đã có, xem video người thật mặc quay cận chất vải, ướm trực tiếp lên ảnh chân dung bằng AI phân tách vải và chỉ trả tiền cho đúng món bạn còn thiếu.'
                  : 'At FitMate, every feature serves real-world wearability: measure how many new outfits an item unlocks with your existing closet, watch real creator try-on videos, test fit on your own photo, and buy only the piece you actually need.'}
              </p>

              <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
                {[
                  {
                    icon: HeartHandshake,
                    title: vi ? 'Cam kết chính hãng' : '100% Authentic',
                    sub: vi ? 'Kiểm định kỹ đường may, định lượng vải & phom dáng' : 'Inspected fabrics & craftsmanship',
                  },
                  {
                    icon: Layers,
                    title: vi ? 'Tối ưu ngân sách' : 'Budget-Conscious',
                    sub: vi ? 'Mua 1 món mới mở khóa 5–12 bộ đồ' : '1 piece unlocks 5–12 wearable looks',
                  },
                  {
                    icon: Leaf,
                    title: vi ? 'Tủ đồ bền vững' : ' Mindful Wardrobe',
                    sub: vi ? 'Mặc nhiều lần hơn, giảm lãng phí' : 'Higher repeat wear, less waste',
                  },
                ].map((p) => (
                  <div key={p.title} className="rounded-2xl bg-[#F7F9FF] border border-[#DCE5FF] p-3.5">
                    <p.icon className="h-5 w-5 text-[#4658CF]" />
                    <p className="mt-2 font-heading text-[14px] font-bold text-[#222637]">{p.title}</p>
                    <p className="mt-0.5 text-[12px] text-[#5A6075]">{p.sub}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 grid grid-cols-2 gap-3">
              <img
                src="/images/store-hcm.jpg"
                alt="Không gian Đồ Nam FitMate Quận 1 Sài Gòn"
                className="aspect-[4/5] w-full rounded-2xl object-cover border border-[#E4E7F1]"
              />
              <img
                src="/images/store-hcm-q10.jpg"
                alt="Không gian Đồ Nữ & Phòng thử đồ FitMate Quận 1 Sài Gòn"
                className="aspect-[4/5] w-full rounded-2xl object-cover border border-[#E4E7F1] mt-6"
              />
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          4. LỊCH SỬ HÌNH THÀNH & CỘT MỐC PHÁT TRIỂN CHI TIẾT (2023 → 2026)
      ================================================================= */}
      <section className="mx-auto max-w-[1440px] px-4 pt-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF3FF] px-3 py-1 text-[12px] font-bold text-[#4658CF]">
            <Clock className="h-3.5 w-3.5" />
            {vi ? 'CHẶNG ĐƯỜNG PHÁT TRIỂN (2023 – 2026)' : 'MILESTONES & HISTORY (2023 – 2026)'}
          </span>
          <h2 className="mt-2 font-heading text-[24px] sm:text-[32px] font-extrabold text-[#222637]">
            {vi ? 'Lịch sử hình thành & các cột mốc đáng nhớ của FitMate' : 'The FitMate Journey & Key Milestones'}
          </h2>
          <p className="mt-1.5 text-[15px] text-[#5A6075]">
            {vi
              ? 'Từng bước hoàn thiện từ dự án nghiên cứu hành vi mặc đẹp của sinh viên đến hệ sinh thái bán lẻ thời trang tích hợp AI.'
              : 'How FitMate evolved from a campus wardrobe study into an integrated O2O smart fashion retailer.'}
          </p>
        </div>

        <div className="relative mt-8 space-y-6 before:hidden lg:before:block lg:before:absolute lg:before:left-[210px] lg:before:top-4 lg:before:bottom-4 lg:before:w-0.5 lg:before:bg-[#C5D5FF]">
          {HISTORY_TIMELINE.map((step, idx) => (
            <div
              key={step.period}
              className="relative grid grid-cols-1 gap-5 rounded-3xl border border-[#E4E7F1] bg-white p-5 sm:p-7 lg:grid-cols-12 items-center shadow-2xs hover:border-[#C5D5FF] transition"
            >
              {/* Milestone Date Column */}
              <div className="lg:col-span-2 flex items-center gap-3 lg:flex-col lg:items-start">
                <span className="inline-flex rounded-xl bg-[#4658CF] px-3.5 py-1.5 font-heading text-[13px] font-extrabold text-white">
                  {vi ? step.period : step.periodEn}
                </span>
                <span className="text-[12px] font-bold text-[#8A90A6]">
                  {vi ? `Cột mốc #0${idx + 1}` : `Stage #0${idx + 1}`}
                </span>
              </div>

              {/* Milestone Narrative */}
              <div className="lg:col-span-7 space-y-2.5 lg:pl-6">
                <h3 className="font-heading text-[18px] sm:text-[20px] font-extrabold text-[#222637]">
                  {vi ? step.titleVi : step.titleEn}
                </h3>
                <p className="text-[14.5px] leading-relaxed text-[#5A6075]">
                  {vi ? step.descVi : step.descEn}
                </p>
                <div className="inline-flex items-center gap-2 rounded-xl bg-[#FFF4F0] border border-[#FFD8CC] px-3.5 py-1.5 text-[12.5px] font-bold text-[#222637]">
                  <Award className="h-4 w-4 text-[#4658CF] shrink-0" />
                  <span>{vi ? step.highlightVi : step.highlightEn}</span>
                </div>
              </div>

              {/* Milestone Photo */}
              <div className="lg:col-span-3">
                <img
                  src={step.image}
                  alt={vi ? step.titleVi : step.titleEn}
                  loading="lazy"
                  className="h-44 w-full rounded-2xl object-cover border border-[#E4E7F1]"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* =================================================================
          5. QUY TRÌNH TUYỂN CHỌN 5 BƯỚC & LIÊN MINH 12 THƯƠNG HIỆU VIỆT
      ================================================================= */}
      <section className="mx-auto max-w-[1440px] px-4 pt-14 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#DCE5FF] bg-gradient-to-br from-white via-[#F7F9FF] to-[#EEF3FF] p-6 sm:p-10 space-y-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#4658CF]">
                {vi ? 'TIÊU CHUẨN CHẤT LƯỢNG FITMATE' : 'FITMATE CURATION STANDARDS'}
              </span>
              <h2 className="mt-1 font-heading text-[24px] sm:text-[28px] font-extrabold text-[#222637]">
                {vi ? 'Quy trình 5 bước kiểm định trước khi lên kệ' : '5-Step Quality Inspection Before Listing'}
              </h2>
            </div>
            <Link to="/shop" className="text-[14px] font-bold text-[#4658CF] hover:underline inline-flex items-center gap-1">
              <span>{vi ? 'Xem toàn bộ sản phẩm' : 'Browse full catalog'}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                step: '01',
                title: vi ? 'Kiểm định chất vải' : 'Fabric & GSM Check',
                desc: vi ? 'Đánh giá độ thoáng khí, định lượng GSM, độ co rút và bền màu sau 10 lần giặt.' : 'Testing breathability, GSM weight, shrinkage, and wash durability.',
              },
              {
                step: '02',
                title: vi ? 'Chuẩn hóa bảng size' : 'VN Size Calibration',
                desc: vi ? 'Đo thực tế vòng ngực, vai, eo, chiều dài theo vóc dáng chuẩn nam nữ Việt Nam.' : 'Measured chest, shoulder, waist & length tailored to Vietnamese physiques.',
              },
              {
                step: '03',
                title: vi ? 'Hình ảnh & Video thực tế' : 'Studio & Motion Lookbooks',
                desc: vi ? 'Chụp đa góc rõ bề mặt chất liệu kèm video lên dáng khi di chuyển.' : 'Multi-angle studio shots paired with creator motion lookbooks.',
              },
              {
                step: '04',
                title: vi ? 'Số hóa Phòng thử đồ' : 'Digital Fitting Ready',
                desc: vi ? 'Xử lý phom trang phục chuẩn tỷ lệ để khách hàng ướm thử trực tuyến dễ dàng.' : 'Prepared for instant online and camera virtual fitting.',
              },
              {
                step: '05',
                title: vi ? 'Bảo chứng 15 ngày' : '15-Day Fit Guarantee',
                desc: vi ? 'Đồng bộ tồn kho thời gian thực & hỗ trợ đổi size tận nhà nhanh chóng.' : 'Real-time SKU stock sync & free 15-day doorstep size exchange.',
              },
            ].map((st) => (
              <div key={st.step} className="rounded-2xl border border-[#DCE5FF] bg-white p-5 space-y-2">
                <span className="price-num inline-block rounded-lg bg-[#EEF3FF] px-2.5 py-1 text-[12px] font-extrabold text-[#4658CF]">
                  {vi ? `Bước ${st.step}` : `Step ${st.step}`}
                </span>
                <h3 className="font-heading text-[15.5px] font-bold text-[#222637]">{st.title}</h3>
                <p className="text-[13px] leading-relaxed text-[#5A6075]">{st.desc}</p>
              </div>
            ))}
          </div>

          {/* Clickable 5 Exclusive FITMATE Lines Strip */}
          <div className="border-t border-[#DCE5FF] pt-6">
            <p className="text-[13px] font-bold uppercase tracking-wider text-[#5A6075] mb-3">
              {vi ? '5 Dòng sản phẩm độc quyền thương hiệu FITMATE (chạm để khám phá):' : '5 Exclusive FITMATE Lines (click to shop):'}
            </p>
            <div className="flex flex-wrap gap-2">
              {FITMATE_EXCLUSIVE_LINES.map((line) => (
                <Link
                  key={line}
                  to={`/shop?brand=${encodeURIComponent(line)}`}
                  className="rounded-full border border-[#C5D5FF] bg-white px-4 py-2 text-[13px] font-bold text-[#222637] hover:border-[#141722] hover:bg-[#141722] hover:text-white transition"
                >
                  {line}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          6. 4 CORE TECH PILLARS
      ================================================================= */}
      <section className="mx-auto max-w-[1440px] px-4 pt-14 sm:px-6 lg:px-8">
        <h2 className="font-heading text-[24px] font-extrabold text-[#222637] sm:text-[28px]">
          {vi ? 'Công nghệ phục vụ trải nghiệm mặc thật' : 'Technology Built for Real Everyday Wear'}
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Wand2,
              title: vi ? 'Phòng Thử Đồ & Gương Camera' : 'Virtual Fitting & Camera Mirror',
              desc: vi
                ? 'Xem trước sự kết hợp giữa Áo, Áo khoác và Quần ngay trên ảnh cá nhân hoặc qua Camera trực tiếp trước khi đặt hàng.'
                : 'Preview upper and lower garment combinations directly on your photo or live camera.',
            },
            {
              icon: Sparkles,
              title: vi ? 'Gợi Ý Phối Đồ Cùng Tủ Đồ' : 'Wardrobe-Aware Styling',
              desc: vi
                ? 'Tính toán số bộ trang phục mới có thể kết hợp với những món bạn đã sở hữu để tối ưu chi phí mua sắm.'
                : 'Calculates new outfit combinations with pieces you already own for smarter shopping.',
            },
            {
              icon: Users,
              title: vi ? 'Video Lên Dáng Thực Tế' : 'Motion Video Lookbooks',
              desc: vi
                ? 'Tự động phát video lên dáng ngay tại trang chi tiết sản phẩm giúp bạn quan sát rõ độ rủ và chất vải.'
                : 'Autoplaying video lookbooks on product pages let you inspect fabric movement effortlessly.',
            },
            {
              icon: ShieldCheck,
              title: vi ? 'Minh bạch & Quyền riêng tư' : 'Privacy-First & Guest Friendly',
              desc: vi
                ? 'Không ép đăng nhập khi thanh toán, camera xử lý cục bộ trên thiết bị và khách hàng toàn quyền xóa ảnh tủ đồ bất cứ lúc nào.'
                : 'Guest checkout always open, local on-device camera pose tracking, and one-click personal closet deletion.',
            },
          ].map((card) => (
            <div key={card.title} className="rounded-2xl border border-[#E4E7F1] bg-white p-6 space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3FF] text-[#4658CF]">
                <card.icon className="h-6 w-6" />
              </div>
              <h3 className="font-heading text-[16.5px] font-bold text-[#222637]">{card.title}</h3>
              <p className="text-[13.5px] leading-relaxed text-[#5A6075]">{card.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* =================================================================
          7. CHÍNH SÁCH GIAO HÀNG, ĐỔI TRẢ 15 NGÀY & BẢO MẬT (#policy)
      ================================================================= */}
      <section id="policy" className="mx-auto max-w-[1440px] px-4 pt-14 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#C5D5FF] bg-white p-6 sm:p-10">
          <div className="flex items-center gap-2 text-[#4658CF] font-bold text-[13px] uppercase tracking-wider">
            <RefreshCw className="h-4 w-4" />
            <span>{vi ? 'CAM KẾT DỊCH VỤ FITMATE' : 'FITMATE SERVICE COMMITMENTS'}</span>
          </div>
          <h2 className="mt-2 font-heading text-[22px] sm:text-[26px] font-extrabold text-[#222637]">
            {vi ? 'Chính sách Giao hàng, Đổi trả 15 ngày & Quyền lợi FitClub' : 'Shipping, 15-Day Exchange & FitClub Policy'}
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3 text-[14px] text-[#5A6075]">
            {[
              vi
                ? 'Miễn phí vận chuyển toàn quốc từ Kho vận Online TP.HCM cho đơn hàng từ 399.000đ (có giao hỏa tốc 2 giờ nội thành TP.HCM). Khách được mở kiểm tra đúng mẫu, đúng size trước khi thanh toán COD.'
                : 'Free nationwide shipping from our HCMC Online Fulfillment Hub on orders from 399,000 VND. Inspect your items upon delivery before paying COD.',
              vi
                ? 'Hỗ trợ đổi size / đổi màu tận nhà trên toàn quốc trong vòng 15 ngày (nguyên tem mác) — shipper đến thu hồi và giao mẫu mới tận cửa. Miễn phí 100% hai chiều nếu lỗi nhà sản xuất.'
                : 'Nationwide 15-day doorstep size/color exchange—our courier picks up and delivers the new size right to your door.',
              vi
                ? 'Thành viên FitClub nhận ngay Voucher FITCLUB50K (-50.000đ), ưu đãi thăng hạng thành viên và tích điểm thưởng hoàn tiền trên mọi đơn hàng giao hoàn tất.'
                : 'FitClub members receive FITCLUB50K (-50,000 VND), tier perks, and cashback loyalty points on delivered orders.',
            ].map((text, idx) => (
              <div key={idx} className="flex items-start gap-2.5 rounded-2xl bg-[#F7F9FF] border border-[#DCE5FF] p-4">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#4658CF] mt-0.5" />
                <p className="leading-relaxed text-[#222637]">{text}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E7F1] pt-5">
            <Link to="/trip-packer" className="inline-flex items-center gap-1.5 font-heading text-[14px] font-bold text-[#4658CF] hover:underline">
              <MapPin className="h-4 w-4" />
              <span>{vi ? 'Trải nghiệm Trợ lý Xếp Vali Du Lịch & Phòng Thử Đồ Online' : 'Try Smart Trip Packer & Online Fitting'}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/shop" className="btn-primary rounded-full px-6 text-[13.5px]">
              {vi ? 'Bắt đầu mua sắm →' : 'Start Shopping →'}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

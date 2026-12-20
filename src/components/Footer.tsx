import { collections } from '../../server/services/catalogPages.mjs';
import { formatVnd as money } from '../lib/api';
import { Link } from 'react-router-dom';
import { PhoneCall, Mail, MapPin, ArrowRight, ShieldCheck, RefreshCw, Truck } from 'lucide-react';
import { FitMateLogo } from './FitMateLogo';
import { useApp } from '../context/AppContext';

export function Footer() {
  const { lang, user, notify, meta } = useApp();
  const vi = lang === 'vi';

  return (
    <footer className="mt-20 bg-[#101A17] text-white pb-20 md:pb-0">
      {/* Top Service Highlights Bar */}
      <div className="border-b border-white/10">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-4 px-4 py-6 sm:grid-cols-3 sm:px-6 lg:px-8">
          {[
            {
              icon: Truck,
              title: vi ? 'Giao tiêu chuẩn' : 'Standard shipping',
              sub: meta?.checkoutPolicy
                ? (vi ? 'Miễn phí từ ' : 'Free from ') + money(meta.checkoutPolicy.freeShippingThreshold)
                : (vi ? 'Xem phí khi thanh toán' : 'Fees shown at checkout'),
            },
            {
              icon: RefreshCw,
              title: vi ? '60 giây đăng ký đổi trả tận nơi' : 'Hassle-free 15-day doorstep exchange',
              sub: vi ? 'Đổi màu & đổi size miễn phí trong vòng 15 ngày' : 'Free color & size swaps within 15 days',
            },
            {
              icon: ShieldCheck,
              title: vi ? 'Thiết kế độc quyền FITMATE' : '100% Exclusive FITMATE',
              sub: vi ? 'Sản xuất D2C chuẩn phom người Việt · Không qua trung gian' : 'Direct-to-consumer FitMate original designs',
            },
          ].map((item) => (
            <div key={item.title} className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#C5D5FF]">
                <item.icon className="h-5 w-5" />
              </div>
              <div>
                <p className="font-heading text-[14px] font-bold text-white">{item.title}</p>
                <p className="text-[12.5px] text-white/65">{item.sub}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Footer Content (Coolmate-inspired layout) */}
      <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left Column: FITMATE LẮNG NGHE BẠN + Hotline */}
          <div className="lg:col-span-4 space-y-5">
            <div>
              <h3 className="font-heading text-[19px] font-extrabold tracking-tight text-white">
                {vi ? 'FITMATE LẮNG NGHE BẠN!' : 'WE LISTEN TO EVERY FEEDBACK'}
              </h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-white/70">
                {vi
                  ? 'Chúng tôi luôn trân trọng và tiếp thu mọi ý kiến đóng góp từ khách hàng để nâng cấp chất lượng sản phẩm và dịch vụ mỗi ngày.'
                  : 'We value every customer suggestion to continually refine our fit, fabrics, and shopping experience.'}
              </p>
              <button
                type="button"
                onClick={() =>
                  notify(
                    vi
                      ? 'Cảm ơn bạn! Bạn có thể gửi góp ý qua Hotline 1900.2727.37 hoặc cửa sổ Tư vấn góc phải màn hình.'
                      : 'Thank you! Reach our team anytime via 1900.2727.37 or Live Stylist Chat.'
                  )
                }
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#2F45C5] px-5 py-2.5 text-[13px] font-bold text-white hover:bg-[#3D55DE] transition cursor-pointer"
              >
                <span>{vi ? 'Đóng góp ý kiến' : 'Send Feedback'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 border-t border-white/10 pt-5 text-[13.5px]">
              <div className="flex items-center gap-3">
                <PhoneCall className="h-4 w-4 text-[#FFAA94] shrink-0" />
                <div>
                  <span className="text-white/60 text-[12px] block">Hotline CSKH (8:30 – 22:00)</span>
                  <strong className="font-heading text-[15px] text-white">1900.2727.37 — 028.7300.2727</strong>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-[#C5D5FF] shrink-0" />
                <div>
                  <span className="text-white/60 text-[12px] block">Email hỗ trợ đơn hàng &amp; đối tác</span>
                  <strong className="text-white">cskh@fitmate.vn</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Middle Columns: Links */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8">
            <div>
              <h4 className="font-heading text-[12.5px] font-extrabold uppercase tracking-wider text-white">
                {vi ? 'MUA SẮM' : 'SHOP'}
              </h4>
              <ul className="mt-4 space-y-2.5 text-[13.5px] text-white/70">
                {Object.entries(collections).map(([url, collection]) => (
                  <li key={url}><Link to={url} className="hover:text-white">{vi ? collection.title : collection.titleEn}</Link></li>
                ))}
                <li><Link to="/shop?sort=bestseller" className="hover:text-white transition">{vi ? 'Sản phẩm bán chạy' : 'Best Sellers'}</Link></li>
                <li><Link to="/shop?gender=nam" className="hover:text-white transition">{vi ? 'Thời trang Nam' : 'Menswear'}</Link></li>
                <li><Link to="/shop?gender=nu" className="hover:text-white transition">{vi ? 'Thời trang Nữ' : 'Womenswear'}</Link></li>
                <li><Link to="/shop?category=footwear" className="hover:text-white transition">{vi ? 'Giày Sneaker & Phụ kiện' : 'Footwear & Gear'}</Link></li>
                <li><Link to="/shop?promo=true" className="text-[#FFAA94] font-semibold hover:underline">{vi ? 'Ưu đãi đặc biệt' : 'Special Offers'}</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="font-heading text-[12.5px] font-extrabold uppercase tracking-wider text-white">
                {vi ? 'FITMATE STUDIO (6 IN 1)' : 'FITMATE STUDIO'}
              </h4>
              <ul className="mt-4 space-y-2.5 text-[13.5px] text-white/70">
                <li><Link to="/stylist" className="hover:text-white transition">{vi ? 'Phối đồ AI theo dịp & ngân sách' : 'AI Outfit Stylist'}</Link></li>
                <li><Link to="/fitting-room?mode=ai-photo" className="hover:text-white transition">{vi ? 'Phòng thử đồ trực tuyến' : 'Virtual Fitting Room'}</Link></li>
                <li><Link to="/closet" className="hover:text-white transition">{vi ? 'Tủ đồ cá nhân & Capsule' : 'Digital Closet & Capsule'}</Link></li>
                <li><Link to="/trip-packer" className="hover:text-white transition">{vi ? 'Xếp Vali Du Lịch theo thời tiết' : 'Smart Trip Packer'}</Link></li>
                <li><Link to="/poll" className="hover:text-white transition">{vi ? 'Bình chọn phối đồ qua QR' : 'Live QR Outfit Poll'}</Link></li>
                <li><Link to="/look-finder" className="hover:text-white transition">{vi ? 'Tìm trang phục qua ảnh' : 'Shop by Photo'}</Link></li>
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <h4 className="font-heading text-[12.5px] font-extrabold uppercase tracking-wider text-white">
                {vi ? 'HỖ TRỢ & VỀ FITMATE' : 'SUPPORT & ABOUT'}
              </h4>
              <ul className="mt-4 space-y-2.5 text-[13.5px] text-white/70">
                <li><Link to="/orders" className="hover:text-white transition">{vi ? 'Tra cứu đơn & Đổi size 15 ngày' : 'Track Orders & 15-Day Swap'}</Link></li>
                <li><Link to="/stores" className="hover:text-white transition">{vi ? 'Chính sách giao nhận toàn quốc' : 'Nationwide Shipping Policy'}</Link></li>
                <li><Link to="/about" className="hover:text-white transition">{vi ? 'Câu chuyện FITMATE 101' : 'FITMATE 101 Story'}</Link></li>
                <li className="pt-1 text-[12.5px] leading-relaxed text-white/65">
                  <MapPin className="inline h-3.5 w-3.5 mr-1 text-[#C5D5FF]" />
                  {vi
                    ? 'Mô hình 100% TMĐT Trực Tuyến · Trung tâm Kho vận Online TP. Hồ Chí Minh'
                    : '100% Online-Only D2C · HCMC Fulfillment Hub'}
                </li>
                <li className="text-[12px] leading-relaxed text-white/50">
                  {vi
                    ? 'Chỉ bán online (không mở bán tại tiệm) · Giao nhanh toàn quốc & đổi trả tận nhà 15 ngày'
                    : 'Online-only store · Nationwide express shipping & 15-day doorstep exchange'}
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Legal & Payment Badges */}
        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-[12.5px] text-white/55 md:flex-row md:items-center">
          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-lg bg-white px-2.5 py-1">
              <FitMateLogo />
            </div>
            <div>
              <p className="font-semibold text-white/85">© 2026 CÔNG TY TNHH THỜI TRANG FITMATE VIỆT NAM · Mùa Lễ Hội Giáng Sinh</p>
              <p>Mã số doanh nghiệp: 0318294012 · Kho vận Online TP. Hồ Chí Minh (100% Bán hàng trực tuyến)</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {['COD', ...(meta?.checkoutPolicy?.sandboxPayments ? ['VNPAY Sandbox', 'MoMo Sandbox'] : [])].map((pm) => (
              <span
                key={pm}
                className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white/85"
              >
                {pm}
              </span>
            ))}
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="ml-2 rounded-md bg-[#2F45C5] px-3 py-1 text-[11.5px] font-bold text-white hover:bg-[#3D55DE]"
              >
                Seller Center
              </Link>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}

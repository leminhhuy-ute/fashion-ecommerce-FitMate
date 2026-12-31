import { Link } from 'react-router-dom';
import { Banknote, RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import { collections } from '../../server/services/catalogPages.mjs';
import { useApp } from '../context/AppContext';
import { formatVnd as money } from '../lib/api';
import { BOOTH } from './home/homeArt';

const HOTLINES = ['1900.2727.37', '028.7300.2727'];

const PAYMENT_LOGOS = {
  vietqr: { name: 'VietQR', src: '/images/payments/vietqr.svg', width: 114, height: 32, className: 'h-[18px]' },
  vnpay: { name: 'VNPAY', src: '/images/payments/vnpay.svg', width: 138, height: 42, className: 'h-[22px]' },
  momo: { name: 'MoMo', src: '/images/payments/momo.svg', width: 40, height: 40, className: 'h-8' },
};

/** The last wall of the shop: the same pale blue, shelf edge and yellow labels as the product shelves. */
export function Footer() {
  const { lang, user, notify, meta } = useApp();
  const vi = lang === 'vi';

  const columns: { title: string; links: { to: string; label: string }[]; note?: string }[] = [
    {
      title: vi ? 'Mua sắm' : 'Shop',
      links: [
        ...Object.entries(collections).map(([to, collection]) => ({ to, label: vi ? collection.title : collection.titleEn })),
        { to: '/shop?sort=bestseller', label: vi ? 'Sản phẩm bán chạy' : 'Best sellers' },
        { to: '/shop?gender=nam', label: vi ? 'Thời trang nam' : 'Menswear' },
        { to: '/shop?gender=nu', label: vi ? 'Thời trang nữ' : 'Womenswear' },
        { to: '/shop?category=footwear', label: vi ? 'Giày sneaker và phụ kiện' : 'Footwear and gear' },
        { to: '/shop?promo=true', label: vi ? 'Ưu đãi đặc biệt' : 'Special offers' },
      ],
    },
    {
      title: 'FitMate Studio',
      links: [
        { to: '/stylist', label: vi ? 'Phối đồ AI theo dịp và ngân sách' : 'AI outfit stylist' },
        { to: '/fitting-room?mode=ai-photo', label: vi ? 'Phòng thử đồ trực tuyến' : 'Virtual fitting room' },
      ],
    },
    {
      title: vi ? 'Hỗ trợ và về FitMate' : 'Support and about',
      links: [
        { to: '/orders', label: vi ? 'Tra cứu đơn và đổi size 15 ngày' : 'Track orders and 15-day swap' },
        { to: '/stores', label: vi ? 'Giao nhận toàn quốc' : 'Nationwide shipping' },
        { to: '/returns', label: vi ? 'Chính sách đổi trả' : 'Returns policy' },
        { to: '/privacy', label: vi ? 'Chính sách bảo mật' : 'Privacy policy' },
        { to: '/terms', label: vi ? 'Điều khoản sử dụng' : 'Terms of use' },
        { to: '/about', label: vi ? 'Câu chuyện FitMate 101' : 'FitMate 101 story' },
        { to: '/affiliate', label: vi ? 'Tiếp thị liên kết' : 'Affiliate program' },
      ],
      note: vi
        ? 'Chỉ bán online, không mở bán tại tiệm. Kho vận ở TP. Hồ Chí Minh, giao nhanh toàn quốc và đổi trả tận nhà trong 15 ngày.'
        : 'Online only, no walk-in store. Shipped nationwide from Ho Chi Minh City, with 15-day doorstep exchange.',
    },
  ];

  const policy = meta?.checkoutPolicy;
  const freeFrom = policy && money(policy.freeShippingThreshold);
  const shipping = !policy
    ? vi ? 'Xem phí khi thanh toán' : 'Fees shown at checkout'
    : policy.freeInnerCityHcm
      ? vi ? `Miễn phí nội thành TP.HCM, nơi khác đơn từ ${freeFrom}` : `Free in inner HCMC, or from ${freeFrom} elsewhere`
      : vi ? `Miễn phí từ ${freeFrom}` : `Free from ${freeFrom}`;

  const paymentLogos = [
    ...(policy?.bankTransfer ? [PAYMENT_LOGOS.vietqr] : []),
    ...(policy?.sandboxPayments ? [PAYMENT_LOGOS.vnpay, PAYMENT_LOGOS.momo] : []),
  ];

  const promises = [
    { icon: Truck, title: vi ? 'Giao tiêu chuẩn' : 'Standard shipping', sub: shipping },
    {
      icon: RefreshCw,
      title: vi ? '60 giây đăng ký đổi trả tận nơi' : 'Hassle-free doorstep exchange',
      sub: vi ? 'Đổi màu và đổi size miễn phí trong 15 ngày' : 'Free color and size swaps within 15 days',
    },
    {
      icon: ShieldCheck,
      title: vi ? 'Bảng số đo theo từng mẫu' : 'Measurements for every item',
      sub: vi ? 'Xem số đo áo quần trước khi chọn size' : 'Check garment measurements before picking a size',
    },
  ];

  return (
    <footer className="mt-20 overflow-hidden bg-[#E9EEFB] text-[15px] leading-relaxed text-[#141722] lg:text-[clamp(14px,0.72vw,18px)]">
      <div className="grid gap-x-[3vw] gap-y-10 px-5 pt-11 lg:grid-cols-12 lg:px-[3vw] lg:pt-[2.6vw]">
        <div className="lg:col-span-5">
          <h2 className="font-heading text-[27px] font-extrabold leading-tight tracking-tight lg:text-[clamp(28px,1.9vw,46px)]">
            {vi ? 'FitMate lắng nghe bạn' : 'We listen to every feedback'}
          </h2>
          <p className="mt-2 max-w-[56ch] text-[#4A5163]">
            {vi
              ? 'Chúng tôi luôn trân trọng và tiếp thu mọi ý kiến đóng góp từ khách hàng để nâng cấp chất lượng sản phẩm và dịch vụ mỗi ngày.'
              : 'We value every customer suggestion to continually refine our fit, fabrics, and shopping experience.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            {HOTLINES.map((phone) => (
              <strong key={phone} className="bg-[#FFD95C] px-2.5 py-3 text-[clamp(14px,4vw,17px)] leading-none lg:px-3 lg:text-[clamp(17px,1.05vw,26px)]" style={BOOTH}>
                {phone}
              </strong>
            ))}
            <button
              type="button"
              onClick={() =>
                notify(
                  vi
                    ? 'Cảm ơn bạn! Bạn có thể gửi góp ý qua Hotline 1900.2727.37 hoặc cửa sổ Tư vấn góc phải màn hình.'
                    : 'Thank you! Reach our team anytime via 1900.2727.37 or Live Stylist Chat.'
                )
              }
              data-snow
              className="min-h-[46px] cursor-pointer rounded-full bg-[#141722] px-6 font-bold text-white transition-colors hover:bg-[#2F45C5]"
            >
              {vi ? 'Đóng góp ý kiến' : 'Send feedback'}
            </button>
          </div>
          <p className="mt-4 text-[#4A5163]">{vi ? 'Hotline CSKH từ 8:30 đến 22:00' : 'Customer care, 8:30 to 22:00'}</p>
          <p className="text-[#4A5163]">
            {vi ? 'Email hỗ trợ đơn hàng và đối tác: ' : 'Email for orders and partners: '}
            <strong className="text-[#141722]">cskh@fitmate.vn</strong>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:col-span-7 lg:pr-12">
          {columns.map((column) => (
            <div key={column.title} className="max-sm:last:col-span-2">
              <h3 className="font-heading text-[17px] font-extrabold lg:text-[clamp(16px,0.9vw,23px)]">{column.title}</h3>
              <ul className="mt-2 text-[#4A5163]">
                {column.links.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to} className="block py-2 leading-snug transition-colors hover:text-[#2F45C5] hover:underline lg:py-[0.35em]">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
              {column.note && <p className="mt-2 max-w-[44ch] text-[0.92em] text-[#565E70]">{column.note}</p>}
            </div>
          ))}
        </div>
      </div>

      {/* The name stands on the shelf edge like the products do. */}
      <div className="mt-9 flex flex-col-reverse gap-x-[3vw] gap-y-8 px-5 lg:mt-[1.2vw] lg:grid lg:grid-cols-12 lg:items-end lg:px-[3vw]">
        <p aria-hidden="true" className="-mb-[0.058em] -ml-[0.036em] shrink-0 select-none text-[18.6vw] leading-none lg:col-span-5 lg:text-[7.2vw]" style={BOOTH}>
          FitMate
        </p>
        <ul className="grid gap-x-6 gap-y-5 sm:grid-cols-3 lg:col-span-7 lg:pb-[1.7vw] lg:pr-12">
          {promises.map((promise) => (
            <li key={promise.title} className="flex gap-3">
              <promise.icon className="mt-0.5 h-[1.6em] w-[1.6em] shrink-0" strokeWidth={1.8} aria-hidden="true" />
              <div className="leading-snug">
                <p className="font-bold">{promise.title}</p>
                <p className="mt-0.5 text-balance text-[#4A5163]">{promise.sub}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative border-t-[5px] border-[#3A415B] bg-[#141722] text-[13px] leading-snug text-white/75 lg:text-[clamp(13px,0.66vw,17px)]">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 pb-20 pt-4 md:pb-4 lg:px-[3vw]">
          <ul aria-label={vi ? 'Phương thức thanh toán' : 'Payment methods'} className="flex flex-wrap items-center gap-2">
            {/* COD is not a brand, so it gets a banknote in place of a logo. */}
            <li
              title={vi ? 'Thanh toán khi nhận hàng' : 'Cash on delivery'}
              className="flex h-8 items-center gap-1.5 rounded-md bg-white px-2.5 text-[13px] font-extrabold leading-none text-[#141722]"
            >
              <Banknote className="h-5 w-5 text-[#15803D]" strokeWidth={2} aria-hidden="true" />
              COD
            </li>
            {paymentLogos.map((logo) => (
              <li key={logo.name} className={`flex h-8 items-center overflow-hidden rounded-md ${logo === PAYMENT_LOGOS.momo ? '' : 'bg-white px-2.5'}`}>
                <img src={logo.src} alt={logo.name} title={logo.name} width={logo.width} height={logo.height} className={`${logo.className} w-auto`} />
              </li>
            ))}
          </ul>
          <p>
            <span className="font-semibold text-white">{vi ? '© 2026 FitMate · Đồ án môn học' : '© 2026 FitMate · Course project'}</span>
            <span className="block">
              {vi
                ? 'Website làm để học tập, không bán hàng thật. Tên shop, hotline và email cskh@fitmate.vn chỉ để minh họa.'
                : 'Built for study, nothing here is really sold. The shop name, hotlines and cskh@fitmate.vn are made up.'}
            </span>
          </p>
          {user?.role === 'admin' && (
            <Link to="/admin" className="rounded-full bg-white px-4 py-2 font-bold text-[#141722] transition-colors hover:bg-[#FFD95C]">
              Trang quản trị
            </Link>
          )}
        </div>
      </div>
    </footer>
  );
}

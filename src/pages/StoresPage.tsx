import React from 'react';
import { Link } from 'react-router-dom';
import { Truck, RefreshCw, ShieldCheck, Phone, Clock, PackageCheck, ArrowRight, Luggage, QrCode } from 'lucide-react';
import { useApp } from '../context/AppContext';

/**
 * Online-Only Fulfillment & Nationwide Shipping Information Page
 * (Repurposes legacy /stores route so bookmarked links never 404 while reinforcing 100% Online E-Commerce D2C)
 */
export function StoresPage() {
  const { lang } = useApp();
  const vi = lang === 'vi';

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10 space-y-10">
      <div className="border-b border-[#E5E7EB] pb-6 space-y-2">
        <h1 className="editorial-display text-[30px] sm:text-[40px] font-extrabold text-[#141722]">
          {vi ? 'Trung Tâm Kho Vận & Giao Nhận Toàn Quốc' : 'Online Fulfillment & Nationwide Shipping'}
        </h1>
        <p className="max-w-3xl text-[15px] text-[#5C6274]">
          {vi
            ? 'FitMate hoạt động 100% theo mô hình Thương mại điện tử D2C trực tuyến (không mở tiệm bán lẻ ngoài phố) — toàn bộ ngân sách mặt bằng được dồn vào chất lượng vải, phòng thử đồ ảo và giao đổi tận nhà miễn phí.'
            : 'FitMate operates 100% online D2C with zero walk-in retail overhead—investing directly in fabrics, virtual fitting tools, and doorstep delivery.'}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {[
          {
            icon: Truck,
            title: vi ? 'Giao hỏa tốc 2H TP.HCM & Toàn quốc' : '2H HCMC Express & Nationwide',
            desc: vi
              ? 'Đơn đặt trên fitmate.vn được đóng gói và xuất thẳng từ Trung tâm Kho vận Online TP.HCM. Miễn phí giao toàn quốc từ 399.000đ.'
              : 'Packed directly at our HCMC Online Fulfillment Hub. Free nationwide shipping on orders from 399K VND.',
          },
          {
            icon: RefreshCw,
            title: vi ? 'Đổi size / đổi màu tận nhà 15 ngày' : '15-Day Doorstep Exchange',
            desc: vi
              ? 'Không cần ra tiệm — chỉ cần đăng ký đổi size trên mục Tra cứu đơn, shipper sẽ đến thu hồi và giao đúng size mới tận cửa.'
              : 'Request a size swap online—our courier picks up the old size and delivers the new one right to your door.',
          },
          {
            icon: ShieldCheck,
            title: vi ? 'Đồng kiểm trước khi thanh toán COD' : 'Inspect Before Paying COD',
            desc: vi
              ? 'Mở gói kiểm tra đúng màu sắc, chất vải và kích cỡ rồi mới thanh toán. Hỗ trợ thêm VNPay & MoMo Sandbox minh bạch.'
              : 'Check quality, color, and sizing on arrival before paying COD, or check out seamlessly online.',
          },
        ].map((item) => (
          <div key={item.title} className="rounded-2xl border border-[#E6E8EF] bg-white p-6 space-y-3">
            <item.icon className="h-6 w-6 text-[#141722]" />
            <h2 className="font-heading text-[17px] font-bold text-[#141722]">{item.title}</h2>
            <p className="text-[14px] leading-relaxed text-[#5C6274]">{item.desc}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-[#E6E8EF] bg-[#FAFAFA] p-6 sm:p-8 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-[13px] font-bold text-[#2F45C5]">
            <PackageCheck className="h-4 w-4" />
            <span>{vi ? 'HỖ TRỢ ĐƠN HÀNG TRỰC TUYẾN' : 'ONLINE ORDER SUPPORT'}</span>
          </div>
          <p className="font-heading text-[20px] font-extrabold text-[#141722]">
            {vi ? 'Hotline CSKH: 1900.2727.37 · Email: cskh@fitmate.vn' : 'Hotline: 1900.2727.37 · cskh@fitmate.vn'}
          </p>
          <p className="inline-flex items-center gap-4 text-[13.5px] text-[#5C6274]">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-[#141722]" />
              08:30 – 22:00 (T2 – CN)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-4 w-4 text-[#141722]" />
              028.7300.2727
            </span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link to="/trip-packer" className="btn-secondary inline-flex items-center gap-2 px-5 text-[13.5px]">
            <Luggage className="h-4 w-4" />
            <span>{vi ? 'Xếp Vali Du Lịch' : 'Smart Trip Packer'}</span>
          </Link>
          <Link to="/poll" className="btn-secondary inline-flex items-center gap-2 px-5 text-[13.5px]">
            <QrCode className="h-4 w-4" />
            <span>{vi ? 'Bình chọn QR' : 'Live QR Poll'}</span>
          </Link>
          <Link to="/shop" className="btn-primary inline-flex items-center gap-2 px-5 text-[13.5px]">
            <span>{vi ? 'Mua sắm Online' : 'Shop Online'}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}

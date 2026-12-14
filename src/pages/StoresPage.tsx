import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Clock,
  Phone,
  Navigation,
  CheckCircle2,
  Calendar,
  Truck,
  RefreshCw,
  ShoppingBag,
  ArrowRight,
  Shirt,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const SAIGON_STORE = {
  name: 'FitMate Store Sài Gòn — Quận 1',
  badge: 'Cửa hàng chính thức duy nhất · Sài Gòn',
  address: '124 Nguyễn Trãi, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh',
  hours: '09:00 – 22:00 (Thứ 2 – Chủ Nhật, mở cửa xuyên lễ)',
  phone: '028 7300 2727',
  hotline: '1900 2727 37',
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=124+Nguyen+Trai+Phuong+Ben+Thanh+Quan+1+TP+HCM',
  images: [
    {
      src: '/images/store-hcm.jpg',
      captionVi: 'Khu trưng bày Thời trang Nam, Áo khoác & Phụ kiện',
      captionEn: 'Menswear, Outerwear & Accessories Zone',
    },
    {
      src: '/images/store-hcm-q10.jpg',
      captionVi: 'Khu trưng bày Thời trang Nữ & Phòng thử đồ riêng tư',
      captionEn: 'Womenswear & Private Fitting Rooms',
    },
  ],
};

export function StoresPage() {
  const { lang, user, notify } = useApp();
  const vi = lang === 'vi';

  const [bookingOpen, setBookingOpen] = useState(false);
  const [visitorName, setVisitorName] = useState(user?.name || '');
  const [visitorPhone, setVisitorPhone] = useState(user?.phone || '');
  const [visitSlot, setVisitSlot] = useState('Chiều nay (14:00 – 18:00)');
  const [bookingNote, setBookingNote] = useState('');

  const handleBookVisit = (e: React.FormEvent) => {
    e.preventDefault();
    if (visitorPhone.trim().length < 9) {
      notify(vi ? 'Vui lòng nhập số điện thoại hợp lệ để cửa hàng liên hệ xác nhận.' : 'Please enter a valid phone number.', 'warning');
      return;
    }
    setBookingOpen(false);
    setBookingNote('');
    notify(
      vi
        ? `Đã đặt lịch hẹn thử đồ tại FitMate 124 Nguyễn Trãi, Quận 1 (${visitSlot}). Nhân viên cửa hàng sẽ giữ sẵn mẫu cho bạn!`
        : `Fitting visit booked at FitMate District 1 (${visitSlot})!`
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 space-y-10">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-6 md:flex-row md:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#F8F9FB] px-3 py-1 text-[11.5px] font-extrabold uppercase tracking-wider text-[#141722]">
            <MapPin className="h-3.5 w-3.5 text-[#2F45C5]" />
            {vi ? 'CỬA HÀNG CHÍNH THỨC DUY NHẤT' : 'OUR FLAGSHIP BOUTIQUE'}
          </span>
          <h1 className="mt-2 font-heading text-[28px] leading-[36px] font-extrabold text-[#141722] lg:text-[36px] lg:leading-[44px]">
            {vi ? 'Cửa Hàng FitMate Sài Gòn — Quận 1' : 'FitMate Saigon Boutique — District 1'}
          </h1>
          <p className="mt-1.5 max-w-3xl text-[15px] text-[#596070]">
            {vi
              ? 'FitMate vận hành duy nhất một không gian cửa hàng tại trung tâm Quận 1, TP. Hồ Chí Minh để tập trung tối đa chất lượng dịch vụ thử đồ trực tiếp — đồng thời giao hàng nhanh toàn quốc từ kho trung tâm Sài Gòn.'
              : 'FitMate operates a single flagship boutique in District 1, Ho Chi Minh City—delivering dedicated in-person styling alongside fast nationwide shipping.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-2 self-start rounded-full bg-emerald-50 border border-emerald-200 px-4 py-2 text-[12.5px] font-bold text-emerald-800">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span>{vi ? 'Đang mở cửa · 09:00 – 22:00 mỗi ngày' : 'Open Daily · 09:00 – 22:00'}</span>
        </div>
      </div>

      {/* Main Boutique Showcase */}
      <div className="overflow-hidden rounded-3xl border border-[#E5E7EB] bg-white shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: 2 Real Interior Angles of Our Single Saigon Store */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 sm:p-6 bg-[#F8F9FB]">
            {SAIGON_STORE.images.map((img) => (
              <div key={img.src} className="relative overflow-hidden rounded-2xl bg-[#141722] aspect-[4/5] sm:aspect-auto sm:min-h-[360px]">
                <img
                  src={img.src}
                  alt={vi ? img.captionVi : img.captionEn}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-4">
                  <p className="text-[12.5px] font-semibold text-white">
                    {vi ? img.captionVi : img.captionEn}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Right: Store Details & Actions */}
          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#EEF3FF] px-3 py-1 text-[11.5px] font-bold text-[#2F45C5]">
                {SAIGON_STORE.badge}
              </span>

              <h2 className="font-heading text-[24px] sm:text-[26px] font-extrabold text-[#141722]">
                {SAIGON_STORE.name}
              </h2>

              <div className="space-y-3 rounded-2xl border border-[#EAECF0] bg-[#FAFAFB] p-4 text-[14px] text-[#141722]">
                <p className="flex items-start gap-2.5">
                  <MapPin className="h-4 w-4 shrink-0 text-[#2F45C5] mt-1" />
                  <span>
                    <strong>{vi ? 'Địa chỉ:' : 'Address:'}</strong> {SAIGON_STORE.address}
                  </span>
                </p>
                <p className="flex items-center gap-2.5 text-[#596070]">
                  <Clock className="h-4 w-4 shrink-0 text-[#2F45C5]" />
                  <span>
                    <strong className="text-[#141722]">{vi ? 'Giờ mở cửa:' : 'Hours:'}</strong> {SAIGON_STORE.hours}
                  </span>
                </p>
                <p className="flex items-center gap-2.5 text-[#596070]">
                  <Phone className="h-4 w-4 shrink-0 text-[#2F45C5]" />
                  <span>
                    <strong className="text-[#141722]">Điện thoại quầy:</strong> {SAIGON_STORE.phone} ·{' '}
                    <strong className="text-[#141722]">CSKH:</strong> {SAIGON_STORE.hotline}
                  </span>
                </p>
              </div>

              <ul className="space-y-2 pt-1 text-[13.5px] text-[#596070]">
                {[
                  vi
                    ? 'Trưng bày trọn bộ 122+ mẫu Nam, Nữ, Unisex & Phụ kiện chính hãng'
                    : 'Full assortment of 122+ authentic menswear, womenswear & accessories',
                  vi
                    ? 'Có 4 phòng thử đồ rộng rãi, gương toàn thân & nhân viên tư vấn phối đồ'
                    : '4 spacious fitting rooms with full-length mirrors & personal styling advice',
                  vi
                    ? 'Đặt Online chọn "Nhận tại cửa hàng Quận 1" — miễn phí ship 0đ, nhận đồ sau 2 giờ'
                    : 'Order online with Free Click & Collect — ready in 2 hours at District 1',
                  vi
                    ? 'Hỗ trợ đổi size / đổi màu lấy liền trong 5 phút hoặc giao hỏa tốc nội thành Sài Gòn'
                    : 'Instant 5-minute in-store size swap and 2-hour express Saigon delivery',
                ].map((hl) => (
                  <li key={hl} className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                    <span>{hl}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={SAIGON_STORE.mapUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-primary inline-flex items-center gap-2 px-5 text-[14px]"
              >
                <Navigation className="h-4 w-4" />
                <span>{vi ? 'Chỉ đường Google Maps' : 'Google Maps Directions'}</span>
              </a>
              <button
                type="button"
                onClick={() => setBookingOpen((v) => !v)}
                className="btn-secondary inline-flex items-center gap-2 px-5 text-[14px] cursor-pointer"
              >
                <Calendar className="h-4 w-4" />
                <span>{vi ? 'Đặt hẹn giữ size thử đồ' : 'Reserve Size to Try'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Inline Fitting Appointment Form */}
        {bookingOpen && (
          <form
            onSubmit={handleBookVisit}
            className="border-t border-[#E5E7EB] bg-[#F8FAFF] p-6 grid grid-cols-1 gap-4 sm:grid-cols-4 items-end"
          >
            <div>
              <label className="text-[12.5px] font-bold text-[#141722]">{vi ? 'Tên của bạn' : 'Your Name'}</label>
              <input
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                placeholder="Minh Khôi"
                className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3.5 text-[14px]"
              />
            </div>
            <div>
              <label className="text-[12.5px] font-bold text-[#141722]">{vi ? 'Số điện thoại *' : 'Phone *'}</label>
              <input
                value={visitorPhone}
                onChange={(e) => setVisitorPhone(e.target.value)}
                placeholder="0908 662 418"
                className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3.5 text-[14px]"
              />
            </div>
            <div>
              <label className="text-[12.5px] font-bold text-[#141722]">{vi ? 'Khung giờ dự kiến ghé' : 'Preferred Time'}</label>
              <select
                value={visitSlot}
                onChange={(e) => setVisitSlot(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3 text-[14px]"
              >
                <option value="Sáng (09:00 – 12:00)">Sáng (09:00 – 12:00)</option>
                <option value="Chiều (14:00 – 18:00)">Chiều (14:00 – 18:00)</option>
                <option value="Tối (18:00 – 21:30)">Tối (18:00 – 21:30)</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                value={bookingNote}
                onChange={(e) => setBookingNote(e.target.value)}
                placeholder={vi ? 'Mẫu / Size muốn giữ (tuỳ chọn)' : 'Item / Size note'}
                className="h-11 flex-1 rounded-xl border border-[#D5DCF0] bg-white px-3 text-[13.5px]"
              />
              <button type="submit" className="btn-primary h-11 px-5 text-[13.5px] shrink-0 cursor-pointer">
                {vi ? 'Xác nhận' : 'Confirm'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 4 Store & Nationwide Fulfillment Highlights */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: ShoppingBag,
            title: vi ? 'Click & Collect 0đ sau 2 giờ' : '2-Hour Free Store Pickup',
            desc: vi
              ? 'Đặt trên web, ghé 124 Nguyễn Trãi Quận 1 nhận liền không tốn phí ship, giữ đơn tối đa 48 giờ.'
              : 'Order online and pick up in 2 hours at District 1 with zero shipping fee.',
          },
          {
            icon: Shirt,
            title: vi ? 'Thử đồ & Lên lai quần miễn phí' : 'Complimentary Hemming',
            desc: vi
              ? 'Hỗ trợ đo và chỉnh chiều dài quần âu, kaki, jeans miễn phí ngay tại cửa hàng cho khách mua trực tiếp.'
              : 'Complimentary trouser & denim hemming tailored to your exact height.',
          },
          {
            icon: Truck,
            title: vi ? 'Kho Sài Gòn giao toàn quốc' : 'Nationwide Delivery',
            desc: vi
              ? 'Khách ở tỉnh thành khác đặt online được đóng gói từ kho Sài Gòn, giao tận nơi 1–3 ngày & kiểm hàng COD.'
              : 'Fast 1–3 day nationwide delivery from our central Saigon warehouse with COD inspection.',
          },
          {
            icon: RefreshCw,
            title: vi ? 'Đổi size 15 ngày linh hoạt' : '15-Day Easy Exchange',
            desc: vi
              ? 'Đổi lấy liền trong 5 phút tại cửa hàng Quận 1 hoặc bưu tá đến tận nhà thu đổi trên toàn quốc.'
              : 'Swap sizes in 5 minutes at District 1 or schedule a doorstep courier exchange nationwide.',
          },
        ].map((card) => (
          <div key={card.title} className="rounded-2xl border border-[#E5E7EB] bg-white p-5 space-y-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F4F5F7] text-[#141722]">
              <card.icon className="h-5 w-5" />
            </div>
            <h3 className="font-heading text-[15.5px] font-bold text-[#141722]">{card.title}</h3>
            <p className="text-[13px] leading-relaxed text-[#596070]">{card.desc}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] px-6 py-4">
        <p className="text-[14px] text-[#596070]">
          {vi
            ? 'Ở xa Sài Gòn? Bạn có thể ướm thử phom dáng trực tuyến và đặt giao tận nhà với chính sách đổi size 15 ngày.'
            : 'Outside Saigon? Try outfits online and enjoy nationwide delivery with 15-day exchanges.'}
        </p>
        <Link to="/shop" className="inline-flex items-center gap-1.5 font-heading text-[14px] font-bold text-[#141722] hover:text-[#2F45C5]">
          <span>{vi ? 'Khám phá toàn bộ sản phẩm' : 'Browse All Products'}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

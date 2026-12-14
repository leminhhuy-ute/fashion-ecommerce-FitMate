import React from 'react';
import { Link } from 'react-router-dom';
import { Home, ShoppingBag, Wand2, Compass } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function NotFoundPage() {
  const { lang } = useApp();
  const vi = lang === 'vi';

  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-6">
      <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-[#EEF3FF] text-[#4658CF] shadow-xs">
        <Compass className="h-10 w-10" />
      </div>
      <div>
        <span className="inline-block rounded-full bg-[#FFF4F0] px-3.5 py-1 text-[12px] font-extrabold uppercase tracking-wider text-[#222637]">
          404 · {vi ? 'Không tìm thấy trang' : 'Page Not Found'}
        </span>
        <h1 className="mt-3 font-heading text-[30px] font-extrabold text-[#222637] sm:text-[36px]">
          {vi ? 'Đường dẫn này không tồn tại hoặc đã chuyển đi' : 'We could not find that page'}
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-[#5A6075]">
          {vi
            ? 'Bạn có thể quay về Trang chủ, khám phá 122 thiết kế độc quyền thuộc 5 dòng sản phẩm FITMATE hoặc ghé Phòng thử đồ trực tuyến.'
            : 'Head back home, browse all 122 real items from 12 Vietnamese brands, or step into the AI Fitting Room.'}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link to="/" className="btn-primary inline-flex items-center gap-2 px-6 text-[14.5px]">
          <Home className="h-4 w-4" />
          <span>{vi ? 'Về Trang chủ' : 'Back to Home'}</span>
        </Link>
        <Link to="/shop" className="btn-secondary inline-flex items-center gap-2 px-5 text-[14.5px]">
          <ShoppingBag className="h-4 w-4 text-[#4658CF]" />
          <span>{vi ? 'Xem 122 sản phẩm' : 'Browse Catalog'}</span>
        </Link>
        <Link to="/fitting-room" className="btn-neutral inline-flex items-center gap-2 px-5 text-[14.5px]">
          <Wand2 className="h-4 w-4 text-[#4658CF]" />
          <span>{vi ? 'Phòng thử đồ AI' : 'AI Fitting Room'}</span>
        </Link>
      </div>
    </div>
  );
}

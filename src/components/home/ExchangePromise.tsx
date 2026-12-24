import { Link } from 'react-router-dom';
import { ArrowLeftRight } from 'lucide-react';
import { cutout, DISPLAY, GUTTER, PILL } from './homeArt';

const STEPS_VI = [
  'Mở đơn trong mục Tra cứu đơn hàng, chọn đổi size.',
  'Shipper đến nhà lấy món cũ và giao size mới, miễn phí.',
  'Món cũ chỉ cần còn tem mác và chưa giặt.',
];
const STEPS_EN = [
  'Open your order and choose a size exchange.',
  'A courier picks up the old item and hands you the new size, free of charge.',
  'The old item just needs its tags and to be unwashed.',
];

/** `aboutLink` is off on the About page itself. */
export function ExchangePromise({ vi, aboutLink = true }: { vi: boolean; aboutLink?: boolean }) {
  return (
    <section className="overflow-hidden bg-[#FFD95C]">
      <div className="grid items-center gap-y-10 py-14 lg:grid-cols-5 lg:py-[4vw]">
        <div className="relative order-last mx-5 flex items-end justify-between lg:order-first lg:col-span-2 xl:mx-8" aria-hidden="true">
          {[
            { size: 'M', width: 'w-[42%]' },
            { size: 'L', width: 'w-[54%]' },
          ].map((tee) => (
            <div key={tee.size} className={`relative ${tee.width}`}>
              <img src={cutout('prod-34')} alt="" loading="lazy" className="w-full" />
              <span className="absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2 text-[19vw] leading-none text-[#FFD95C] lg:text-[7.4vw]" style={DISPLAY}>
                {tee.size}
              </span>
            </div>
          ))}
          <span className="absolute left-[43.5%] top-[52%] flex aspect-square h-[18%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#D9321D] text-white">
            <ArrowLeftRight className="h-1/2 w-1/2" strokeWidth={2.6} />
          </span>
        </div>

        <div className={`text-[#141722] lg:col-span-3 ${GUTTER}`}>
          <h2 className="text-[12vw] leading-[0.98] sm:text-[84px] lg:text-[7.4vw]" style={DISPLAY}>
            {vi ? 'Đổi size tận nhà' : 'Free size swaps'}
            <br />
            {vi ? 'trong 15 ngày' : 'within 15 days'}
          </h2>
          <ol className="mt-7 space-y-3">
            {(vi ? STEPS_VI : STEPS_EN).map((step, i) => (
              <li key={step} className="flex items-baseline gap-4 text-[17px] leading-snug lg:text-[clamp(16px,1vw,25px)]">
                <span className="w-6 shrink-0 text-[30px] leading-none text-[#D9321D]" style={DISPLAY}>
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <p className="mt-6 max-w-[60ch] text-[15px] leading-relaxed [text-wrap:pretty] lg:text-[clamp(15px,0.85vw,20px)]">
            {vi
              ? 'FitMate bán 100% trực tuyến. Bạn kiểm tra hàng rồi mới thanh toán khi nhận.'
              : 'FitMate sells 100% online. Check your items before paying on delivery.'}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/orders" data-snow className={`${PILL} bg-[#141722] text-white hover:bg-[#2F45C5]`}>
              {vi ? 'Tra cứu đơn hàng' : 'Track order'}
            </Link>
            {aboutLink && (
              <Link to="/about" data-snow className={`${PILL} bg-white hover:bg-[#141722] hover:text-white`}>
                {vi ? 'Giới thiệu về FitMate' : 'About FitMate'}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
